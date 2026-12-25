import { NextResponse } from 'next/server';
import { DEFAULT_MODEL_OPTIONS, fetchAvailableGeminiModels } from '@/lib/gemini-models';

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json({
      hasServerKey: false,
      models: DEFAULT_MODEL_OPTIONS,
    });
  }

  try {
    const models = await fetchAvailableGeminiModels(apiKey);
    return NextResponse.json({
      hasServerKey: true,
      models,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({
      hasServerKey: true,
      models: DEFAULT_MODEL_OPTIONS,
      warning: `No se pudo consultar el catálogo en vivo (${message}); usando lista por defecto.`,
    });
  }
}
