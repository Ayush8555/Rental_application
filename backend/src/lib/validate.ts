import type { z } from 'zod';
import { badRequest } from './errors.ts';

// Control characters (NUL, escape, C1 codes...) never belong in anything a
// person types. Postgres refuses NUL in text (it used to give a 500), and the
// rest only hide things. New line, carriage return and tab are allowed;
// fields that must be one line are cleaned by their own module.
// Matching control characters is the point of this pattern.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

/** Path of the first string (or object key) holding a control character, or null. */
export function controlCharPath(value: unknown, path: string[] = [], depth = 0): string | null {
  if (typeof value === 'string') return CONTROL.test(value) ? path.join('.') || '_' : null;
  if (depth > 8 || value === null || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const [i, v] of value.entries()) {
      const hit = controlCharPath(v, [...path, String(i)], depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  for (const [k, v] of Object.entries(value)) {
    if (CONTROL.test(k)) return [...path, '_key'].join('.');
    const hit = controlCharPath(v, [...path, k], depth + 1);
    if (hit) return hit;
  }
  return null;
}

// Parses untrusted input. Schemas are expected to be .strict() so unknown
// fields (status, role, userId...) make the request fail instead of being
// silently passed through.
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const bad = controlCharPath(input);
  if (bad) throw badRequest('Please remove hidden characters and try again', 'VALIDATION', { fields: { [bad]: 'hidden characters are not allowed' } });
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const base = issue.path.join('.');
      if (issue.code === 'unrecognized_keys') {
        for (const k of issue.keys) fields[base ? `${base}.${k}` : k] = 'not allowed';
        continue;
      }
      const key = base || '_';
      fields[key] ??= issue.message;
    }
    throw badRequest('Please check the details and try again', 'VALIDATION', { fields });
  }
  return result.data;
}
