import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SystemId } from "./catalog";
import type { InstallProgress, Outcome } from "./install";

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => {
  vi.useRealTimers();
  history.replaceState(null, "", "/");
});

const last = (reportedProgress: readonly InstallProgress[]) =>
  reportedProgress[reportedProgress.length - 1];

async function runPreview(systems: readonly SystemId[], query = "", cardId = "1") {
  history.replaceState(null, "", `/${query}`);
  const { preview } = await import("./preview");
  const reportedProgress: InstallProgress[] = [];
  const attempt = async () => {
    reportedProgress.length = 0;
    const ending = preview
      .install(cardId, systems, [], (progress) => reportedProgress.push(progress))
      .then(
        (outcome: Outcome) => ({ outcome, error: null }),
        (error: unknown) => ({ outcome: null, error }),
      );
    await vi.advanceTimersByTimeAsync(5000);
    return ending;
  };
  return { reportedProgress: reportedProgress, attempt };
}

describe("fausse installation", () => {
  it("avance une seule fois de 1 à 100 %, dans l'ordre réel des étapes", async () => {
    const { reportedProgress: reportedProgress, attempt } = await runPreview([
      "melodee",
      "sampqol",
    ]);
    const { outcome } = await attempt();
    expect(outcome).toMatchObject({ installed: ["melodee", "sampqol"], missing: [] });
    expect(reportedProgress.map((progress) => progress.percent)).toEqual(
      Array.from({ length: 100 }, (_, index) => index + 1),
    );
    const steps = reportedProgress.map(
      ({ phase }) => phase.kind + ("name" in phase ? ` ${phase.name}` : ""),
    );
    expect([...new Set(steps)]).toEqual([
      "downloading SampleBoot",
      "downloading Melodee",
      "downloading SampQOL",
      "copying SampleBoot",
      "copying Melodee",
      "copying SampQOL",
      "finishing",
    ]);
  });

  it("ne passe pas par SampleBoot pour un seul OS", async () => {
    const { reportedProgress, attempt } = await runPreview(["melodee"], "", "2");
    expect((await attempt()).outcome).toMatchObject({ installed: ["melodee"], mode: "direct" });
    expect(JSON.stringify(reportedProgress)).not.toContain("SampleBoot");
  });

  it("montre une carte déjà préparée, une carte vide, ou aucune carte", async () => {
    const { preview } = await import("./preview");
    expect(await preview.listCards()).toHaveLength(2);
    expect((await preview.readCard("1")).hasMenuSystems).toBe(true);
    expect((await preview.readCard("2")).hasMenuSystems).toBe(false);
    history.replaceState(null, "", "/?cards=empty");
    expect((await preview.readCard("1")).hasMenuSystems).toBe(false);
    history.replaceState(null, "", "/?cards=none");
    expect(await preview.listCards()).toEqual([]);
  });

  it("laisse de côté le deuxième système après deux nouveaux essais, puis réussit", async () => {
    const { reportedProgress: reportedProgress, attempt } = await runPreview(
      ["melodee", "sampqol", "mpc600s"],
      "?skip=network",
    );
    const missing = { id: "mpc600s", name: "MPC 600 S", reason: "network" };
    expect((await attempt()).outcome).toMatchObject({
      installed: ["melodee", "sampqol"],
      missing: [missing],
    });
    const retries = reportedProgress.flatMap(({ phase }) =>
      phase.kind === "downloading" && phase.name === "MPC 600 S" ? [phase.retry] : [],
    );
    expect([...new Set(retries)]).toEqual([0, 1, 2]);
    expect(last(reportedProgress)?.skipped).toEqual(missing);
    expect(
      reportedProgress.some(({ phase }) => phase.kind === "copying" && phase.name === "MPC 600 S"),
    ).toBe(false);
    expect((await attempt()).outcome?.missing).toEqual([]);
  });

  it("garde le menu en réessayant le seul OS manquant", async () => {
    const { attempt } = await runPreview(["melodee", "sampqol"], "?skip=network", "2");
    expect((await attempt()).outcome).toMatchObject({ installed: ["melodee"], mode: "menu" });
    const { preview } = await import("./preview");
    const retry = preview.install("2", ["sampqol"], [], vi.fn());
    await vi.advanceTimersByTimeAsync(5000);
    expect(await retry).toEqual({ installed: ["sampqol"], missing: [], mode: "menu" });
  });

  it("n'installe rien si le seul système choisi est laissé de côté", async () => {
    const { attempt } = await runPreview(["mpc600s"], "?skip=badArchive");
    expect((await attempt()).outcome).toMatchObject({
      installed: [],
      missing: [{ id: "mpc600s", reason: "badArchive" }],
    });
  });

  it.each([
    ["?stop=cardGone", 72],
    ["?stop=network&at=20", 20],
  ])("s'arrête où l'adresse le demande : %s", async (query, percent) => {
    const { reportedProgress: reportedProgress, attempt } = await runPreview(["melodee"], query);
    const { error } = await attempt();
    expect(error).toMatchObject({ code: new URLSearchParams(query).get("stop"), name: "Melodee" });
    expect(last(reportedProgress)?.percent).toBe(percent);
  });

  it("désinstalle sans rien télécharger ni copier", async () => {
    const { preview } = await import("./preview");
    const onProgress = vi.fn<(progress: InstallProgress) => void>();
    const removal = preview.install("1", [], ["melodee", "sampqol"], onProgress);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await removal).toEqual({ installed: [], missing: [], mode: "menu" });
    const phases = onProgress.mock.calls.map(([progress]) => progress.phase.kind);
    expect([...new Set(phases)]).toEqual(["preparing", "finishing"]);
  });

  it("reste figée jusqu'à l'annulation", async () => {
    const { reportedProgress: reportedProgress, attempt } = await runPreview(
      ["melodee"],
      "?hold=28",
    );
    const ending = attempt();
    await vi.advanceTimersByTimeAsync(5000);
    expect(last(reportedProgress)?.percent).toBe(28);
    const { preview } = await import("./preview");
    preview.cancel();
    await vi.advanceTimersByTimeAsync(30);
    expect((await ending).error).toMatchObject({ code: "cancelled" });
  });
});
