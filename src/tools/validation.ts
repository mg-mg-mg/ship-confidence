import type { z } from 'zod';
import type { ToolError } from '../shared/contracts';

export type ParseOutcome<Schema extends z.ZodType> =
  | { readonly ok: true; readonly value: z.output<Schema> }
  | { readonly ok: false; readonly error: ToolError };

/**
 * Boundary guard: every tool, resolver and action parses its payload here before
 * touching any service. Nothing invalid reaches the domain layer.
 */
export function parseOrError<Schema extends z.ZodType>(schema: Schema, raw: unknown): ParseOutcome<Schema> {
  const parsed = schema.safeParse(raw);
  if (parsed.success) {
    return { ok: true, value: parsed.data };
  }
  const issue = parsed.error.issues[0];
  const where = issue === undefined ? 'payload' : issue.path.join('.');
  const detail = issue === undefined ? 'does not match the contract' : issue.message;
  return {
    ok: false,
    error: { code: 'invalid-input', message: `${where}: ${detail}`, retryable: false },
  };
}
