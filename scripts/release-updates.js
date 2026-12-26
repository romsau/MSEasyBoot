import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";

const REPOSITORY = "romsau/MSEasyBoot";
const BUNDLE = "src-tauri/target/universal-apple-darwin/release/bundle";
const SIGNING_KEY = join(homedir(), ".mseasyboot/updater.key");
const KEYCHAIN_SERVICE = "mseasyboot-updater-key";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const { plugins } = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
const tag = `v${version}`;
const folder = mkdtempSync(join(tmpdir(), "mseasyboot-release-"));

function run(command, commandArguments, environment = {}) {
  const { status, stdout, stderr } = spawnSync(command, commandArguments, {
    encoding: "utf8",
    env: { ...process.env, ...environment },
  });
  if (status !== 0) throw new Error(`${command} ${commandArguments[0]} : ${stderr}`);
  return stdout.trim();
}

function keyIdentifier(encodedText) {
  const [, secondLine] = Buffer.from(encodedText, "base64").toString("utf8").split("\n");
  return Buffer.from(secondLine, "base64").subarray(2, 10).toString("hex");
}

function sign(file) {
  const password = run("security", ["find-generic-password", "-s", KEYCHAIN_SERVICE, "-w"]);
  const signing = ["signer", "sign", "-f", SIGNING_KEY, "--app-version", version, file];
  run("npx", ["--no-install", "tauri", ...signing], {
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password,
  });
  const signature = readFileSync(`${file}.sig`, "utf8").trim();
  if (keyIdentifier(signature) !== keyIdentifier(plugins.updater.pubkey)) {
    throw new Error("La clé de signature n'est pas celle inscrite dans l'app.");
  }
  const url = `https://github.com/${REPOSITORY}/releases/download/${tag}/${basename(file)}`;
  return { url, signature };
}

const image = `${BUNDLE}/dmg/MSEasyBoot_${version}_universal.dmg`;
const archive = `${BUNDLE}/macos/MSEasyBoot_${version}_universal.app.tar.gz`;
const windowsInstaller = join(folder, `MSEasyBoot_${version}_x64-setup.exe`);
run("gh", [
  ...["release", "download", tag, "--repo", REPOSITORY],
  ...["--pattern", basename(windowsInstaller), "--dir", folder],
]);
run("gh", [
  ...["attestation", "verify", windowsInstaller, "--repo", REPOSITORY],
  ...["--signer-workflow", `${REPOSITORY}/.github/workflows/release.yml`],
  ...["--source-ref", `refs/tags/${tag}`],
  ...["--source-digest", run("git", ["rev-parse", `${tag}^{commit}`])],
]);

const mac = sign(archive);
const manifest = join(folder, "latest.json");
const platforms = {
  "darwin-aarch64": mac,
  "darwin-x86_64": mac,
  "windows-x86_64": sign(windowsInstaller),
};
writeFileSync(manifest, JSON.stringify({ version, platforms }, null, 2));
run("gh", ["release", "upload", tag, image, archive, manifest, "--repo", REPOSITORY, "--clobber"]);
console.log(`Brouillon ${tag} complet : il reste à le publier.`);
