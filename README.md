<img src="src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

**English** | [Français](docs/readme/fr/README.md) | [Deutsch](docs/readme/de/README.md) | [Español](docs/readme/es/README.md) | [Italiano](docs/readme/it/README.md) | [Português](docs/readme/pt/README.md) | [Nederlands](docs/readme/nl/README.md) | [Polski](docs/readme/pl/README.md) | [Русский](docs/readme/ru/README.md) | [Türkçe](docs/readme/tr/README.md) | [日本語](docs/readme/ja/README.md) | [简体中文](docs/readme/zh/README.md) | [한국어](docs/readme/ko/README.md)

Install alternative operating systems on a microSD card for the Akai MPC Sample, without handling any files. For macOS 13.3 or later and Windows.

**[Download for Mac or Windows](https://mseasyboot.web.app/)**

<p>
  <img src="docs/readme/en/card.png" width="49%" alt="MSEasyBoot">
  <img src="docs/readme/en/systems.png" width="49%" alt="MSEasyBoot">
</p>

## How it works

1. Choose your microSD card. If it is not in **exFAT** format, the app can format it, which erases everything on it.
2. Choose the systems and your MPC Sample version (1.3 or 1.4), then install.

Put the card in the MPC Sample and turn it on. If you installed several systems, a menu lets you pick one. Without the card, it starts as usual.

Your projects and samples on the card are left untouched.

**On version 1.4**, you must turn on Developer Mode on the MPC Sample. It keeps a permanent record of this, and any computer connected by USB can then change its files.

## Systems

| System | Author | Page |
|---|---|---|
| **SampleBoot** (boot menu) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

These programs belong to their authors. MSEasyBoot downloads them from their official pages, without changing their files, and each one keeps its own licence. Thank you to them all.

## First launch

The macOS app is signed. The Windows app is not signed yet, so Windows will ask you to confirm: More info > Run anyway.

## Development

Requires Node.js and Rust.

```sh
npm install
npm start
```

## Licence

MSEasyBoot is released under the [MIT licence](LICENSE).

---

Independent project, not affiliated with Akai Professional or inMusic.
