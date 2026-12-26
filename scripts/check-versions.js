import { readFileSync } from "node:fs";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const versions = {
  "package.json": readJson("package.json").version,
  "src-tauri/tauri.conf.json": readJson("src-tauri/tauri.conf.json").version,
  "src-tauri/Cargo.toml": /^version = "([^"]+)"/m.exec(
    readFileSync("src-tauri/Cargo.toml", "utf8"),
  )?.[1],
};
const [tag] = process.argv.slice(2);
const expected = tag ?? `v${versions["package.json"]}`;
const problems = Object.entries(versions).filter(([, version]) => `v${version}` !== expected);

if (problems.length > 0) {
  const lines = problems.map(([file, version]) => `${file} : ${version ?? "version introuvable"}`);
  console.error(`Version attendue partout : ${expected}\n${lines.join("\n")}`);
  process.exitCode = 1;
}
