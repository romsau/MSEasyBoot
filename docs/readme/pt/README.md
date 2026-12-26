<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | [Français](../fr/README.md) | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | **Português** | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Instala sistemas alternativos em um cartão microSD para a Akai MPC Sample, sem mexer em arquivos. Para macOS 13.3 ou mais recente e Windows.

**[Baixar para Mac ou Windows](https://mseasyboot.web.app/pt/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Como funciona

1. Escolha seu cartão microSD. Se ele não estiver no formato **exFAT**, o app pode formatá-lo, o que apaga todo o conteúdo.
2. Escolha os sistemas e a versão da sua MPC Sample (1.3 ou 1.4) e instale.

Coloque o cartão na MPC Sample e ligue-a. Com vários sistemas, um menu permite escolher. Sem o cartão, ela inicia normalmente.

Seus projetos e samples no cartão não são alterados.

**Na versão 1.4**, é preciso ativar o Developer Mode na MPC Sample. Isso fica registrado para sempre, e qualquer computador conectado por USB poderá alterar os arquivos dela.

## Sistemas

| Sistema | Autor | Página |
|---|---|---|
| **SampleBoot** (menu de inicialização) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Estes programas pertencem aos seus autores. O MSEasyBoot os baixa das páginas oficiais, sem modificar os arquivos, e cada um mantém sua própria licença. Obrigado a todos eles.

## Primeira abertura

O aplicativo para macOS é assinado. O do Windows ainda não é, então o Windows pedirá uma confirmação: Mais informações > Executar assim mesmo.

## Desenvolvimento

Requer Node.js e Rust.

```sh
npm install
npm start
```

## Licença

O MSEasyBoot é distribuído sob a [licença MIT](../../../LICENSE).

---

Projeto independente, sem vínculo com a Akai Professional ou a inMusic.
