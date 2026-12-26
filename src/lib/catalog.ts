import type { FirmwareLine } from "./firmware";

export type SystemId = "sampqol" | "melodee" | "mpc600s";

export type SystemEntry = {
  id: SystemId;
  name: string;
  author: string;
  page: string;
  version: string;
  published: string;
  firmwares: readonly FirmwareLine[];
  downloadBytes: number;
  installedBytes: number;
};

export const CATALOG: readonly SystemEntry[] = [
  {
    id: "melodee",
    name: "Melodee",
    author: "Kerem Kiliç",
    page: "https://github.com/keremimo/melodee-sample",
    version: "1.1.0",
    published: "2026-12-22",
    firmwares: ["1.3", "1.4"],
    downloadBytes: 157_317_383,
    installedBytes: 201_036_598,
  },
  {
    id: "mpc600s",
    name: "MPC 600 S",
    author: "Lanny C",
    page: "https://github.com/LA-2500/MPC-600-S",
    version: "2.3B",
    published: "2026-12-20",
    firmwares: ["1.3", "1.4"],
    downloadBytes: 108_976_737,
    installedBytes: 111_572_064,
  },
  {
    id: "sampqol",
    name: "SampQOL",
    author: "Snare Bes",
    page: "https://github.com/snarebes/SampQOL-OS",
    version: "0.5.2",
    published: "2026-12-07",
    firmwares: ["1.3", "1.4"],
    downloadBytes: 182_269_242,
    installedBytes: 275_065_456,
  },
];

export const APP_REPOSITORY = "https://github.com/romsau/MSEasyBoot";

export const SAMPLEBOOT = {
  name: "SampleBoot",
  author: "Alessandro “Paxi” D’Esposito",
  page: "https://github.com/pxcm/SampleBoot",
  version: "1.1.0",
  published: "2026-12-19",
  downloadBytes: 785_620,
  installedBytes: 1_647_583,
};

type Release = { version: string; published: string; downloadBytes: number };
export type Releases = Partial<Record<SystemId | "sampleboot", Release>>;
export type Catalog = { systems: readonly SystemEntry[]; sampleBoot: typeof SAMPLEBOOT };

function withRelease<Entry extends typeof SAMPLEBOOT>(
  knownEntry: Entry,
  release: Release | undefined,
): Entry {
  if (release === undefined) return knownEntry;
  const growth = release.downloadBytes / knownEntry.downloadBytes;
  const { version, published, downloadBytes } = release;
  return {
    ...knownEntry,
    version,
    published,
    downloadBytes,
    installedBytes: Math.ceil(knownEntry.installedBytes * growth),
  };
}

export function withReleases(releases: Releases): Catalog {
  return {
    systems: CATALOG.map((system) => withRelease(system, releases[system.id])),
    sampleBoot: withRelease(SAMPLEBOOT, releases.sampleboot),
  };
}

export function runsOn(system: SystemEntry, firmware: FirmwareLine) {
  return system.firmwares.includes(firmware);
}

export function installableSystems(
  chosen: ReadonlySet<SystemId>,
  firmware: FirmwareLine,
  catalog: readonly SystemEntry[],
) {
  return catalog.filter((system) => chosen.has(system.id) && runsOn(system, firmware));
}

export function totalBytes(
  systems: readonly SystemEntry[],
  sizeKey: "downloadBytes" | "installedBytes",
  bootMenu: typeof SAMPLEBOOT | null,
) {
  return systems.reduce((total, system) => total + system[sizeKey], bootMenu?.[sizeKey] ?? 0);
}
