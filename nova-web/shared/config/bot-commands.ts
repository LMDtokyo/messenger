import { NOVAFATHER_BOT_ID } from "./novafather";
import { botApi } from "@shared/lib/api-bot";

export interface BotCommand {
  command: string;
  description: string;
  icon?: string;
}

const NOVAFATHER_COMMANDS: BotCommand[] = [
  { command: "/newbot", description: "Создать нового бота", icon: "🤖" },
  { command: "/mybots", description: "Список ваших ботов", icon: "📋" },
  { command: "/help", description: "Справка по командам", icon: "❓" },
];

const DEFAULT_COMMANDS: BotCommand[] = [
  { command: "/start", description: "Начать работу с ботом", icon: "▶️" },
  { command: "/help", description: "Показать список команд", icon: "❓" },
];

const cache = new Map<string, BotCommand[]>();

export function getBotCommands(botId: string): BotCommand[] {
  return cache.get(botId) ?? getStaticCommands(botId);
}

export async function fetchBotCommands(botId: string): Promise<BotCommand[]> {
  try {
    const { commands } = await botApi.getCommands(botId);
    if (commands.length > 0) {
      cache.set(botId, commands);
      return commands;
    }
  } catch {}
  const fallback = getStaticCommands(botId);
  cache.set(botId, fallback);
  return fallback;
}

function getStaticCommands(botId: string): BotCommand[] {
  if (botId === NOVAFATHER_BOT_ID) return NOVAFATHER_COMMANDS;
  return DEFAULT_COMMANDS;
}
