export const NOVAFATHER_BOT_ID = "novafather";
export const NOVAFATHER_DISPLAY_NAME = "KotoFather";
export const NOVAFATHER_FINGERPRINT =
  "b8e3a1f0c9d7264e5b0f1a8c3d6e9f2a4b7c0d1e8f3a6b9";

export function isBotId(chatId: string): boolean {
  return chatId === NOVAFATHER_BOT_ID
    || NOVAFATHER_BOT_ID.startsWith(chatId)
    || chatId.endsWith("_bot");
}
