<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | **Nederlands** | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Zet alternatieve besturingssystemen op een microSD-kaart voor de Akai MPC Sample, zonder met bestanden te slepen. Voor macOS 13.3 of nieuwer en Windows.

**[Download voor Mac of Windows](https://mseasyboot.web.app/nl/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Hoe het werkt

1. Kies je microSD-kaart. Als die niet als **exFAT** is geformatteerd, kan de app dat doen; daarbij wordt alles gewist.
2. Kies de systemen en de versie van je MPC Sample (1.3 of 1.4) en installeer.

Plaats de kaart in de MPC Sample en zet hem aan. Bij meerdere systemen kies je er een in een menu. Zonder de kaart start hij zoals altijd.

Je projecten en samples op de kaart blijven ongemoeid.

**Bij versie 1.4** moet je de Developer Mode van de MPC Sample inschakelen. Dat blijft voorgoed geregistreerd, en elke computer die via USB is aangesloten kan dan de bestanden wijzigen.

## Systemen

| Systeem | Maker | Pagina |
|---|---|---|
| **SampleBoot** (opstartmenu) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Deze programma’s zijn van hun makers. MSEasyBoot downloadt ze van hun officiële pagina’s, zonder hun bestanden te wijzigen, en elk houdt zijn eigen licentie. Bedankt allemaal.

## Eerste start

De macOS-app is ondertekend. De Windows-app nog niet, dus Windows vraagt om een bevestiging: Meer informatie > Toch uitvoeren.

## Ontwikkeling

Vereist Node.js en Rust.

```sh
npm install
npm start
```

## Licentie

MSEasyBoot wordt uitgebracht onder de [MIT-licentie](../../../LICENSE).

---

Onafhankelijk project, niet verbonden aan Akai Professional of inMusic.
