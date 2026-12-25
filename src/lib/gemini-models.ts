export type ModelTier = 'recommended' | 'fast' | 'balanced' | 'pro';

export interface GeminiModelOption {
  id: string;
  displayName: string;
  tier: ModelTier;
  badge: string;
  inputPricePer1M: number;
  outputPricePer1M: number;
  priceLabel: string;
  note: string;
}

const EXCLUDED_KEYWORDS = [
  'tts',
  'embedding',
  'image',
  'computer-use',
  'robotics',
  'transcribe',
  'nano-banana',
  'omni',
  'audio',
  'veo',
  'imagen',
  'aqa',
  'learnlm',
  'gemma',
];

interface PricingMeta {
  tier: ModelTier;
  badge: string;
  inputPricePer1M: number;
  outputPricePer1M: number;
  note: string;
  rank: number;
}

function classifyModel(id: string): PricingMeta {
  const lower = id.toLowerCase();

  if (lower.includes('3.5-flash-lite')) {
    return {
      tier: 'recommended',
      badge: 'Recomendado · Ultraligero',
      inputPricePer1M: 0.1,
      outputPricePer1M: 0.4,
      note: 'Muy rápido (~4-6 s) y económico para planos JSON.',
      rank: 1,
    };
  }
  if (lower.includes('flash-lite')) {
    return {
      tier: 'recommended',
      badge: 'Ultraligero · Bajo costo',
      inputPricePer1M: 0.1,
      outputPricePer1M: 0.4,
      note: 'Rápido y económico para iterar distribuciones.',
      rank: 2,
    };
  }
  if (lower.includes('3.5-flash') || lower.includes('flash-latest')) {
    return {
      tier: 'fast',
      badge: 'Rápido · Equilibrado',
      inputPricePer1M: 0.3,
      outputPricePer1M: 2.5,
      note: 'Buen equilibrio entre razonamiento espacial y costo.',
      rank: 3,
    };
  }
  if (lower.includes('flash')) {
    return {
      tier: 'balanced',
      badge: 'Flash · Multimodal',
      inputPricePer1M: 0.3,
      outputPricePer1M: 2.5,
      note: 'Recomendado si subes planos PDF o imágenes complejas.',
      rank: 4,
    };
  }
  if (lower.includes('pro')) {
    return {
      tier: 'pro',
      badge: 'Pro · Alta precisión',
      inputPricePer1M: 1.25,
      outputPricePer1M: 10.0,
      note: 'Mayor costo por token; útil en planos arquitectónicos densos.',
      rank: 6,
    };
  }
  return {
    tier: 'balanced',
    badge: 'Estándar',
    inputPricePer1M: 0.5,
    outputPricePer1M: 3.0,
    note: 'Modelo general compatible con generateContent.',
    rank: 5,
  };
}

function formatPriceLabel(inPrice: number, outPrice: number): string {
  return `~$${inPrice.toFixed(2)} in / $${outPrice.toFixed(2)} out · 1M tok`;
}

export const DEFAULT_MODEL_OPTIONS: GeminiModelOption[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.5-flash',
  'gemini-3.1-pro-preview',
].map((id) => {
  const meta = classifyModel(id);
  return {
    id,
    displayName: id
      .replace(/^gemini-/, 'Gemini ')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    tier: meta.tier,
    badge: meta.badge,
    inputPricePer1M: meta.inputPricePer1M,
    outputPricePer1M: meta.outputPricePer1M,
    priceLabel: formatPriceLabel(meta.inputPricePer1M, meta.outputPricePer1M),
    note: meta.note,
  };
});

interface RawModelEntry {
  name?: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
}

export async function fetchAvailableGeminiModels(apiKey: string): Promise<GeminiModelOption[]> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Ingresa una GEMINI_API_KEY válida.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmed)}`;
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    let reason = `HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) reason = errBody.error.message;
    } catch {
      // ignore parse errors
    }
    throw new Error(`No se pudo validar la API Key (${reason}).`);
  }

  const data = (await response.json()) as { models?: RawModelEntry[] };
  const rawModels = Array.isArray(data.models) ? data.models : [];

  const filtered = rawModels
    .filter((m) => {
      const name = (m.name || '').replace(/^models\//, '');
      const methods = m.supportedGenerationMethods || [];
      if (!name.startsWith('gemini-')) return false;
      if (!methods.includes('generateContent')) return false;
      const lower = name.toLowerCase();
      // Skip legacy 2.5 models that return 404 on new keys and non-text variants
      if (lower.startsWith('gemini-2.5-') || lower.startsWith('gemini-2.0-') || lower.startsWith('gemini-1.')) {
        return false;
      }
      if (EXCLUDED_KEYWORDS.some((kw) => lower.includes(kw))) return false;
      return true;
    })
    .map((m) => {
      const id = (m.name || '').replace(/^models\//, '');
      const meta = classifyModel(id);
      return {
        option: {
          id,
          displayName: m.displayName || id,
          tier: meta.tier,
          badge: meta.badge,
          inputPricePer1M: meta.inputPricePer1M,
          outputPricePer1M: meta.outputPricePer1M,
          priceLabel: formatPriceLabel(meta.inputPricePer1M, meta.outputPricePer1M),
          note: meta.note,
        } satisfies GeminiModelOption,
        rank: meta.rank,
      };
    });

  filtered.sort((a, b) => a.rank - b.rank || a.option.id.localeCompare(b.option.id));

  return filtered.length > 0 ? filtered.map((f) => f.option) : DEFAULT_MODEL_OPTIONS;
}
