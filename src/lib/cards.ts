import type { Translations } from "../i18n/fr";

export type Card = {
  id: string;
  name: string;
  fileSystem: string;
  totalBytes: number;
  freeBytes: number;
  writable: boolean;
};

export type CardProblem = "format" | "locked";

export function cardProblem(card: Card): CardProblem | null {
  if (card.fileSystem.toLowerCase() !== "exfat") return "format";
  if (!card.writable) return "locked";
  return null;
}

export function formatBytes(bytes: number, units: Translations["units"]): string {
  const [value, unit] = bytes >= 1e9 ? [bytes / 1e9, units.giga] : [bytes / 1e6, units.mega];
  return `${String(Math.round(value))} ${unit}`;
}

export function selectedCard(
  cards: readonly Card[] | null,
  selectedId: string | null,
): Card | undefined {
  const usableCards = (cards ?? []).filter((card) => cardProblem(card) === null);
  const onlyCard = usableCards.length === 1 ? usableCards[0] : undefined;
  return usableCards.find((card) => card.id === selectedId) ?? onlyCard;
}
