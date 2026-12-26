<img src="../../../src-tauri/icons/logo.svg" width="96" alt="">

# MSEasyBoot

[English](../../../README.md) | **Français** | [Deutsch](../de/README.md) | [Español](../es/README.md) | [Italiano](../it/README.md) | [Português](../pt/README.md) | [Nederlands](../nl/README.md) | [Polski](../pl/README.md) | [Русский](../ru/README.md) | [Türkçe](../tr/README.md) | [日本語](../ja/README.md) | [简体中文](../zh/README.md) | [한국어](../ko/README.md)

Installe des OS alternatifs sur une carte microSD pour l’Akai MPC Sample, sans manipuler de fichiers. Pour macOS 13.3 ou plus récent et Windows.

**[Télécharger pour Mac ou Windows](https://mseasyboot.web.app/fr/)**

<p>
  <img src="card.png" width="49%" alt="MSEasyBoot">
  <img src="systems.png" width="49%" alt="MSEasyBoot">
</p>

## Comment ça marche

1. Choisissez votre carte microSD. Si elle n’est pas au format **exFAT**, l’app peut la formater, ce qui efface tout son contenu.
2. Choisissez les OS et la version de votre MPC Sample (1.3 ou 1.4), puis installez.

Mettez la carte dans la MPC Sample et allumez-la. Avec plusieurs OS, un menu permet de choisir. Sans la carte, elle démarre comme d’habitude.

Vos projets et vos samples présents sur la carte ne sont pas touchés.

**En version 1.4**, il faut activer le Developer Mode sur la MPC Sample. Elle en garde une trace définitive, et tout ordinateur branché en USB peut alors modifier ses fichiers.

## OS proposés

| OS | Auteur | Page |
|---|---|---|
| **SampleBoot** (menu de démarrage) | Alessandro “Paxi” D’Esposito | [pxcm/SampleBoot](https://github.com/pxcm/SampleBoot) |
| **Melodee** | Kerem Kiliç | [keremimo/melodee-sample](https://github.com/keremimo/melodee-sample) |
| **MPC 600 S** | Lanny C | [LA-2500/MPC-600-S](https://github.com/LA-2500/MPC-600-S) |
| **SampQOL** | Snare Bes | [snarebes/SampQOL-OS](https://github.com/snarebes/SampQOL-OS) |

Ces logiciels appartiennent à leurs auteurs. MSEasyBoot les télécharge depuis leurs pages officielles, sans modifier leurs fichiers, et chacun garde sa propre licence. Merci à eux.

## Premier lancement

L’app macOS est signée. Celle pour Windows ne l’est pas encore : Windows vous demandera une confirmation. Choisissez Informations complémentaires > Exécuter quand même.

## Développement

Nécessite Node.js et Rust.

```sh
npm install
npm start
```

## Licence

MSEasyBoot est publiée sous [licence MIT](../../../LICENSE).

---

Projet indépendant, non affilié à Akai Professional ni à inMusic.
