import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Card } from "./cards";
import type { SystemId, Releases } from "./catalog";
import type { Detection } from "./firmware";
import type { CardContent } from "./content";
import type { InstallProgress, Outcome } from "./install";
import { preview } from "./preview";

const inBrowser = import.meta.env.DEV && !isTauri();

export type ReleaseCheck = { releases: Releases; upToDate: boolean };

export function checkReleases(): Promise<ReleaseCheck> {
  return inBrowser ? Promise.resolve({ releases: {}, upToDate: true }) : invoke("check_releases");
}

export function openPage(url: string) {
  if (inBrowser) window.open(url, "_blank", "noopener");
  else openUrl(url).catch(console.error);
}

let detection: Promise<Detection | null> | undefined;

export function detectFirmware(): Promise<Detection | null> {
  detection ??= inBrowser ? preview.detectFirmware() : invoke<Detection | null>("detect_firmware");
  return detection;
}

export function listCards(): Promise<readonly Card[]> {
  return inBrowser ? preview.listCards() : invoke("list_cards");
}

export function readCard(cardId: string): Promise<CardContent> {
  return inBrowser ? preview.readCard(cardId) : invoke("read_card", { cardId });
}

export function ejectCard(cardId: string): Promise<boolean> {
  return inBrowser ? Promise.resolve(true) : invoke("eject_card", { cardId });
}

export function formatCard(cardId: string): Promise<Card> {
  return inBrowser ? preview.formatCard(cardId) : invoke("format_card", { cardId });
}

export function install(
  cardId: string,
  systems: readonly SystemId[],
  removed: readonly SystemId[],
  onProgress: (progress: InstallProgress) => void,
): Promise<Outcome> {
  if (inBrowser) return preview.install(cardId, systems, removed, onProgress);
  const channel = new Channel<InstallProgress>(onProgress);
  return invoke("install", { cardId, systems, removed, onProgress: channel });
}

export function cancelInstall() {
  if (inBrowser) preview.cancel();
  else invoke("cancel_install").catch(console.error);
}

export function discardDownloads() {
  if (!inBrowser) invoke("discard_downloads").catch(console.error);
}

export function checkUpdate(): Promise<string | null> {
  return inBrowser ? preview.checkUpdate() : invoke("check_update");
}

export function downloadUpdate(onPercent: (percent: number) => void): Promise<void> {
  if (inBrowser) return preview.downloadUpdate(onPercent);
  return invoke("download_update", { onProgress: new Channel<number>(onPercent) });
}

export function restartToUpdate(): Promise<void> {
  return inBrowser ? Promise.resolve() : invoke("restart_to_update");
}
