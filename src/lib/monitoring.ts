// Callers supply stable event names only. Never forward exception messages,
// user input, request URLs, headers or provider response bodies.
export function reportError(event: string, status?: number, digest?: string) {
  const requestId = crypto.randomUUID();
  const reference = digest && /^\d{1,16}$/.test(digest) ? digest : undefined;
  console.error(JSON.stringify({ level: "error", event, status, requestId, digest: reference }));
  return requestId;
}
