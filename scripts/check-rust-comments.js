import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RUST_FOLDER = "src-tauri/src";
const LITERAL_OR_COMMENT =
  /r(#*)"[\s\S]*?"\1|"(?:\\[\s\S]|[^"\\])*"|'(?:\\.[^']*|[^'\\])'|\/\/[^\n]*|\/\*[\s\S]*?\*\//gu;

const problems = readdirSync(RUST_FOLDER, { recursive: true })
  .filter((file) => file.endsWith(".rs"))
  .flatMap((file) => {
    const content = readFileSync(join(RUST_FOLDER, file), "utf8");
    return [...content.matchAll(LITERAL_OR_COMMENT)]
      .filter(([text]) => text.startsWith("/"))
      .map(({ index }) => `${RUST_FOLDER}/${file}:${content.slice(0, index).split("\n").length}`);
  });

if (problems.length > 0) {
  console.error(`Pas de commentaire dans le code :\n${problems.join("\n")}`);
  process.exitCode = 1;
}
