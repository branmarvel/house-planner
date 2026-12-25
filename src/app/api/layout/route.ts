import { NextResponse } from 'next/server';
import {
  type DoorWindowInput,
  type FurnitureInput,
  type PlanFileInput,
  type RoomInput,
  resolveGeminiModel,
} from '@/lib/floorplan-types';
import {
  FALLBACK_GEMINI_MODEL,
  buildLocalFallbackLayout,
  optimizeLayoutWithGemini,
} from '@/lib/gemini-layout';

export async function POST(request: Request) {
  let rooms: RoomInput[] = [];
  let furniture: FurnitureInput[] = [];
  let doors: DoorWindowInput[] = [];
  let planFile: PlanFileInput | undefined;
  let modelName = FALLBACK_GEMINI_MODEL;

  try {
    const body = (await request.json()) as {
      rooms?: RoomInput[];
      furniture?: FurnitureInput[];
      doors?: DoorWindowInput[];
      planFile?: PlanFileInput;
      modelName?: string;
    };

    if (!Array.isArray(body.rooms) || body.rooms.length === 0 || !Array.isArray(body.furniture)) {
      return NextResponse.json(
        { error: 'Parámetros inválidos. Se requiere array de "rooms" y lista de "furniture".' },
        { status: 400 }
      );
    }

    rooms = body.rooms;
    furniture = body.furniture;
    doors = Array.isArray(body.doors) ? body.doors : [];
    planFile = body.planFile;
    modelName = resolveGeminiModel(body.modelName);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || modelName === 'local-floorplan-vlm') {
      return NextResponse.json({
        furniture: buildLocalFallbackLayout(rooms, furniture),
        warning:
          modelName === 'local-floorplan-vlm'
            ? 'Distribución realizada localmente.'
            : 'GEMINI_API_KEY no está configurada en el servidor. Ingresa tu propia API Key en la barra de IA o configura .env.',
      });
    }

    const layoutData = await optimizeLayoutWithGemini(apiKey, modelName, rooms, furniture, doors, planFile);
    return NextResponse.json(layoutData);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error en API layout route:', error);

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && modelName !== FALLBACK_GEMINI_MODEL && rooms.length > 0) {
      try {
        const fallbackData = await optimizeLayoutWithGemini(
          apiKey,
          FALLBACK_GEMINI_MODEL,
          rooms,
          furniture,
          doors,
          planFile
        );
        return NextResponse.json({
          ...fallbackData,
          warning: `Modelo ${modelName} no disponible; se usó ${FALLBACK_GEMINI_MODEL}.`,
        });
      } catch (fallbackErr: unknown) {
        console.error('Error en fallback:', fallbackErr);
      }
    }

    return NextResponse.json(
      { error: 'Error al procesar la distribución inteligente.', details: message },
      { status: 500 }
    );
  }
}
