export function parseAiRequest(input: string) {
  try {
    const value = JSON.parse(input);
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
