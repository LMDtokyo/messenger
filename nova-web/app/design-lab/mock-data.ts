export interface MockChat {
  id: string;
  name: string;
  initials: string;
  message: string;
  time: string;
  unread: number;
  online: boolean;
  isBot?: boolean;
  isGroup?: boolean;
  color: string;
}

export const MOCK_CHATS: MockChat[] = [
  { id: "1", name: "Alice", initials: "AL", message: "Привет! Как дела?", time: "14:32", unread: 3, online: true, color: "#6366F1" },
  { id: "2", name: "NovaFather", initials: "NF", message: "Бот обновлён до v2.1", time: "13:15", unread: 0, online: true, isBot: true, color: "#00F0FF" },
  { id: "3", name: "Bob", initials: "BO", message: "Отправил документы", time: "12:48", unread: 1, online: false, color: "#10B981" },
  { id: "4", name: "Crypto Group", initials: "CG", message: "Новый протокол MLS...", time: "11:20", unread: 12, online: false, isGroup: true, color: "#F59E0B" },
  { id: "5", name: "Diana", initials: "DI", message: "📎 image7854.png", time: "10:05", unread: 0, online: true, color: "#EC4899" },
  { id: "6", name: "Eve", initials: "EV", message: "Ключи обновлены", time: "09:30", unread: 0, online: false, color: "#8B5CF6" },
];

export type Theme = "dark" | "light";
export type Concept = "A" | "B" | "C" | "D" | "E" | "all";
export type Variant = "glass" | "solid" | "pastel" | "liquid" | "ethereal";

const CONCEPT_MAP: Record<Exclude<Concept, "all">, Variant> = {
  A: "glass", B: "solid", C: "pastel", D: "liquid", E: "ethereal",
};

const ALL_VARIANTS: Variant[] = ["glass", "solid", "pastel", "liquid", "ethereal"];
const VARIANT_LABELS: Record<Variant, string> = {
  glass: "iOS Glass", solid: "Cyber Muted", pastel: "Organic Soft",
  liquid: "Liquid Glass", ethereal: "Neo-Ethereal",
};

export function getVariants(concept: Concept): Variant[] {
  return concept === "all" ? ALL_VARIANTS : [CONCEPT_MAP[concept]];
}

export function variantLabel(v: Variant): string {
  return VARIANT_LABELS[v];
}
