import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InstallProgress } from "./install";

type RecordedCall = [command: string, args: unknown];

async function loadIpc(inApp: boolean) {
  vi.resetModules();
  if (inApp) vi.stubGlobal("isTauri", true);
  return import("./ipc");
}

function fakeRust(answer: (command: string, args: unknown) => unknown) {
  const calls: RecordedCall[] = [];
  mockIPC((command, args) => {
    calls.push([command, args]);
    return answer(command, args);
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearMocks();
});

describe("dans l'app", () => {
  it("vérifie les versions à chaque demande, et le firmware une fois par lancement", async () => {
    const detection = { version: "1.4.0.8", source: "usb" };
    const releases = { releases: {}, upToDate: true };
    const calls = fakeRust((command) => (command === "detect_firmware" ? detection : releases));
    const ipc = await loadIpc(true);
    expect(await ipc.checkReleases()).toEqual(releases);
    expect(await ipc.checkReleases()).toEqual(releases);
    expect(await ipc.detectFirmware()).toEqual(detection);
    await ipc.detectFirmware();
    expect(calls.map(([command]) => command)).toEqual([
      "check_releases",
      "check_releases",
      "detect_firmware",
    ]);
  });

  it("relit les cartes à chaque demande, et éjecte la bonne", async () => {
    const calls = fakeRust((command) => (command === "eject_card" ? false : []));
    const ipc = await loadIpc(true);
    await ipc.listCards();
    expect(await ipc.listCards()).toEqual([]);
    expect(await ipc.ejectCard("disk6")).toBe(false);
    expect(calls).toEqual([
      ["list_cards", {}],
      ["list_cards", {}],
      ["eject_card", { cardId: "disk6" }],
    ]);
  });

  it("demande le formatage de la carte à Rust", async () => {
    const formatted = { id: "disk6|exfat" };
    const calls = fakeRust(() => formatted);
    const ipc = await loadIpc(true);
    expect(await ipc.formatCard("disk6|fat")).toEqual(formatted);
    expect(calls).toEqual([["format_card", { cardId: "disk6|fat" }]]);
  });

  it("transmet l'installation, sa progression et son résultat", async () => {
    const progress: InstallProgress = {
      percent: 7,
      phase: { kind: "downloading", name: "Melodee", retry: 0 },
      skipped: null,
    };
    const outcome = { installed: ["melodee"], missing: [], mode: "direct" };
    const calls = fakeRust((_, args) => {
      const { onProgress } = args as {
        onProgress: { onmessage: (installProgress: InstallProgress) => void };
      };
      onProgress.onmessage(progress);
      return outcome;
    });
    const ipc = await loadIpc(true);
    const onProgress = vi.fn();
    expect(await ipc.install("disk6", ["melodee"], ["sampqol"], onProgress)).toEqual(outcome);
    expect(onProgress).toHaveBeenCalledExactlyOnceWith(progress);
    expect(calls[0]).toMatchObject([
      "install",
      { cardId: "disk6", systems: ["melodee"], removed: ["sampqol"] },
    ]);
  });

  it("rend l'erreur de Rust telle quelle", async () => {
    fakeRust(() => {
      throw { code: "cardGone" };
    });
    const ipc = await loadIpc(true);
    await expect(ipc.install("disk6", ["melodee"], [], vi.fn())).rejects.toEqual({
      code: "cardGone",
    });
  });

  it("ouvre les pages, annule et vide les téléchargements par Rust", async () => {
    const calls = fakeRust(() => null);
    const ipc = await loadIpc(true);
    ipc.openPage("https://github.com/pxcm/SampleBoot");
    ipc.cancelInstall();
    ipc.discardDownloads();
    await vi.waitFor(() => {
      expect(calls).toHaveLength(3);
    });
    expect(calls).toEqual([
      ["plugin:opener|open_url", { url: "https://github.com/pxcm/SampleBoot", with: undefined }],
      ["cancel_install", {}],
      ["discard_downloads", {}],
    ]);
  });

  it("note un refus de Rust sans faire tomber l'app", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fakeRust(() => {
      throw new Error("refusé");
    });
    const ipc = await loadIpc(true);
    ipc.openPage("https://example.com/");
    ipc.cancelInstall();
    ipc.discardDownloads();
    await vi.waitFor(() => {
      expect(errorLog).toHaveBeenCalledTimes(3);
    });
  });
});

describe("dans un simple navigateur", () => {
  it("répond sans jamais appeler Rust", async () => {
    vi.useFakeTimers();
    const calls = fakeRust(() => null);
    const openWindow = vi.spyOn(window, "open").mockReturnValue(null);
    const ipc = await loadIpc(false);
    expect(await ipc.checkReleases()).toEqual({ releases: {}, upToDate: true });
    expect(await ipc.detectFirmware()).toBeNull();
    const cards = await ipc.listCards();
    expect(cards.map((card) => card.fileSystem)).toEqual(["exFAT", "FAT32"]);
    expect(await ipc.ejectCard("1")).toBe(true);

    const formatting = ipc.formatCard("2");
    const unknown = ipc.formatCard("9").catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect((await formatting).fileSystem).toBe("exFAT");
    expect(await unknown).toEqual({ code: "cardGone" });
    expect((await ipc.listCards()).map((card) => card.fileSystem)).toEqual(["exFAT", "exFAT"]);

    ipc.openPage("https://github.com/pxcm/SampleBoot");
    expect(openWindow).toHaveBeenCalledExactlyOnceWith(
      "https://github.com/pxcm/SampleBoot",
      "_blank",
      "noopener",
    );

    const installing = ipc.install("1", ["melodee"], [], vi.fn()).catch((error: unknown) => error);
    ipc.cancelInstall();
    ipc.discardDownloads();
    await vi.runAllTimersAsync();
    expect(await installing).toMatchObject({ code: "cancelled" });
    expect(calls).toEqual([]);
    vi.useRealTimers();
  });
});
