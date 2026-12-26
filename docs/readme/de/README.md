<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | **Deutsch** | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Installiert alternative Betriebssysteme auf einer microSD-Karte für die Akai MPC Sample, ganz ohne Dateien zu verschieben. Für macOS ab 13.3 und Windows.

**[Für Mac oder Windows laden](https://mseasyboot.web.app/de/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## So funktioniert es

1. Wählen Sie Ihre microSD-Karte. Ist sie nicht mit **exFAT** formatiert, kann die App sie formatieren; dabei wird alles gelöscht.
2. Wählen Sie die Systeme und die Version Ihrer MPC Sample (1.3 oder 1.4) und starten Sie die Installation.

Stecken Sie die Karte in die MPC Sample und schalten Sie sie ein. Bei mehreren Systemen wählen Sie eines in einem Menü. Ohne die Karte startet sie wie gewohnt.

Ihre Projekte und Samples auf der Karte bleiben unberührt.

**Bei Version 1.4** müssen Sie den Developer Mode der MPC Sample einschalten. Das bleibt dauerhaft gespeichert, und jeder per USB verbundene Computer kann dann ihre Dateien ändern.

## Systeme

| System | Autor | Seite |
|---|---|---|
| **SampleBoot** (Startmenü) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Diese Programme gehören ihren Autoren. MSEasyBoot lädt sie von deren offiziellen Seiten, ohne ihre Dateien zu verändern, und jedes behält seine eigene Lizenz. Vielen Dank an sie alle.

## Erster Start

Die macOS-App ist signiert. Die Windows-App ist noch nicht signiert, daher fragt Windows nach einer Bestätigung: Weitere Informationen > Trotzdem ausführen.

## Entwicklung

Benötigt Node.js und Rust.

```sh
npm install
npm start
```

## Lizenz

MSEasyBoot steht unter der [MIT-Lizenz](../../../LICENSE).

---

Unabhängiges Projekt, nicht mit Akai Professional oder inMusic verbunden.
