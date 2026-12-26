import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, expect, it, vi } from "vitest";
import capabilities from "../../src-tauri/capabilities/default.json";
import { french } from "../i18n/fr";
import { CATALOG, SAMPLEBOOT, APP_REPOSITORY } from "./catalog";
import contract from "./contract.json";
import { asInstallError, type InstallMode, type InstallPhase, type Outcome } from "./install";
import * as ipc from "./ipc";

vi.hoisted(() => {
  vi.stubGlobal("isTauri", true);
});

afterEach(clearMocks);

const sorted = (names: Iterable<string>) => [...names].sort();

it("connaît les mêmes codes d'erreur et les mêmes raisons que Rust", () => {
  expect(sorted(Object.keys(french.stopped.reasons))).toEqual(sorted(contract.errorCodes));
  expect(contract.errorCodes.map((code) => asInstallError({ code }).code)).toEqual(
    contract.errorCodes,
  );
  expect(sorted(Object.keys(french.partial.marks))).toEqual(sorted(contract.missingReasons));
});

it("connaît les mêmes phases, les mêmes modes et le même résultat que Rust", () => {
  const phases: Record<InstallPhase["kind"], true> = {
    preparing: true,
    downloading: true,
    copying: true,
    finishing: true,
  };
  const modes: Record<InstallMode, true> = { menu: true, direct: true, none: true };
  const outcome: Record<keyof Outcome, true> = { installed: true, missing: true, mode: true };
  expect(sorted(Object.keys(phases))).toEqual(sorted(contract.phases));
  expect(sorted(Object.keys(modes))).toEqual(sorted(contract.modes));
  expect(sorted(Object.keys(outcome))).toEqual(sorted(contract.outcome));
});

it("propose les mêmes OS que Rust", () => {
  expect(sorted(CATALOG.map((system) => system.id))).toEqual(sorted(contract.systems));
});

it("appelle les commandes de Rust avec les arguments attendus", async () => {
  const calls = new Map<string, readonly string[]>();
  mockIPC((command, commandArguments) => {
    calls.set(command, sorted(Object.keys(commandArguments ?? {})));
  });
  ipc.cancelInstall();
  ipc.discardDownloads();
  await Promise.all([
    ipc.checkReleases(),
    ipc.detectFirmware(),
    ipc.listCards(),
    ipc.ejectCard("disk6"),
    ipc.readCard("disk6"),
    ipc.formatCard("disk6"),
    ipc.checkUpdate(),
    ipc.downloadUpdate(vi.fn()),
    ipc.restartToUpdate(),
    ipc.install("disk6", ["melodee"], ["sampqol"], vi.fn()),
  ]);
  const expectedCalls = Object.entries(contract.commands).map(([command, names]) => [
    command,
    sorted(names),
  ]);
  expect(Object.fromEntries(calls)).toEqual(Object.fromEntries(expectedCalls));
});

it("n'ouvre que des pages autorisées, et n'en autorise aucune autre", () => {
  const allowedPages = capabilities.permissions.flatMap((permission) =>
    typeof permission === "string" ? [] : permission.allow.map(({ url }) => url),
  );
  const openedPages = [APP_REPOSITORY, ...[SAMPLEBOOT, ...CATALOG].map(({ page }) => page)];
  expect(sorted(allowedPages)).toEqual(sorted(openedPages));
});
