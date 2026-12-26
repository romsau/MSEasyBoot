<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | **Polski** | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Instaluje alternatywne systemy na karcie microSD do Akai MPC Sample, bez ręcznego kopiowania plików. Dla macOS 13.3 lub nowszego i Windows.

**[Pobierz na Mac lub Windows](https://mseasyboot.web.app/pl/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Jak to działa

1. Wybierz kartę microSD. Jeśli nie ma formatu **exFAT**, aplikacja może ją sformatować, co usuwa całą zawartość.
2. Wybierz systemy i wersję swojego MPC Sample (1.3 lub 1.4), a potem zainstaluj.

Włóż kartę do MPC Sample i włącz go. Przy kilku systemach wybierzesz jeden z nich w menu. Bez karty uruchamia się jak zwykle.

Twoje projekty i sample na karcie pozostają nietknięte.

**W wersji 1.4** trzeba włączyć Developer Mode w MPC Sample. Zostaje po tym trwały ślad, a każdy komputer podłączony przez USB może wtedy zmieniać jego pliki.

## Systemy

| System | Autor | Strona |
|---|---|---|
| **SampleBoot** (menu startowe) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Te programy należą do swoich autorów. MSEasyBoot pobiera je z ich oficjalnych stron, nie zmieniając plików, a każdy zachowuje własną licencję. Dziękujemy im wszystkim.

## Pierwsze uruchomienie

Aplikacja na macOS jest podpisana. Wersja na Windows nie jest jeszcze podpisana, więc Windows poprosi o potwierdzenie: Więcej informacji > Uruchom mimo to.

## Rozwój

Wymaga Node.js i Rust.

```sh
npm install
npm start
```

## Licencja

MSEasyBoot jest udostępniany na [licencji MIT](../../../LICENSE).

---

Projekt niezależny, niezwiązany z Akai Professional ani inMusic.
