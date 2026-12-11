import type { z } from 'zod';
import { GatewayError } from '../domain/errors';

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The slice of a fetch/Forge API response this app reads. */
export interface HttpResponseLike {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

/**
 * Reads a response body through a Zod schema.
 * Every Atlassian response enters the app here, so nothing untyped crosses
 * into the domain layer: a shape change becomes a typed tool error, not a crash.
 */
export async function parseJsonResponse<Schema extends z.ZodType>(
  label: string,
  response: HttpResponseLike,
  schema: Schema,
): Promise<z.output<Schema>> {
  if (!response.ok) {
    const retryable = RETRYABLE_STATUS.has(response.status);
    if (response.status === 401 || response.status === 403) {
      throw new GatewayError('permission-denied', `${label} was refused (${response.status}); check the app scopes`, false);
    }
    if (response.status === 404) {
      throw new GatewayError('not-found', `${label} was not found (404)`, false);
    }
    if (response.status === 429) {
      throw new GatewayError('rate-limited', `${label} hit the Atlassian rate limit`, true);
    }
    throw new GatewayError('upstream-failure', `${label} failed with ${response.status}`, retryable);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GatewayError('upstream-failure', `${label} did not return JSON`, true);
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue === undefined ? 'unknown field' : issue.path.join('.');
    const detail = issue === undefined ? 'unexpected shape' : issue.message;
    throw new GatewayError('upstream-failure', `${label} returned an unexpected shape at ${where}: ${detail}`, false);
  }
  return parsed.data;
}
