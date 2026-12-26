import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { CATALOG, SAMPLEBOOT, type SystemId } from "../lib/catalog";
import { EMPTY_CARD, type CardContent } from "../lib/content";
import { openPage, readCard } from "../lib/ipc";
import { deferred, show } from "../test/render";
import { SystemsScreen } from "./SystemsScreen";

vi.mock("../lib/ipc", () => ({ openPage: vi.fn(), readCard: vi.fn() }));

const props = {
  firmware: "1.3" as const,
  detected: null,
  catalog: { systems: CATALOG, sampleBoot: SAMPLEBOOT },
  card: {
    id: "1",
    name: "MPC",
    fileSystem: "exFAT",
    totalBytes: 64e9,
    freeBytes: 41e9,
    writable: true,
  },
  chosen: new Set<SystemId>(),
  removed: new Set<SystemId>(),
  onFirmware: vi.fn(),
  onToggle: vi.fn(),
  onToggleRemoval: vi.fn(),
  onDeveloperMode: vi.fn(),
  onCancel: vi.fn(),
  onInstall: vi.fn(),
};
const installButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: new RegExp(`^${french.card.install}`) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(readCard).mockResolvedValue(EMPTY_CARD);
});

describe("OS", () => {
  it("les liste par ordre alphabétique, aucun coché, sans pouvoir installer", async () => {
    show(<SystemsScreen {...props} />);
    const switches = await screen.findAllByRole<HTMLInputElement>("switch");
    expect(switches.map((system) => system.getAttribute("aria-label"))).toEqual([
      "Melodee",
      "MPC 600 S",
      "SampQOL",
    ]);
    expect(switches.some((system) => system.checked)).toBe(false);
    expect(screen.getByText(french.systems.chooseSystem)).toBeTruthy();
    expect(installButton().disabled).toBe(true);
  });

  it("additionne les OS choisis et SampleBoot, puis installe", async () => {
    const chosen = new Set<SystemId>(["sampqol", "melodee"]);
    const { user } = show(<SystemsScreen {...props} chosen={chosen} />);
    await screen.findByRole("switch", { name: "Melodee" });
    expect(installButton().textContent.replaceAll("\u00a0", " ")).toBe("Installer (340 Mo)");
    await user.click(installButton());
    expect(props.onInstall).toHaveBeenCalledExactlyOnceWith({
      card: props.card,
      systemIds: ["melodee", "sampqol"],
      removedIds: [],
      expectedMode: "menu",
    });
  });

  it("refuse d'installer sans assez de place", async () => {
    const fullCard = { ...props.card, freeBytes: 1e6 };
    show(<SystemsScreen {...props} card={fullCard} chosen={new Set<SystemId>(["melodee"])} />);
    expect(await screen.findByText(/Pas assez de place/)).toBeTruthy();
    expect(installButton().disabled).toBe(true);
  });

  it("n'annonce rien de faux pendant la lecture de la carte", async () => {
    const reading = deferred<typeof EMPTY_CARD>();
    vi.mocked(readCard).mockReturnValue(reading.promise);
    show(<SystemsScreen {...props} chosen={new Set<SystemId>(["melodee"])} />);
    expect(screen.getByRole("status").textContent).toBe("");
    expect(installButton().disabled).toBe(true);
    reading.resolve(EMPTY_CARD);
    expect(await screen.findByText(french.systems.directStart("Melodee")[0])).toBeTruthy();
  });

  it("dit qu'un seul OS démarre directement, sans SampleBoot", async () => {
    show(<SystemsScreen {...props} chosen={new Set<SystemId>(["melodee"])} />);
    expect(await screen.findByText(french.systems.directStart("Melodee")[0])).toBeTruthy();
    expect(screen.queryByRole("link", { name: "SampleBoot" })).toBeNull();
  });

  it("ouvre les pages des auteurs sans cocher l'OS ni quitter l'app", async () => {
    const chosen = new Set<SystemId>(["melodee", "sampqol"]);
    const { user } = show(<SystemsScreen {...props} chosen={chosen} />, "en");
    await user.click(await screen.findByRole("link", { name: "Melodee : GitHub" }));
    await user.click(screen.getByRole("link", { name: "SampleBoot" }));
    expect(vi.mocked(openPage).mock.calls).toEqual([
      ["https://github.com/keremimo/melodee-sample"],
      ["https://github.com/pxcm/SampleBoot"],
    ]);
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it("bloque et décoche un OS qui ne démarre pas sur ce firmware", async () => {
    const systems = CATALOG.map((system) =>
      system.id === "sampqol" ? { ...system, firmwares: ["1.4"] as const } : system,
    );
    const catalog = { systems, sampleBoot: SAMPLEBOOT };
    show(<SystemsScreen {...props} catalog={catalog} chosen={new Set<SystemId>(["sampqol"])} />);
    const system = await screen.findByRole<HTMLInputElement>("switch", {
      name: "SampQOL",
      description: french.systems.unavailable("1.3"),
    });
    expect([system.checked, system.disabled]).toEqual([false, true]);
    expect(screen.getByText(french.systems.unavailable("1.3"))).toBeTruthy();
    expect(installButton().disabled).toBe(true);
  });

  it("annule sans installer", async () => {
    const { user } = show(<SystemsScreen {...props} />);
    await user.click(screen.getByRole("button", { name: french.cancel }));
    expect(props.onCancel).toHaveBeenCalledOnce();
    expect(props.onInstall).not.toHaveBeenCalled();
  });
});

describe("OS déjà sur la carte", () => {
  const filledCard: CardContent = {
    inMenu: [
      { id: "melodee", version: "1.0.3", isIncomplete: false },
      { id: "sampqol", version: "0.5.2", isIncomplete: false },
    ],
    direct: null,
    hasMenuSystems: true,
    hasOtherSystems: false,
  };
  const select = (...ids: SystemId[]) => new Set<SystemId>(ids);
  const mainButton = () => {
    const buttons = screen.getAllByRole<HTMLButtonElement>("button");
    return buttons.find((button) => button.className.includes("button--gradient"))!;
  };
  const sentence = () => screen.getByRole("status").textContent;

  async function showCard(content: CardContent, changes: Partial<typeof props> = {}) {
    vi.mocked(readCard).mockResolvedValue(content);
    const shown = show(<SystemsScreen {...props} {...changes} />);
    await screen.findAllByRole("switch");
    return shown;
  }

  it("les montre allumés, et les éteint pour les désinstaller", async () => {
    const { user } = await showCard(filledCard);
    const checked = screen.getAllByRole("switch", { checked: true });
    expect(checked.map((system) => system.getAttribute("aria-label"))).toEqual([
      "Melodee",
      "SampQOL",
    ]);
    expect(mainButton().disabled).toBe(true);
    expect(sentence()).toBe(french.systems.menuStart.join(""));
    await user.click(screen.getByRole("switch", { name: "SampQOL" }));
    expect(props.onToggleRemoval).toHaveBeenCalledExactlyOnceWith("sampqol");
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it("demande confirmation avant de désinstaller, et peut renoncer", async () => {
    const { user } = await showCard(filledCard, { removed: select("sampqol") });
    expect(screen.getByText(french.systems.toRemove)).toBeTruthy();
    expect(mainButton().textContent).toBe(french.removal.confirm);
    await user.click(mainButton());
    const name = french.removal.title(["SampQOL"]);
    const dialog = within(screen.getByRole("dialog", { name }));
    const cancel = dialog.getByRole("button", { name: french.cancel });
    expect(document.activeElement).toBe(cancel);
    await user.click(cancel);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(props.onInstall).not.toHaveBeenCalled();
    await user.click(mainButton());
    const confirm = within(screen.getByRole("dialog")).getByRole("button", {
      name: french.removal.confirm,
    });
    await user.click(confirm);
    expect(props.onInstall).toHaveBeenCalledExactlyOnceWith({
      card: props.card,
      systemIds: [],
      removedIds: ["sampqol"],
      expectedMode: "menu",
    });
  });

  it("annonce un démarrage normal quand il ne reste aucun OS", async () => {
    await showCard(filledCard, { removed: select("melodee", "sampqol") });
    expect(sentence()).toBe(french.systems.normalStart.join(""));
  });

  it("garde le menu pour un OS que l'app ne peut pas désinstaller", async () => {
    const content = { ...filledCard, hasOtherSystems: true };
    await showCard(content, { removed: select("melodee", "sampqol") });
    expect(sentence()).toBe(french.systems.menuStart.join(""));
  });

  it("installe et désinstalle en une fois", async () => {
    await showCard(filledCard, { chosen: select("mpc600s"), removed: select("sampqol") });
    expect(mainButton().textContent).toMatch(new RegExp(`^${french.removal.apply} \\(110`));
  });

  it("met à jour par le bouton de la ligne", async () => {
    const first = await showCard(filledCard);
    const name = `Melodee : ${french.systems.updateAction}`;
    const update = screen.getByRole("button", { name, pressed: false });
    expect(update.dataset["tooltip"]).toBe(french.systems.update("1.1.0"));
    await first.user.click(update);
    expect(props.onToggle).toHaveBeenCalledExactlyOnceWith("melodee");
    expect(props.onToggleRemoval).not.toHaveBeenCalled();
    first.unmount();
    await showCard(filledCard, { chosen: select("melodee") });
    expect(screen.getByText(french.systems.toUpdate)).toBeTruthy();
    expect(screen.getByText("1.1.0")).toBeTruthy();
    expect(mainButton().textContent).toMatch(new RegExp(`^${french.systems.updateAction} \\(158`));
  });

  it("remplace un OS qui démarre directement, ou le désinstalle", async () => {
    const direct = { id: "melodee", version: "1.1.0", isIncomplete: false } as const;
    const content = { ...EMPTY_CARD, direct };
    const first = await showCard(content);
    expect(sentence()).toBe(french.systems.directStart("Melodee").join(""));
    first.unmount();
    await showCard(content, { chosen: select("sampqol"), removed: select("melodee") });
    expect(sentence()).toBe(french.systems.directStart("SampQOL").join(""));
  });

  it("ne désinstalle pas un OS copié à la main, et réinstalle un OS incomplet", async () => {
    const content: CardContent = {
      ...filledCard,
      inMenu: [
        { id: "melodee", version: null, isIncomplete: false },
        { id: "sampqol", version: null, isIncomplete: true },
      ],
      hasOtherSystems: true,
    };
    const { user } = await showCard(content, {
      chosen: select("melodee"),
      removed: select("melodee", "sampqol"),
    });
    const byHand = screen.getByRole<HTMLInputElement>("switch", { name: "Melodee" });
    expect([byHand.checked, byHand.disabled]).toEqual([false, true]);
    expect(screen.getByText(french.systems.alreadyPresent)).toBeTruthy();
    expect(screen.getByText(french.systems.incomplete)).toBeTruthy();
    expect(mainButton().disabled).toBe(true);
    await user.click(screen.getByRole("switch", { name: "SampQOL" }));
    expect(props.onToggle).toHaveBeenCalledExactlyOnceWith("sampqol");
  });
});

it("n'avertit du Developer Mode qu'en 1.4, et mène à son explication", async () => {
  const name = "Developer Mode";
  const first = show(<SystemsScreen {...props} />);
  expect(screen.queryByRole("button", { name })).toBeNull();
  await first.user.click(screen.getByRole("button", { name: "1.4" }));
  expect(props.onFirmware).toHaveBeenCalledExactlyOnceWith("1.4");
  first.unmount();
  const { user } = show(<SystemsScreen {...props} firmware="1.4" />);
  const link = screen.getByRole("button", { name });
  expect(link.closest("p")!.textContent).toBe(french.firmware["1.4"].warning);
  await user.click(link);
  expect(props.onDeveloperMode).toHaveBeenCalledOnce();
});
