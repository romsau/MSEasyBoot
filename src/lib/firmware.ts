export const FIRMWARE_LINES = ["1.3", "1.4"] as const;
export type FirmwareLine = (typeof FIRMWARE_LINES)[number];

export function firmwareLine(version: string): FirmwareLine | null {
  const [, majorMinor] = /^v?(\d+\.\d+)(?:\.|$)/.exec(version.trim()) ?? [];
  return FIRMWARE_LINES.find((supportedLine) => supportedLine === majorMinor) ?? null;
}

export type Detection = { version: string; source: "usb" | "card" };

export function preselectedFirmware(
  pickedFirmware: FirmwareLine | null,
  detection: Detection | null,
): FirmwareLine {
  return pickedFirmware ?? (detection && firmwareLine(detection.version)) ?? "1.3";
}

export function detectionToShow(
  chosenFirmware: FirmwareLine,
  detection: Detection | null,
): Detection | null {
  if (detection === null) return null;
  return firmwareLine(detection.version) === chosenFirmware ? detection : null;
}
