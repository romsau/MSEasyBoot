import { describe, expect, it } from "vitest";
import { formatDate } from "../i18n/language";
import { cardProblem, formatBytes, selectedCard, type Card } from "./cards";
import {
  CATALOG,
  SAMPLEBOOT,
  installableSystems,
  totalBytes,
  withReleases,
  type SystemEntry,
} from "./catalog";
import { firmwareLine, preselectedFirmware, detectionToShow, type Detection } from "./firmware";
import {
  asInstallError,
  mergeOutcomes,
  nothingInstalled,
  retryableSystems,
  stepPercents,
  stopActions,
  stoppedStep,
  type Missing,
} from "./install";
import { initialLanguage } from "../i18n/language";

describe("firmwareLine", () => {
  it.each([
    ["1.3.0.12", "1.3"],
    ["v1.4.0", "1.4"],
    ["1.4.0.8\n", "1.4"],
    ["1.30.0", null],
    ["1.2.9", null],
    ["", null],
  ])("%j donne %j", (version, expectedLine) => {
    expect(firmwareLine(version)).toBe(expectedLine);
  });
});

describe("détection du firmware", () => {
  const usbDetection: Detection = { version: "1.4.0.8", source: "usb" };

  it("préselectionne la version trouvée, sauf si un choix est déjà fait", () => {
    expect(preselectedFirmware(null, usbDetection)).toBe("1.4");
    expect(preselectedFirmware("1.3", usbDetection)).toBe("1.3");
    expect(preselectedFirmware(null, { ...usbDetection, version: "2.0" })).toBe("1.3");
    expect(preselectedFirmware(null, null)).toBe("1.3");
  });

  it("ne mentionne plus la détection quand le choix dit autre chose", () => {
    expect(detectionToShow("1.4", usbDetection)).toBe(usbDetection);
    expect(detectionToShow("1.3", usbDetection)).toBeNull();
    expect(detectionToShow("1.4", null)).toBeNull();
    expect(detectionToShow("1.3", { ...usbDetection, version: "2.0" })).toBeNull();
  });
});

describe("installable", () => {
  const only14: SystemEntry = { ...CATALOG[1]!, id: "sampqol", firmwares: ["1.4"] };
  const catalog = [only14, CATALOG[0]!];

  it("écarte un système choisi qui ne démarre pas sur ce firmware", () => {
    const chosen = new Set(["sampqol", "melodee"] as const);
    expect(installableSystems(chosen, "1.3", catalog).map((system) => system.id)).toEqual([
      "melodee",
    ]);
    expect(installableSystems(chosen, "1.4", catalog)).toHaveLength(2);
  });

  it("ne compte SampleBoot qu'avec le menu", () => {
    expect(totalBytes([], "downloadBytes", SAMPLEBOOT)).toBe(SAMPLEBOOT.downloadBytes);
    expect(totalBytes([], "downloadBytes", null)).toBe(0);
  });
});

describe("withReleases", () => {
  it("garde les versions connues sans réponse", () => {
    expect(withReleases({})).toEqual({ systems: CATALOG, sampleBoot: SAMPLEBOOT });
  });

  it("prend la nouvelle version et estime la place nécessaire", () => {
    const melodee = CATALOG[0]!;
    const release = {
      version: "1.2.0",
      published: "2027-01-02",
      downloadBytes: melodee.downloadBytes * 2,
    };
    const { systems } = withReleases({ melodee: release });
    expect(systems[1]).toEqual(CATALOG[1]);
    expect(systems[0]).toEqual({
      ...melodee,
      ...release,
      installedBytes: melodee.installedBytes * 2,
    });
  });
});

describe("cardProblem", () => {
  const card: Card = {
    id: "a",
    name: "A",
    fileSystem: "exFAT",
    totalBytes: 64e9,
    freeBytes: 1e9,
    writable: true,
  };

  it("accepte une carte exFAT déverrouillée", () => {
    expect(cardProblem(card)).toBeNull();
  });
  it("refuse un autre format ou une carte verrouillée", () => {
    expect(cardProblem({ ...card, fileSystem: "FAT32" })).toBe("format");
    expect(cardProblem({ ...card, writable: false })).toBe("locked");
  });

  it("choisit d'office la seule carte utilisable, jamais une carte refusée", () => {
    const refused = { ...card, id: "b", writable: false };
    const other = { ...card, id: "c" };
    expect(selectedCard([refused, card], null)).toBe(card);
    expect(selectedCard([refused, card], "b")).toBe(card);
    expect(selectedCard([card, other], null)).toBeUndefined();
    expect(selectedCard([card, other], "c")).toBe(other);
    expect(selectedCard([refused], "b")).toBeUndefined();
    expect(selectedCard(null, "a")).toBeUndefined();
  });
});

it("formatDate", () => {
  expect(formatDate("2026-12-07", "fr")).toBe("7 déc. 2026");
  expect(formatDate("2026-12-07", "en")).toBe("Dec 7, 2026");
  expect(formatDate("", "fr")).toBe("");
});

it("formatBytes", () => {
  expect(formatBytes(182_269_242, { giga: "Go", mega: "Mo" })).toBe("182 Mo");
  expect(formatBytes(41.3e9, { giga: "GB", mega: "MB" })).toBe("41 GB");
});

describe("initialLanguage", () => {
  it.each([
    [null, "fr-FR", "fr"],
    [null, "en-US", "en"],
    [null, "sv-SE", "en"],
    ["en", "fr-FR", "en"],
    ["xx", "fr", "fr"],
  ] as const)("choix %j, système %j : %j", (saved, system, language) => {
    expect(initialLanguage(saved, system)).toBe(language);
  });
});

describe("suite d'une installation", () => {
  const missing = (id: Missing["id"], reason: Missing["reason"]): Missing => ({
    id,
    name: id,
    reason,
  });

  it("partage le pourcentage global entre les deux étapes", () => {
    expect(stepPercents(28)).toEqual({ download: 56, copy: 0 });
    expect(stepPercents(50)).toEqual({ download: 100, copy: 0 });
    expect(stepPercents(99)).toEqual({ download: 100, copy: 98 });
  });

  it("situe l'arrêt", () => {
    expect(stoppedStep("cardGone", 72)).toBe("copy");
    expect(stoppedStep("cardLocked", 50)).toBe("copy");
    expect(stoppedStep("cancelled", 20)).toBe("download");
    expect(stoppedStep("corruptDownload", 50)).toBe("download");
  });

  it("ne propose de réessayer que si cela peut servir", () => {
    expect(stopActions("network")).toEqual(["leave", "retry"]);
    expect(stopActions("cardFull")).toEqual(["otherCard", "retry"]);
    expect(stopActions("verifyFailed")).toEqual(["leave", "otherCard"]);
    expect(stopActions("badArchive")).toEqual(["leave"]);
  });

  it("ne reprend que les systèmes manquants, puis ajoute leur résultat", () => {
    const before = {
      installed: ["melodee"],
      missing: [missing("sampqol", "network"), missing("mpc600s", "badArchive")],
      mode: "menu",
    } as const;
    expect(retryableSystems(before)).toEqual(["sampqol"]);
    expect(mergeOutcomes(before, { installed: ["sampqol"], missing: [], mode: "menu" })).toEqual({
      installed: ["melodee", "sampqol"],
      missing: [missing("mpc600s", "badArchive")],
      mode: "menu",
    });
    const again = {
      installed: [],
      missing: [missing("sampqol", "corruptDownload")],
      mode: "direct",
    } as const;
    const { missing: stillMissing, mode } = mergeOutcomes(before, again);
    expect(stillMissing).toEqual([
      missing("mpc600s", "badArchive"),
      missing("sampqol", "corruptDownload"),
    ]);
    expect(mode).toBe("menu");
  });

  it("explique qu'aucun système n'a été installé", () => {
    const outcome = {
      installed: [],
      missing: [missing("melodee", "badArchive"), missing("sampqol", "network")],
      mode: "menu" as const,
    };
    expect(nothingInstalled(outcome)).toEqual({ code: "network", name: "sampqol" });
    const damaged = [missing("melodee", "badArchive")];
    expect(nothingInstalled({ ...outcome, missing: damaged }).code).toBe("badArchive");
    expect(nothingInstalled({ ...outcome, missing: [] })).toEqual({ code: "unknownSystem" });
  });

  it("garde le code d'une erreur de Rust", () => {
    expect(asInstallError({ code: "cardGone" })).toEqual({ code: "cardGone" });
    expect(asInstallError({ code: "tooHot" }).code).toBe("computer");
    expect(asInstallError("panne")).toEqual({ code: "computer", detail: "panne" });
  });
});
