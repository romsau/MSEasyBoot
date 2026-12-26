const RELEASES = "https://api.github.com/repos/romsau/MSEasyBoot/releases?per_page=100";
const KINDS = [
  ["Mac", ".dmg"],
  ["Windows", ".exe"],
  ["Mises à jour Mac", ".app.tar.gz"],
];

const response = await fetch(RELEASES);
if (!response.ok) throw new Error(`GitHub a répondu ${response.status}.`);
const releases = await response.json();

function countDownloads(assets, extension) {
  return assets
    .filter(({ name }) => name.endsWith(extension))
    .reduce((total, asset) => total + asset.download_count, 0);
}

function describe(assets) {
  return Object.fromEntries(
    KINDS.map(([kind, extension]) => [kind, countDownloads(assets, extension)]),
  );
}

const rows = releases.map(({ tag_name: version, assets }) => [version, describe(assets)]);
const total = describe(releases.flatMap(({ assets }) => assets));
console.table(Object.fromEntries([...rows, ["Total", total]]));
