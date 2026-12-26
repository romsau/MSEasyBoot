import { screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { applyTheme } from "../lib/theme";
import { show } from "../test/render";
import { Settings } from "./Settings";

const props = {
  isBackFromCredits: false,
  onCredits: vi.fn(),
  onRepository: vi.fn(),
  onClose: vi.fn(),
};
const computer = { matches: true };
const theme = () => document.documentElement.dataset.theme;
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

beforeEach(() => {
  computer.matches = true;
  vi.stubGlobal("matchMedia", () => computer);
  applyTheme();
});

it("suit le thème de l'ordinateur, puis celui choisi, puis de nouveau l'ordinateur", async () => {
  const { user } = show(<Settings {...props} />);
  const { system, light, dark } = french.settings.themes;
  expect(button(system).getAttribute("aria-pressed")).toBe("true");
  expect(theme()).toBe("dark");

  await user.click(button(light));
  expect(button(light).getAttribute("aria-pressed")).toBe("true");
  expect(theme()).toBe("light");
  applyTheme();
  expect(theme()).toBe("light");

  computer.matches = false;
  await user.click(button(dark));
  expect(theme()).toBe("dark");
  await user.click(button(system));
  expect(theme()).toBe("light");
});

it("montre les langues en deux lettres, avec leur nom dans l'infobulle", () => {
  show(<Settings {...props} />);
  expect(button("FR").dataset.tooltip).toBe("Français");
  expect(button("JA").dataset.tooltip).toBe("日本語");
});

it("ouvre la page GitHub de l'app", async () => {
  const { user } = show(<Settings {...props} />);
  await user.click(button(french.settings.github));
  expect(props.onRepository).toHaveBeenCalledOnce();
});
