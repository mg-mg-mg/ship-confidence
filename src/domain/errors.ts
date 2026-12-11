import type { ToolError } from '../shared/contracts';

/** A failure raised by an Atlassian service adapter, carrying the tool-facing code. */
export class GatewayError extends Error {
  readonly code: ToolError['code'];
  readonly retryable: boolean;

  constructor(code: ToolError['code'], message: string, retryable = false) {
    super(message);
    this.name = 'GatewayError';
    this.code = code;
    this.retryable = retryable;
  }
}

export function toToolError(error: unknown): ToolError {
  if (error instanceof GatewayError) {
    return { code: error.code, message: error.message, retryable: error.retryable };
  }
  if (error instanceof Error) {
    return { code: 'upstream-failure', message: error.message, retryable: false };
  }
  return { code: 'upstream-failure', message: 'Unknown failure', retryable: false };
}
