<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | **Русский** | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Устанавливает альтернативные системы на карту microSD для Akai MPC Sample, без ручной работы с файлами. Для macOS 13.3 и новее и Windows.

**[Скачать для Mac или Windows](https://mseasyboot.web.app/ru/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Как это работает

1. Выберите карту microSD. Если она не в формате **exFAT**, приложение может её отформатировать, при этом всё содержимое будет удалено.
2. Выберите системы и версию вашей MPC Sample (1.3 или 1.4), затем запустите установку.

Вставьте карту в MPC Sample и включите её. Если систем несколько, нужная выбирается в меню. Без карты она запускается как обычно.

Ваши проекты и сэмплы на карте остаются нетронутыми.

**В версии 1.4** нужно включить Developer Mode на MPC Sample. Запись об этом останется навсегда, и любой компьютер, подключённый по USB, сможет изменять её файлы.

## Системы

| Система | Автор | Страница |
|---|---|---|
| **SampleBoot** (загрузочное меню) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Эти программы принадлежат своим авторам. MSEasyBoot загружает их с официальных страниц, не изменяя файлы, и каждая сохраняет собственную лицензию. Спасибо всем авторам.

## Первый запуск

Приложение для macOS подписано. Версия для Windows пока не подписана, поэтому Windows попросит подтверждение: Подробнее > Выполнить в любом случае.

## Разработка

Нужны Node.js и Rust.

```sh
npm install
npm start
```

## Лицензия

MSEasyBoot распространяется по [лицензии MIT](../../../LICENSE).

---

Независимый проект, не связанный с Akai Professional и inMusic.
