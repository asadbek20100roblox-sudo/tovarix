// Bound the untrusted body before signature verification or JSON parsing.
export async function readBoundedBody(request: Request, maximum: number): Promise<string | null> {
  const length = request.headers.get('content-length');
  if (length !== null && /^\d+$/.test(length) && Number(length) > maximum) return null;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  const parts: string[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return parts.join('') + decoder.decode();
      size += value.byteLength;
      if (size > maximum) { await reader.cancel(); return null; }
      parts.push(decoder.decode(value, { stream: true }));
    }
  } finally { reader.releaseLock(); }
}
