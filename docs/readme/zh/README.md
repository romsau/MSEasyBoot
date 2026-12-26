<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | **简体中文** | [한국어](../ko/README.md)

在 microSD 卡上为 Akai MPC Sample 安装其他系统，无需手动处理文件。支持 macOS 13.3 及更高版本和 Windows。

**[下载 Mac 版或 Windows 版](https://mseasyboot.web.app/zh/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## 使用方法

1. 选择 microSD 卡。如果不是 **exFAT** 格式，应用可以将其格式化，但会清除卡上的所有内容。
2. 选择系统和 MPC Sample 的版本（1.3 或 1.4），然后安装。

将存储卡插入 MPC Sample 并开机。如果安装了多个系统，可在菜单中选择。不插卡时，设备照常启动。

存储卡上的工程和采样不会受到影响。

**使用版本 1.4 时**，需要在 MPC Sample 上开启 Developer Mode。此操作会留下永久记录，之后任何通过 USB 连接的电脑都能更改其中的文件。

## 系统

| 系统 | 作者 | 页面 |
|---|---|---|
| **SampleBoot** (启动菜单) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

这些软件归各自的作者所有。MSEasyBoot 从其官方页面下载，不修改任何文件，各软件保留各自的许可证。感谢所有作者。

## 首次启动

macOS 版应用已签名。Windows 版尚未签名，Windows 会要求您确认：更多信息 > 仍要运行

## 开发

需要 Node.js 和 Rust。

```sh
npm install
npm start
```

## 许可证

MSEasyBoot 以 [MIT 许可证](../../../LICENSE)发布。

---

独立项目，与 Akai Professional 和 inMusic 无关。
