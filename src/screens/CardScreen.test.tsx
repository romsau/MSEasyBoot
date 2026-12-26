import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import type { Card } from "../lib/cards";
import { show } from "../test/render";
import { CardScreen } from "./CardScreen";

const NO_CARD = french.card.noCard.replaceAll("\u00a0", " ");

const card: Card = {
  id: "1",
  name: "MPC",
  fileSystem: "exFAT",
  totalBytes: 64e9,
  freeBytes: 41e9,
  writable: true,
};
const props = {
  cards: [card],
  card,
  onCard: vi.fn(),
  onRefresh: vi.fn(),
  onFormat: vi.fn(),
  onCancel: vi.fn(),
  onContinue: vi.fn(),
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

beforeEach(() => {
  vi.resetAllMocks();
});

describe("CardScreen", () => {
  it("dit pourquoi une carte est refusée, et empêche de la choisir", async () => {
    const wrongFormat = { ...card, id: "2", name: "FAT", fileSystem: "FAT32" };
    const cards = [
      card,
      wrongFormat,
      { ...card, id: "3", writable: false },
      { ...wrongFormat, id: "4", writable: false },
    ];
    const { user } = show(<CardScreen {...props} cards={cards} card={undefined} />);
    const radios = screen.getAllByRole<HTMLInputElement>("radio");
    expect(radios.map((radio) => radio.disabled)).toEqual([false, true, true, true]);
    const rowTexts = radios.map((radio) => radio.closest("label")!.textContent);
    expect(rowTexts[0]).toContain(french.card.space("41 Go", "64 Go"));
    expect(rowTexts[1]).toContain(french.card.wrongFormat("FAT32"));
    expect(rowTexts[2]).toContain(french.card.locked);
    await user.click(button(french.formatting.open));
    expect(props.onFormat).toHaveBeenCalledExactlyOnceWith(wrongFormat);
    await user.click(radios[0]!);
    expect(props.onCard).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("n'annonce « aucune carte » qu'une fois les cartes lues", async () => {
    const { unmount } = show(<CardScreen {...props} cards={null} card={undefined} />);
    expect(screen.queryByText(NO_CARD)).toBeNull();
    expect(button(french.partial.continue).disabled).toBe(true);
    unmount();
    const { user } = show(<CardScreen {...props} cards={[]} card={undefined} />);
    expect(screen.getByText(NO_CARD)).toBeTruthy();
    expect(screen.queryByText(french.card.chooseCard)).toBeNull();
    expect(button(french.partial.continue).disabled).toBe(true);
    await user.click(button(french.card.detect));
    expect(props.onRefresh).toHaveBeenCalledOnce();
  });

  it("demande de choisir une carte avant de continuer", async () => {
    const cards = [card, { ...card, id: "2" }];
    const { unmount } = show(<CardScreen {...props} cards={cards} card={undefined} />);
    expect(screen.getByText(french.card.chooseCard)).toBeTruthy();
    expect(button(french.partial.continue).disabled).toBe(true);
    unmount();
    const { user } = show(<CardScreen {...props} cards={cards} />);
    expect(screen.queryByText(french.card.chooseCard)).toBeNull();
    await user.click(button(french.partial.continue));
    expect(props.onContinue).toHaveBeenCalledOnce();
    expect(props.onCancel).not.toHaveBeenCalled();
    await user.click(button(french.cancel));
    expect(props.onCancel).toHaveBeenCalledOnce();
  });
});
