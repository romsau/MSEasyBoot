<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | **Türkçe** | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Akai MPC Sample için bir microSD karta, dosyalarla uğraşmadan alternatif sistemler kurar. macOS 13.3 veya sonrası ve Windows için.

**[Mac veya Windows için indir](https://mseasyboot.web.app/tr/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Nasıl çalışır

1. microSD kartınızı seçin. **exFAT** biçiminde değilse uygulama kartı biçimlendirebilir; bu işlem içindeki her şeyi siler.
2. Sistemleri ve MPC Sample sürümünüzü (1.3 veya 1.4) seçip kurun.

Kartı MPC Sample’a takıp açın. Birden çok sistem kurduysanız birini menüden seçersiniz. Kart olmadan her zamanki gibi açılır.

Karttaki projelerinize ve sample’larınıza dokunulmaz.

**Sürüm 1.4’te** MPC Sample’da Developer Mode’u açmanız gerekir. Bunun kaydı kalıcıdır ve USB ile bağlanan her bilgisayar dosyalarını değiştirebilir.

## Sistemler

| Sistem | Geliştirici | Sayfa |
|---|---|---|
| **SampleBoot** (açılış menüsü) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Bu programlar geliştiricilerine aittir. MSEasyBoot onları resmî sayfalarından, dosyalarını değiştirmeden indirir ve her biri kendi lisansını korur. Hepsine teşekkürler.

## İlk açılış

macOS uygulaması imzalıdır. Windows uygulaması henüz imzalı değil, bu yüzden Windows onay ister: Ek bilgi > Yine de çalıştır.

## Geliştirme

Node.js ve Rust gerektirir.

```sh
npm install
npm start
```

## Lisans

MSEasyBoot, [MIT lisansı](../../../LICENSE) ile yayımlanır.

---

Bağımsız bir projedir; Akai Professional veya inMusic ile bağlantılı değildir.
