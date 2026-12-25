import { GoogleGenerativeAI, SchemaType, type Part, type ResponseSchema } from '@google/generative-ai';
import {
  type DoorWindowInput,
  type FurnitureInput,
  type PlanFileInput,
  type RoomInput,
} from './floorplan-types';

export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const WALL_MARGIN = 0.1;
const MIN_ITEM_GAP = 0.08;

export interface LayoutItemOutput {
  id: string;
  roomId?: string;
  x: number;
  y: number;
  rotation: number;
}

export interface GeneratedPlanOutput {
  rooms: RoomInput[];
  doors: DoorWindowInput[];
  furniture: Array<{
    name: string;
    width: number;
    length: number;
    x: number;
    y: number;
    color: string;
  }>;
}

const LAYOUT_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    furniture: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          roomId: { type: SchemaType.STRING, description: 'ID exacto de la habitación donde se coloca el mueble' },
          x: { type: SchemaType.NUMBER, description: 'Coordenada X global (esquina superior izquierda SIN rotar) en metros' },
          y: { type: SchemaType.NUMBER, description: 'Coordenada Y global (esquina superior izquierda SIN rotar) en metros' },
          rotation: { type: SchemaType.NUMBER, description: 'Rotación en grados: únicamente 0, 90, 180 o 270' },
        },
        required: ['id', 'roomId', 'x', 'y', 'rotation'],
      },
    },
  },
  required: ['furniture'],
};

const PLAN_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    rooms: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          name: { type: SchemaType.STRING },
          x: { type: SchemaType.NUMBER },
          y: { type: SchemaType.NUMBER },
          width: { type: SchemaType.NUMBER },
          length: { type: SchemaType.NUMBER },
        },
        required: ['id', 'name', 'x', 'y', 'width', 'length'],
      },
    },
    doors: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          type: { type: SchemaType.STRING, description: 'door o window' },
          x: { type: SchemaType.NUMBER },
          y: { type: SchemaType.NUMBER },
          width: { type: SchemaType.NUMBER },
          isVertical: { type: SchemaType.BOOLEAN },
        },
        required: ['id', 'type', 'x', 'y', 'width', 'isVertical'],
      },
    },
    furniture: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          name: { type: SchemaType.STRING },
          width: { type: SchemaType.NUMBER },
          length: { type: SchemaType.NUMBER },
          x: { type: SchemaType.NUMBER },
          y: { type: SchemaType.NUMBER },
          color: { type: SchemaType.STRING },
        },
        required: ['name', 'width', 'length', 'x', 'y', 'color'],
      },
    },
  },
  required: ['rooms', 'doors', 'furniture'],
};

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function snapRightAngle(angle: number): number {
  return ((Math.round((Number.isFinite(angle) ? angle : 0) / 90) * 90) % 360 + 360) % 360;
}

function getEffectiveRect(x: number, y: number, w: number, l: number, rotation: number): Rect {
  const isRotated = rotation === 90 || rotation === 270;
  const effW = isRotated ? l : w;
  const effL = isRotated ? w : l;
  const cx = x + w / 2;
  const cy = y + l / 2;
  return {
    left: cx - effW / 2,
    top: cy - effL / 2,
    right: cx + effW / 2,
    bottom: cy + effL / 2,
  };
}

function originFromCenter(cx: number, cy: number, w: number, l: number): { x: number; y: number } {
  return {
    x: Number((cx - w / 2).toFixed(2)),
    y: Number((cy - l / 2).toFixed(2)),
  };
}

function rectsOverlap(a: Rect, b: Rect, gap = MIN_ITEM_GAP): boolean {
  return !(
    a.right + gap <= b.left ||
    b.right + gap <= a.left ||
    a.bottom + gap <= b.top ||
    b.bottom + gap <= a.top
  );
}

function clampItemToRoom(
  item: { x: number; y: number; rotation: number },
  spec: FurnitureInput,
  room: RoomInput
): { x: number; y: number; rotation: number; rect: Rect } {
  let rotation = snapRightAngle(item.rotation);
  const w = spec.width;
  const l = spec.length;
  let isRotated = rotation === 90 || rotation === 270;
  let effW = isRotated ? l : w;
  let effL = isRotated ? w : l;

  const usableW = Math.max(0.2, room.width - WALL_MARGIN * 2);
  const usableL = Math.max(0.2, room.length - WALL_MARGIN * 2);

  if ((effW > usableW || effL > usableL) && w <= usableW && l <= usableL) {
    rotation = 0;
    isRotated = false;
    effW = w;
    effL = l;
  }

  let cx = (Number.isFinite(item.x) ? item.x : room.x + WALL_MARGIN) + w / 2;
  let cy = (Number.isFinite(item.y) ? item.y : room.y + WALL_MARGIN) + l / 2;

  const minCx = room.x + WALL_MARGIN + Math.min(effW, usableW) / 2;
  const maxCx = room.x + room.width - WALL_MARGIN - Math.min(effW, usableW) / 2;
  const minCy = room.y + WALL_MARGIN + Math.min(effL, usableL) / 2;
  const maxCy = room.y + room.length - WALL_MARGIN - Math.min(effL, usableL) / 2;

  cx = minCx <= maxCx ? Math.min(Math.max(cx, minCx), maxCx) : room.x + room.width / 2;
  cy = minCy <= maxCy ? Math.min(Math.max(cy, minCy), maxCy) : room.y + room.length / 2;

  const { x, y } = originFromCenter(cx, cy, w, l);
  return { x, y, rotation, rect: getEffectiveRect(x, y, w, l, rotation) };
}

function findNearestRoom(
  rooms: RoomInput[],
  roomId: string | undefined,
  x: number,
  y: number,
  spec: FurnitureInput
): RoomInput {
  if (roomId) {
    const exact = rooms.find((r) => r.id === roomId || r.name.toLowerCase() === roomId.toLowerCase());
    if (exact) return exact;
  }

  const cx = x + spec.width / 2;
  const cy = y + spec.length / 2;
  const containing = rooms.find((r) => cx >= r.x && cx <= r.x + r.width && cy >= r.y && cy <= r.y + r.length);
  if (containing) return containing;

  let best = rooms[0];
  let bestDist = Infinity;
  for (const r of rooms) {
    const rcx = r.x + r.width / 2;
    const rcy = r.y + r.length / 2;
    const d = (cx - rcx) ** 2 + (cy - rcy) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

export function sanitizeLayout(
  rawItems: LayoutItemOutput[],
  rooms: RoomInput[],
  furniture: FurnitureInput[]
): LayoutItemOutput[] {
  const placedRectsByRoom = new Map<string, Rect[]>();

  return furniture.map((spec) => {
    const aiItem = rawItems.find((r) => r.id === spec.id) ?? {
      id: spec.id,
      x: spec.x ?? rooms[0].x + WALL_MARGIN,
      y: spec.y ?? rooms[0].y + WALL_MARGIN,
      rotation: spec.rotation ?? 0,
    };

    const room = findNearestRoom(rooms, aiItem.roomId, aiItem.x, aiItem.y, spec);
    let candidate = clampItemToRoom(aiItem, spec, room);
    const placed = placedRectsByRoom.get(room.id) ?? [];

    if (placed.some((p) => rectsOverlap(candidate.rect, p))) {
      const w = spec.width;
      const l = spec.length;
      const isRotated = candidate.rotation === 90 || candidate.rotation === 270;
      const effW = isRotated ? l : w;
      const effL = isRotated ? w : l;
      const origCx = candidate.rect.left + effW / 2;
      const origCy = candidate.rect.top + effL / 2;

      let bestPos: { x: number; y: number; rotation: number; rect: Rect } | null = null;
      let bestDist = Infinity;

      for (const rot of [candidate.rotation, 0, 90]) {
        const rotIs90 = rot === 90 || rot === 270;
        const rW = rotIs90 ? l : w;
        const rL = rotIs90 ? w : l;
        const step = 0.15;
        const maxLeft = room.x + room.width - WALL_MARGIN - rW;
        const maxTop = room.y + room.length - WALL_MARGIN - rL;

        for (let top = room.y + WALL_MARGIN; top <= maxTop + 0.001; top += step) {
          for (let left = room.x + WALL_MARGIN; left <= maxLeft + 0.001; left += step) {
            const testRect: Rect = { left, top, right: left + rW, bottom: top + rL };
            if (!placed.some((p) => rectsOverlap(testRect, p))) {
              const cx = left + rW / 2;
              const cy = top + rL / 2;
              const dist = (cx - origCx) ** 2 + (cy - origCy) ** 2;
              if (dist < bestDist) {
                bestDist = dist;
                const { x, y } = originFromCenter(cx, cy, w, l);
                bestPos = { x, y, rotation: rot, rect: testRect };
              }
            }
          }
        }
        if (bestPos) break;
      }

      if (bestPos) {
        candidate = bestPos;
      }
    }

    placed.push(candidate.rect);
    placedRectsByRoom.set(room.id, placed);

    return {
      id: spec.id,
      roomId: room.id,
      x: candidate.x,
      y: candidate.y,
      rotation: candidate.rotation,
    };
  });
}

export function buildLocalFallbackLayout(rooms: RoomInput[], furniture: FurnitureInput[]): LayoutItemOutput[] {
  const firstRoom = rooms[0];
  let currentX = firstRoom.x + 0.2;
  let currentY = firstRoom.y + 0.2;
  const rowHeight = 2.0;

  return furniture.map((item) => {
    const itemW = Math.min(item.width, Math.max(0.1, firstRoom.width - 0.4));
    const itemL = Math.min(item.length, Math.max(0.1, firstRoom.length - 0.4));

    if (currentX + itemW > firstRoom.x + firstRoom.width - 0.2) {
      currentX = firstRoom.x + 0.2;
      currentY += rowHeight;
    }

    const x = currentX;
    const y = Math.min(currentY, firstRoom.y + firstRoom.length - itemL - 0.2);
    currentX += itemW + 0.3;

    return {
      id: item.id,
      roomId: firstRoom.id,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      rotation: 0,
    };
  });
}

export async function optimizeLayoutWithGemini(
  apiKey: string,
  modelName: string,
  rooms: RoomInput[],
  furniture: FurnitureInput[],
  doors: DoorWindowInput[],
  planFile?: PlanFileInput
): Promise<{ furniture: LayoutItemOutput[]; modelUsed: string }> {
  const doorsBlock = doors.length > 0 ? JSON.stringify(doors, null, 2) : '[] (no especificadas)';

  const systemInstructions = `
Eres un arquitecto de interiores experto en distribución espacial 2D de precisión.
Tu objetivo es generar un layout funcional, estético, simétrico y **sin ningún solapamiento ni mueble fuera de su habitación**.

Habitaciones (coordenadas globales en metros; esquina superior izquierda = x, y; ancho en X = width; largo en Y = length):
${JSON.stringify(rooms, null, 2)}

Puertas y Ventanas (NO bloquear puertas con muebles; deja al menos 0.70m de paso libre frente a cada puerta):
${doorsBlock}

Muebles a ubicar (width = dimensión en X cuando rotation=0, length = dimensión en Y cuando rotation=0):
${JSON.stringify(furniture, null, 2)}

SISTEMA DE COORDENADAS Y ROTACIÓN (CRÍTICO):
- (x, y) es la esquina superior izquierda de la caja SIN rotar [x, x + width] × [y, y + length].
- La rotación pivota alrededor del CENTRO: cx = x + width/2, cy = y + length/2.
- Si rotation es 90 o 270, la caja visible ocupa [cx - length/2, cx + length/2] × [cy - width/2, cy + width/2].
- Si rotation es 0 o 180, la caja visible ocupa [x, x + width] × [y, y + length].
- Usa rotation = 0 siempre que sea posible; usa 90/180/270 únicamente cuando mejore el apoyo contra una pared.

REGLAS ESTRICTAS:
1. ASIGNACIÓN COHERENTE POR HABITACIÓN (roomId):
   - Sofá, Mesa de Centro, Mueble TV, Mesa Comedor → Salón / Comedor.
   - Encimera, Isla/Barra, Nevera, Cocina → Cocina.
   - Cama Matrimonial, Mesas de Noche (a ambos lados de la cama), Armario Principal → Dormitorio Principal.
   - Plato de Ducha, Inodoro, Mueble Lavabo → Baño.
   - Escritorio, Cama Individual, Armario/Estantería → Dormitorio secundario / Despacho.
   - Pasillo Distribuidor → déjalo libre de muebles.
2. LÍMITES: Toda la caja VISIBLE debe quedar dentro de la habitación con un margen mínimo de 0.10m respecto a cada pared.
3. CERO SOLAPAMIENTOS: Ningún par de muebles puede superponerse.
4. CIRCULACIÓN: Respeta puertas y alinea muebles principales pegados a paredes.
5. Usa únicamente rotation en {0, 90, 180, 270}.

Devuelve exclusivamente el JSON válido con el array "furniture" (id, roomId, x, y, rotation).
  `;

  const parts: Part[] = [];
  if (planFile?.data && planFile.mimeType) {
    parts.push({ inlineData: { data: planFile.data, mimeType: planFile.mimeType } });
  }
  parts.push({ text: systemInstructions });

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: LAYOUT_SCHEMA,
      temperature: 0.2,
    },
  });

  const result = await model.generateContent(parts);
  const parsed = JSON.parse(result.response.text()) as { furniture: LayoutItemOutput[] };
  return {
    furniture: sanitizeLayout(parsed.furniture ?? [], rooms, furniture),
    modelUsed: modelName,
  };
}

export async function generatePlanWithGemini(
  apiKey: string,
  modelName: string,
  planFile: PlanFileInput
): Promise<GeneratedPlanOutput & { modelUsed: string }> {
  const prompt = `
Eres un arquitecto experto digitalizando planos arquitectónicos 2D desde imágenes o PDFs.
Analiza el plano proporcionado y devuelve un objeto JSON estructurado en METROS:
- "rooms": rectángulos contiguos con id, name (en español), x, y, width (> 1.0), length (> 1.0).
- "doors": puertas ("door") en paredes compartidas y ventanas ("window") en paredes externas con id, type, x, y, width (0.7-1.2m), isVertical.
- "furniture": muebles visibles en el plano con name, width, length, x, y, color hex (#312e81, #78350f, #065f46, #374151, #1e3a8a).
Coordenadas en metros, origen (0,0) arriba a la izquierda. Las habitaciones deben encajar sin solaparse.
  `;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: PLAN_SCHEMA,
      temperature: 0.2,
    },
  });

  const result = await model.generateContent([
    { inlineData: { data: planFile.data, mimeType: planFile.mimeType } },
    { text: prompt },
  ]);

  const parsed = JSON.parse(result.response.text()) as GeneratedPlanOutput;
  return {
    rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
    doors: Array.isArray(parsed.doors) ? parsed.doors : [],
    furniture: Array.isArray(parsed.furniture) ? parsed.furniture : [],
    modelUsed: modelName,
  };
}
