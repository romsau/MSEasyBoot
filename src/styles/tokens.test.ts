import { expect, it } from "vitest";
import styles from "./tokens.css?raw";

function tokensOf(selector: string) {
  const block = styles.split(`${selector} {`)[1]?.split("}")[0] ?? "";
  return [...block.matchAll(/^ {2}(--[\w-]+):/gm)].map((match) => match[1]);
}

it("ne réserve aucun jeton au thème sombre", () => {
  const light = tokensOf(':root[data-theme="light"]');
  const dark = tokensOf(':root[data-theme="dark"]');
  expect(dark.length).toBeGreaterThan(0);
  expect(dark.filter((token) => !light.includes(token))).toEqual([]);
});
