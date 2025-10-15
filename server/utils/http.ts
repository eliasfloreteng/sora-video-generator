export function jsonResponse(body: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers ?? {});
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), {
    ...init,
    headers,
  });
}

export function badRequest(message: string): Response {
  return jsonResponse({ error: message }, { status: 400 });
}

export function unauthorized(message = "Not authenticated"): Response {
  return jsonResponse({ error: message }, { status: 401 });
}

export function serverError(message: string): Response {
  return jsonResponse({ error: message }, { status: 500 });
}
