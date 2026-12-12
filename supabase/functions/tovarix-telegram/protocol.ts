export function matchesTelegramSecret(provided: string | null, expected: string | undefined) {
  if (!expected || expected.length < 32 || !provided || provided.length !== expected.length) return false;
  let differences = 0;
  for (let i = 0; i < expected.length; i++) differences |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  return differences === 0;
}

export function readPairing(update: unknown) {
  const event = update as { update_id?: number; message?: { chat?: { id?: number; type?: string }; text?: string } } | null;
  const chat = event?.message?.chat;
  if (!Number.isSafeInteger(event?.update_id) || (event?.update_id ?? -1) < 0
      || !Number.isSafeInteger(chat?.id) || (chat?.id ?? 0) <= 0 || chat?.type !== 'private'
      || typeof event?.message?.text !== 'string') return null;
  const command = /^\/(?:start|pair) ([0-9a-f]{32})$/.exec(event.message.text.trim());
  return command ? { p_update: event.update_id!, p_chat: chat.id!, p_token: command[1] } : null;
}
