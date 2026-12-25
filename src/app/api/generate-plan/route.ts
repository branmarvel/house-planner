import { NextResponse } from 'next/server';
import { GoogleGenerativeAI, SchemaType, type Part } from '@google/generative-ai';
import http from 'http';
import {
  type DirectPlanJson,
  type PlanFileInput,
  resolveGeminiModel,
  validateDirectPlanJson,
} from '@/lib/floorplan-types';

function postVlmLocal(urlStr: string, body: unknown): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const postData = JSON.stringify(body);

    const options = {
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout: 120000, // 2 minutos de timeout para inferencia pesada
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error('Respuesta del servidor local no es un JSON válido.'));
          }
        } else {
          reject(new Error(`Servidor local respondió con código ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout al esperar la respuesta de la IA local.'));
    });

    req.write(postData);
    req.end();
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      planFile?: PlanFileInput;
      modelName?: string;
      directJson?: DirectPlanJson;
    };
    const { planFile, directJson } = body;
    const modelName = resolveGeminiModel(body.modelName);

    // Direct JSON mode: bypass image analysis, accept pre-built room/furniture JSON
    if (directJson) {
      const errors = validateDirectPlanJson(directJson);
      if (errors.length > 0) {
        return NextResponse.json({ error: 'JSON inválido', details: errors.join(' | ') }, { status: 400 });
      }
      return NextResponse.json({
        rooms: directJson.rooms,
        doors: directJson.doors || [],
        furniture: directJson.furniture || [],
      });
    }

    if (!planFile || !planFile.data || !planFile.mimeType) {
      return NextResponse.json(
        { error: 'Parámetros inválidos. Se requiere "planFile" con imagen o PDF.' },
        { status: 400 }
      );
    }

    if (modelName === 'local-floorplan-vlm') {
      try {
        const localUrl = process.env.LOCAL_VLM_API_URL || 'http://localhost:8082';
        const planData = await postVlmLocal(`${localUrl}/parse`, { planFile });
        return NextResponse.json(planData);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('Error llamando al servicio local FloorplanVLM:', err);
        return NextResponse.json(
          { 
            error: 'No se pudo conectar con el microservicio local de FloorplanVLM.', 
            details: 'El modelo local no está disponible. Usá la opción "Cargar JSON" con un JSON generado por otra IA. Detalle: ' + message 
          },
          { status: 500 }
        );
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'La llave de API de Gemini no está configurada.' },
        { status: 400 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            rooms: {
              type: SchemaType.ARRAY,
              description: 'Lista de habitaciones principales identificadas en el plano de la casa.',
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  id: { type: SchemaType.STRING },
                  name: { type: SchemaType.STRING, description: 'Ej: Cocina, Baño, Pasillo, Habitación' },
                  x: { type: SchemaType.NUMBER, description: 'Coordenada X de la esquina superior izquierda relativa al lienzo global en metros' },
                  y: { type: SchemaType.NUMBER, description: 'Coordenada Y de la esquina superior izquierda relativa al lienzo global en metros' },
                  width: { type: SchemaType.NUMBER, description: 'Ancho de la habitación en metros' },
                  length: { type: SchemaType.NUMBER, description: 'Largo de la habitación en metros' },
                },
                required: ['id', 'name', 'x', 'y', 'width', 'length'],
              },
            },
            doors: {
              type: SchemaType.ARRAY,
              description: 'Lista de puertas o pasajes que conectan las habitaciones.',
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  id: { type: SchemaType.STRING },
                  type: { type: SchemaType.STRING, description: '"door" o "window"' },
                  x: { type: SchemaType.NUMBER, description: 'Posición X global en metros' },
                  y: { type: SchemaType.NUMBER, description: 'Posición Y global en metros' },
                  width: { type: SchemaType.NUMBER, description: 'Ancho del hueco de la puerta en metros' },
                  isVertical: { type: SchemaType.BOOLEAN, description: 'true si la puerta corta una pared vertical (norte-sur), false si corta una horizontal (este-oeste)' },
                },
                required: ['id', 'type', 'x', 'y', 'width', 'isVertical'],
              },
            },
            furniture: {
              type: SchemaType.ARRAY,
              description: 'Muebles básicos detectados o sugeridos',
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  id: { type: SchemaType.STRING, description: 'Identificador único' },
                  name: { type: SchemaType.STRING, description: 'Nombre del mueble' },
                  width: { type: SchemaType.NUMBER, description: 'Ancho en metros' },
                  length: { type: SchemaType.NUMBER, description: 'Largo en metros' },
                  x: { type: SchemaType.NUMBER, description: 'Posición X global en metros' },
                  y: { type: SchemaType.NUMBER, description: 'Posición Y global en metros' },
                  color: { type: SchemaType.STRING, description: 'Color en formato hex' },
                },
                required: ['id', 'name', 'width', 'length', 'x', 'y', 'color'],
              },
            },
          },
          required: ['rooms', 'doors', 'furniture'],
        },
      },
    });

    const systemInstructions = `
Eres un experto arquitecto analizando el plano completo de una casa.
A partir de la imagen o PDF proporcionado:
1. Analiza TODA la estructura de la casa. Identifica cada habitación (Cocina, Baño, Pasillos, Dormitorios, Estar, etc).
2. Crea un sistema de coordenadas global en metros (donde la esquina superior izquierda de la casa es x:0, y:0).
3. Para cada habitación (room), calcula su ancho y largo, y ubícala en el espacio global usando coordenadas x, y. Trata de que las habitaciones encajen lógicamente entre sí.
4. Identifica las puertas y aberturas y provee sus coordenadas globales. isVertical será true si la puerta está en una pared vertical.
5. Identifica los muebles esenciales representados en el plano y ubícalos con coordenadas x, y globales.
Debes devolver estrictamente el JSON con los arrays: rooms, doors, y furniture.
    `;

    const promptParts: Part[] = [
      {
        inlineData: {
          data: planFile.data,
          mimeType: planFile.mimeType,
        },
      },
      { text: systemInstructions },
    ];

    const result = await model.generateContent(promptParts);
    const responseText = result.response.text();
    const planData = JSON.parse(responseText);

    return NextResponse.json(planData);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error en API generate-plan route:', error);
    return NextResponse.json(
      { error: 'Error al analizar el plano.', details: message },
      { status: 500 }
    );
  }
}
