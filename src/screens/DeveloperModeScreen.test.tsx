import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { show } from "../test/render";
import { DeveloperModeScreen } from "./DeveloperModeScreen";

it("explique le Developer Mode, geste par geste, puis se ferme", async () => {
  const onClose = vi.fn();
  const { user } = show(<DeveloperModeScreen onClose={onClose} />);
  const { introduction, gestures, caution, understood } = french.developerMode;
  expect(screen.getByText(introduction)).toBeTruthy();
  expect(screen.getByText(caution)).toBeTruthy();
  expect(gestures).toHaveLength(4);
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
    gestures.map(([action, detail], index) => `${String(index + 1)}${action}${detail}`),
  );
  await user.click(screen.getByRole("button", { name: understood }));
  expect(onClose).toHaveBeenCalledOnce();
});
