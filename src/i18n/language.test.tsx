import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { english } from "./en";
import { french } from "./fr";
import { japanese } from "./ja";
import {
  formatDate,
  initialLanguage,
  LANGUAGE_NAMES,
  LANGUAGES,
  LanguageProvider,
  TEXTS,
  useLanguage,
} from "./language";

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete window.__SYSTEM_LANGUAGE__;
});

function Probe() {
  const { language, texts, chooseLanguage: choose } = useLanguage();
  return (
    <button
      type="button"
      onClick={() => {
        choose(language === "fr" ? "ja" : "fr");
      }}
    >
      {language} {texts.cancel}
    </button>
  );
}

const renderProbe = () =>
  render(
    <LanguageProvider>
      <Probe />
    </LanguageProvider>,
  );

function describeShape(value: unknown, path = ""): string[] {
  if (typeof value !== "object" || value === null) return [`${path}: ${typeof value}`];
  return Object.entries(value).flatMap(([key, child]) => describeShape(child, `${path}/${key}`));
}

function collectTexts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(collectTexts);
}

describe.each(LANGUAGES.filter((language) => language !== "fr"))("textes en %s", (language) => {
  it("existent tous, au même endroit qu'en français", () => {
    expect(describeShape(TEXTS[language]).sort()).toEqual(describeShape(french).sort());
    expect(collectTexts(TEXTS[language]).filter((text) => text.trim() === "")).toEqual([]);
  });

  it("sont vraiment traduits", () => {
    const others = LANGUAGES.filter((otherLanguage) => otherLanguage !== language);
    const knownTexts = new Set(
      others.flatMap((otherLanguage) => collectTexts(TEXTS[otherLanguage])),
    );
    const untranslatedTexts = collectTexts(TEXTS[language]).filter(
      (text) => text.length > 25 && knownTexts.has(text) && !text.includes("Dev Enhancements"),
    );
    expect(untranslatedTexts).toEqual([]);
  });
});

describe("langues", () => {
  it("portent chacune leur propre nom, toujours le même", () => {
    expect(Object.keys(LANGUAGE_NAMES)).toEqual(LANGUAGES);
    expect(new Set(Object.values(LANGUAGE_NAMES)).size).toBe(LANGUAGES.length);
  });

  it.each([
    ["pt-BR", "pt"],
    ["zh_Hant_TW", "zh"],
    ["KO", "ko"],
    ["de-AT", "de"],
    ["sv-SE", "en"],
    ["", "en"],
  ])("reconnaît celle de l'ordinateur : %s", (system, expected) => {
    expect(initialLanguage(null, system)).toBe(expected);
  });

  it("garde le choix déjà fait, sauf s'il n'existe plus", () => {
    expect(initialLanguage("pl", "fr-FR")).toBe("pl");
    expect(initialLanguage("xx", "fr-FR")).toBe("fr");
  });

  it("écrit les dates comme dans le pays", () => {
    expect(formatDate("2026-12-07", "pt")).toBe("7 dez. 2026");
    expect(formatDate("2026-12-07", "zh")).toBe("2026年12月7日");
  });
});

describe("LanguageProvider", () => {
  it("suit la langue lue par Rust, avant celle du navigateur", () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
    window.__SYSTEM_LANGUAGE__ = "fr-FR";
    renderProbe();
    expect(screen.getByRole("button").textContent).toBe(`fr ${french.cancel}`);
    expect(document.documentElement.lang).toBe("fr");
  });

  it("suit le navigateur quand Rust n'a rien donné", () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("sv-SE");
    renderProbe();
    expect(screen.getByRole("button").textContent).toBe(`en ${english.cancel}`);
  });

  it("change de langue et retient le choix au lancement suivant", async () => {
    window.__SYSTEM_LANGUAGE__ = "fr-FR";
    const first = renderProbe();
    await userEvent.click(screen.getByRole("button"));
    expect(document.documentElement.lang).toBe("ja");
    first.unmount();

    renderProbe();
    expect(screen.getByRole("button").textContent).toBe(`ja ${japanese.cancel}`);
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button").textContent).toBe(`fr ${french.cancel}`);
  });

  it("refuse un écran affiché hors du fournisseur", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow("LanguageProvider manquant");
  });
});
