<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | **한국어**

파일을 직접 다루지 않고 Akai MPC Sample용 microSD 카드에 다른 OS를 설치합니다. macOS 13.3 이상과 Windows를 지원합니다.

**[Mac 또는 Windows용 다운로드](https://mseasyboot.web.app/ko/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## 사용 방법

1. microSD 카드를 선택합니다. **exFAT** 형식이 아니면 앱에서 포맷할 수 있으며, 이때 모든 내용이 삭제됩니다.
2. 시스템과 MPC Sample 버전(1.3 또는 1.4)을 선택한 다음 설치합니다.

카드를 MPC Sample에 넣고 전원을 켭니다. 여러 시스템을 설치했다면 메뉴에서 선택할 수 있습니다. 카드가 없으면 평소처럼 시작합니다.

카드에 있는 프로젝트와 샘플은 그대로 유지됩니다.

**버전 1.4에서는** MPC Sample의 Developer Mode를 켜야 합니다. 이 기록은 영구히 남으며, USB로 연결된 모든 컴퓨터가 파일을 변경할 수 있게 됩니다.

## 시스템

| 시스템 | 제작자 | 페이지 |
|---|---|---|
| **SampleBoot** (시작 메뉴) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

이 소프트웨어들은 각 제작자의 것입니다. MSEasyBoot는 공식 페이지에서 다운로드하고 파일을 변경하지 않으며, 각각의 라이선스는 그대로 유지됩니다. 모든 제작자에게 감사드립니다.

## 첫 실행

macOS 앱은 서명되어 있습니다. Windows 앱에는 아직 서명이 없어 Windows에서 확인을 요청합니다: 추가 정보 > 실행

## 개발

Node.js와 Rust가 필요합니다.

```sh
npm install
npm start
```

## 라이선스

MSEasyBoot는 [MIT 라이선스](../../../LICENSE)로 공개됩니다.

---

독립 프로젝트이며 Akai Professional 및 inMusic과 관련이 없습니다.
