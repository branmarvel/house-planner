export interface RoomInput {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  length: number;
  rotation?: number;
}

export interface DoorWindowInput {
  id: string;
  type: 'door' | 'window';
  x: number;
  y: number;
  width: number;
  isVertical: boolean;
}

export interface FurnitureInput {
  id: string;
  name: string;
  width: number;
  length: number;
  x: number;
  y: number;
  rotation?: number;
  color: string;
}

export interface PlanFileInput {
  data: string;
  mimeType: string;
}

export interface DirectPlanJson {
  rooms?: unknown;
  doors?: unknown;
  furniture?: unknown;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateDirectPlanJson(directJson: DirectPlanJson): string[] {
  const errors: string[] = [];

  if (!Array.isArray(directJson.rooms) || directJson.rooms.length === 0) {
    errors.push('directJson.rooms debe ser un array con al menos una habitación');
    return errors;
  }

  directJson.rooms.forEach((entry, i) => {
    const r = (entry ?? {}) as Record<string, unknown>;
    if (!isNonEmptyString(r.id)) errors.push(`rooms[${i}]: falta "id"`);
    if (!isNonEmptyString(r.name)) errors.push(`rooms[${i}]: falta "name"`);
    if (!isFiniteNumber(r.x)) errors.push(`rooms[${i}]: "x" debe ser número finito`);
    if (!isFiniteNumber(r.y)) errors.push(`rooms[${i}]: "y" debe ser número finito`);
    if (!isPositiveNumber(r.width)) errors.push(`rooms[${i}]: "width" debe ser mayor a 0`);
    if (!isPositiveNumber(r.length)) errors.push(`rooms[${i}]: "length" debe ser mayor a 0`);
  });

  if (directJson.doors !== undefined && !Array.isArray(directJson.doors)) {
    errors.push('directJson.doors debe ser un array');
  }

  if (directJson.furniture !== undefined && !Array.isArray(directJson.furniture)) {
    errors.push('directJson.furniture debe ser un array');
  }

  return errors;
}

export function resolveGeminiModel(requested?: unknown): string {
  const envDefault = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  if (typeof requested !== 'string' || requested.trim().length === 0) {
    return envDefault;
  }
  return requested.trim();
}
