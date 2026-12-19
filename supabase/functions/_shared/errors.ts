import { corsHeaders } from './cors.ts';

export type ApiErrorCode =
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNAUTHORIZED';

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

export function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  details: Record<string, unknown> = {}
): Response {
  return jsonResponse(
    {
      error: {
        code,
        message,
        details,
      },
    },
    status
  );
}
