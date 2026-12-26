<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | **Italiano** | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Installa sistemi alternativi su una scheda microSD per la Akai MPC Sample, senza spostare file. Per macOS 13.3 o successivo e Windows.

**[Scarica per Mac o Windows](https://mseasyboot.web.app/it/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Come funziona

1. Scegli la tua scheda microSD. Se non è in formato **exFAT**, l’app può formattarla, cancellandone tutto il contenuto.
2. Scegli i sistemi e la versione della tua MPC Sample (1.3 o 1.4), poi installa.

Inserisci la scheda nella MPC Sample e accendila. Con più sistemi, un menu permette di scegliere. Senza la scheda si avvia come sempre.

I progetti e i sample presenti sulla scheda non vengono toccati.

**Con la versione 1.4** bisogna attivare il Developer Mode sulla MPC Sample. Ne resta una traccia permanente, e qualsiasi computer collegato via USB potrà modificarne i file.

## Sistemi

| Sistema | Autore | Pagina |
|---|---|---|
| **SampleBoot** (menu di avvio) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Questi programmi appartengono ai loro autori. MSEasyBoot li scarica dalle pagine ufficiali, senza modificarne i file, e ognuno mantiene la propria licenza. Grazie a tutti loro.

## Primo avvio

L’app per macOS è firmata. Quella per Windows non lo è ancora, quindi Windows chiederà una conferma: Ulteriori informazioni > Esegui comunque.

## Sviluppo

Richiede Node.js e Rust.

```sh
npm install
npm start
```

## Licenza

MSEasyBoot è distribuita con [licenza MIT](../../../LICENSE).

---

Progetto indipendente, non affiliato ad Akai Professional né a inMusic.
