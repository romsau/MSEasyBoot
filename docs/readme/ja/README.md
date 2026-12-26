<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | **日本語** | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Akai MPC Sample用のmicroSDカードに、ファイル操作なしで別のOSをインストールします。macOS 13.3以降とWindowsに対応しています。

**[Mac版・Windows版をダウンロード](https://mseasyboot.web.app/ja/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## 使い方

1. microSDカードを選びます。**exFAT**形式でない場合はアプリでフォーマットできますが、内容はすべて消去されます。
2. OSとMPC Sampleのバージョン（1.3または1.4）を選び、インストールします。

カードをMPC Sampleに入れて電源を入れます。複数のOSを入れた場合は、メニューで選べます。カードがなければ、いつもどおり起動します。

カードにあるプロジェクトやサンプルには触れません。

**バージョン1.4では**、MPC SampleのDeveloper Modeをオンにする必要があります。その記録は消せず、USBでつないだパソコンから中のファイルを変更できるようになります。

## 対応OS

| OS | 作者 | ページ |
|---|---|---|
| **SampleBoot** (起動メニュー) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

これらのソフトウェアは各作者のものです。MSEasyBootは公式ページからダウンロードし、ファイルを変更しません。ライセンスもそれぞれのものがそのまま適用されます。作者の皆さんに感謝します。

## 初回の起動

macOS版は署名済みです。Windows版にはまだ署名がないため、Windowsで確認を求められます：詳細情報 > 実行

## 開発

Node.jsとRustが必要です。

```sh
npm install
npm start
```

## ライセンス

MSEasyBootは[MITライセンス](../../../LICENSE)で公開されています。

---

独立したプロジェクトであり、Akai ProfessionalおよびinMusicとは関係ありません。
