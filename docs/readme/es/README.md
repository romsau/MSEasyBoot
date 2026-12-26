<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | **Español** | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Instala sistemas alternativos en una tarjeta microSD para la Akai MPC Sample, sin manipular archivos. Para macOS 13.3 o posterior y Windows.

**[Descargar para Mac o Windows](https://mseasyboot.web.app/es/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Cómo funciona

1. Elija su tarjeta microSD. Si no tiene formato **exFAT**, la aplicación puede formatearla, lo que borra todo su contenido.
2. Elija los sistemas y la versión de su MPC Sample (1.3 o 1.4), y luego instale.

Inserte la tarjeta en la MPC Sample y enciéndala. Si ha instalado varios sistemas, un menú permite elegir uno. Sin la tarjeta, arranca como siempre.

Los proyectos y samples de la tarjeta no se tocan.

**En la versión 1.4**, hay que activar el Developer Mode en la MPC Sample. Queda registrado para siempre, y cualquier ordenador conectado por USB podrá modificar sus archivos.

## Sistemas

| Sistema | Autor | Página |
|---|---|---|
| **SampleBoot** (menú de inicio) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Estos programas pertenecen a sus autores. MSEasyBoot los descarga de sus páginas oficiales, sin modificar sus archivos, y cada uno conserva su propia licencia. Gracias a todos ellos.

## Primer inicio

La aplicación para macOS está firmada. La de Windows aún no lo está, así que Windows le pedirá confirmación: Más información > Ejecutar de todas formas.

## Desarrollo

Requiere Node.js y Rust.

```sh
npm install
npm start
```

## Licencia

MSEasyBoot se publica bajo la [licencia MIT](../../../LICENSE).

---

Proyecto independiente, sin relación con Akai Professional ni inMusic.
