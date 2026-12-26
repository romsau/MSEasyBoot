import { describe, expect, it } from "vitest";
import { english } from "./en";
import { french, type Translations } from "./fr";
import { TEXTS } from "./language";

const FILLED_TEXTS: Record<string, [(texts: Translations) => string, ...string[]]> = {
  "OS indisponible": [(texts) => texts.systems.unavailable("1.4"), "1.4"],
  "mise à jour": [(texts) => texts.systems.update("1.1.0"), "1.1.0"],
  "démarrage direct": [(texts) => texts.systems.directStart("Melodee").join(""), "Melodee"],
  "à désinstaller": [(texts) => texts.removal.title(["Melodee", "SampQOL"]), "Melodee", "SampQOL"],
  "désinstallation, un OS": [(texts) => texts.removal.warning("MA-CARTE", 1), "MA-CARTE"],
  "place libre": [(texts) => texts.card.space("41 X", "64 X"), "41 X", "64 X"],
  "mauvais format": [(texts) => texts.card.wrongFormat("FAT32"), "FAT32", "exFAT"],
  "carte trop petite": [(texts) => texts.card.tooSmall("200 X"), "200 X"],
  "carte à formater": [(texts) => texts.formatting.warning("MPC", "32 X"), "MPC", "32 X"],
  pourcentage: [(texts) => texts.install.percent(42), "42", "%"],
  téléchargement: [(texts) => texts.install.downloading("Melodee"), "Melodee"],
  copie: [(texts) => texts.install.copying("Melodee"), "Melodee"],
  "nouvel essai": [(texts) => texts.install.retry(1), "1", "2"],
  "ne pas retirer": [(texts) => texts.install.keepCard("MPC"), "MPC"],
  "laissé de côté, réseau": [(texts) => texts.install.skipped.network("Melodee"), "Melodee"],
  "laissé de côté, abîmé": [(texts) => texts.install.skipped.corruptDownload("Melodee"), "Melodee"],
  "laissé de côté, forme": [(texts) => texts.install.skipped.badArchive("Melodee"), "Melodee"],
  "résultat partiel": [(texts) => texts.partial.title(2, 3), "2", "3"],
  "manquant, réseau": [(texts) => texts.partial.single.network("Melodee"), "Melodee"],
  "manquant, abîmé": [(texts) => texts.partial.single.corruptDownload("Melodee"), "Melodee"],
  "manquant, forme": [(texts) => texts.partial.single.badArchive("Melodee"), "Melodee"],
  "app, nouvelle version": [(texts) => texts.appUpdate.available("1.1.0"), "1.1.0"],
  "app, avancement": [(texts) => texts.appUpdate.running("42 %"), "42 %"],
  "app, prête": [(texts) => texts.appUpdate.ready("1.1.0"), "1.1.0"],
  "plusieurs manquants": [
    (texts) => texts.partial.several(["Melodee", "SampQOL"]),
    "Melodee",
    "SampQOL",
  ],
};

it("énumère trois OS manquants avec des virgules", () => {
  const names = ["SampQOL", "MPC 600 S", "Melodee"];
  expect(french.partial.several(names)).toContain("SampQOL, MPC 600 S et Melodee");
  expect(english.partial.several(names)).toContain("SampQOL, MPC 600 S, and Melodee");
});

function countFunctions(value: unknown): number {
  if (typeof value === "function") return 1;
  if (typeof value !== "object" || value === null) return 0;
  return Object.values(value).reduce<number>((sum, child) => sum + countFunctions(child), 0);
}

describe.each(Object.entries(TEXTS))("phrases à trous, en %s", (_, texts: Translations) => {
  it.each(Object.entries(FILLED_TEXTS))("%s", (_name, [buildText, ...expected]) => {
    const text = buildText(texts);
    for (const expectedPart of expected) expect(text).toContain(expectedPart);
    expect(text).not.toMatch(/undefined|\[object|=>/);
  });

  it("sont toutes vérifiées ici", () => {
    expect(countFunctions(texts) - countFunctions(texts.stopped.reasons)).toBe(
      Object.keys(FILLED_TEXTS).length,
    );
  });

  it("distinguent une version lue sur la MPC d'une version lue sur une carte, qui peut dater", () => {
    expect(texts.version.detected).not.toBe(texts.version.lastStart);
  });
});

describe.each(Object.entries(TEXTS))("arrêts et étapes, en %s", (_, texts: Translations) => {
  const context = { card: "MA-CARTE", name: "Melodee", size: "340 MB" };

  it("citent la carte, le système et la place aux mêmes endroits qu'en français", () => {
    for (const [code, buildText] of Object.entries(texts.stopped.reasons)) {
      const text = buildText(context);
      const inFrench =
        french.stopped.reasons[code as keyof Translations["stopped"]["reasons"]](context);
      expect(text).not.toMatch(/undefined|[{}$]/);
      for (const expectedPart of Object.values(context)) {
        expect(text.includes(expectedPart), `${code} : ${expectedPart}`).toBe(
          inFrench.includes(expectedPart),
        );
      }
    }
  });
});

it.each(Object.entries(TEXTS))(
  "distinguent un OS de plusieurs à désinstaller, en %s",
  (_, texts) => {
    expect(texts.removal.warning("MPC", 2)).not.toBe(texts.removal.warning("MPC", 1));
  },
);

it.each(Object.entries(TEXTS))("citent SampleBoot une seule fois, en %s", (_, texts) => {
  expect(texts.systems.menuStart[1].split("SampleBoot")).toHaveLength(2);
});

it.each(Object.entries(TEXTS))("citent le Developer Mode une seule fois, en %s", (_, texts) => {
  expect(texts.firmware["1.4"].warning?.split("Developer Mode")).toHaveLength(2);
});
