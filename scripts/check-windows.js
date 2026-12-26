import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

const WINDOWS_TARGET = "x86_64-pc-windows-msvc";
const EMPTY_RESOURCE_COMPILER = `#!/bin/sh
while [ $# -gt 0 ]; do
  case "$1" in
    /fo | -fo | /FO) : > "$2" ;;
  esac
  shift
done
`;

function runClippy(toolsFolder) {
  writeFileSync(join(toolsFolder, "llvm-rc"), EMPTY_RESOURCE_COMPILER, { mode: 0o755 });
  const { status } = spawnSync(
    "cargo",
    [
      ...["clippy", "--manifest-path", "src-tauri/Cargo.toml", "--target", WINDOWS_TARGET],
      ...["--all-targets", "--locked", "--", "-D", "warnings"],
    ],
    {
      stdio: "inherit",
      env: { ...process.env, PATH: `${toolsFolder}${delimiter}${process.env.PATH}` },
    },
  );
  return status ?? 1;
}

function checkWindowsCode() {
  const { stdout } = spawnSync("rustup", ["target", "list", "--installed"], { encoding: "utf8" });
  if (!stdout?.split("\n").includes(WINDOWS_TARGET)) {
    console.error(`Cible Rust absente : lancez « rustup target add ${WINDOWS_TARGET} ».`);
    return 1;
  }
  const toolsFolder = mkdtempSync(join(tmpdir(), "mseasyboot-"));
  try {
    return runClippy(toolsFolder);
  } finally {
    rmSync(toolsFolder, { recursive: true });
  }
}

if (process.platform !== "win32") process.exitCode = checkWindowsCode();
