import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { CATALOG, SAMPLEBOOT } from "../lib/catalog";
import { openPage } from "../lib/ipc";
import { show } from "../test/render";
import { Credits } from "./Credits";

vi.mock("../lib/ipc", () => ({ openPage: vi.fn() }));

it("nomme chaque auteur, SampleBoot en premier, avec un lien vers sa page", async () => {
  const onBack = vi.fn();
  const { user } = show(<Credits onBack={onBack} onClose={vi.fn()} />);
  const credited = [SAMPLEBOOT, ...CATALOG];
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(credited.length);
  for (const [index, { name, author, page }] of credited.entries()) {
    expect(links[index]?.textContent).toContain(`${name}${author}`);
    await user.click(links[index]!);
    expect(openPage).toHaveBeenLastCalledWith(page);
  }
  const back = screen.getByRole("button", { name: french.credits.back });

  await user.click(back);
  expect(onBack).toHaveBeenCalledOnce();
});
