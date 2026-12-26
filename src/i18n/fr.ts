import type { InstallErrorCode, MissingReason } from "../lib/install";
import type { Theme } from "../lib/theme";
import type { FirmwareLine } from "../lib/firmware";

export type Emphasis = readonly [strong: string, rest: string];

type Gesture = readonly [action: string, detail: string];

type StopContext = { card: string; name: string; size: string };

export type Translations = {
  settings: {
    title: string;
    language: string;
    theme: string;
    themes: Record<Theme, string>;
    github: string;
    close: string;
  };
  credits: {
    title: string;
    message: string;
    back: string;
  };
  units: { giga: string; mega: string };
  cancel: string;
  welcome: { subtitle: string; start: string };
  appUpdate: {
    available: (version: string) => string;
    running: (percent: string) => string;
    ready: (version: string) => string;
    restart: string;
    failed: string;
  };
  unexpectedError: string;
  systems: {
    listLabel: string;
    unavailable: (firmware: FirmwareLine) => string;
    chooseSystem: string;
    installed: string;
    alreadyPresent: string;
    incomplete: string;
    toRemove: string;
    updateAction: string;
    toUpdate: string;
    update: (version: string) => string;
    directStart: (name: string) => Emphasis;
    menuStart: Emphasis;
    normalStart: Emphasis;
  };
  removal: {
    title: (names: readonly string[]) => string;
    warning: (card: string, count: number) => string;
    confirm: string;
    apply: string;
    running: string;
    done: string;
    stopped: string;
  };
  card: {
    listLabel: string;
    detect: string;
    noCard: string;
    chooseCard: string;
    space: (free: string, total: string) => string;
    wrongFormat: (format: string) => string;
    locked: string;
    tooSmall: (size: string) => string;
    install: string;
  };
  developerMode: {
    introduction: string;
    gestures: readonly Gesture[];
    caution: string;
    understood: string;
  };
  version: { label: string; detected: string; lastStart: string };
  formatting: {
    open: string;
    title: string;
    warning: (name: string, size: string) => string;
    confirm: string;
    running: string;
    failed: string;
  };
  install: {
    title: string;
    done: string;
    percent: (value: number) => string;
    download: string;
    copy: string;
    preparing: string;
    finishing: string;
    downloading: (name: string) => string;
    copying: (name: string) => string;
    retry: (count: number) => string;
    skipped: Record<MissingReason, (name: string) => string>;
    keepCard: (card: string) => string;
  };
  stopped: {
    title: string;
    cancelled: string;
    interrupted: string;
    reasons: Record<InstallErrorCode, (context: StopContext) => string>;
    marks: Record<InstallErrorCode, string>;
    retry: string;
    resume: string;
    otherCard: string;
    home: string;
  };
  partial: {
    title: (installed: number, total: number) => string;
    single: Record<MissingReason, (name: string) => string>;
    several: (names: readonly string[]) => string;
    marks: Record<MissingReason, string>;
    retry: string;
    continue: string;
  };
  cardReady: {
    subtitle: string;
    eject: string;
    ejected: string;
    ejectFailed: string;
    anotherCard: string;
  };
  firmware: Record<
    FirmwareLine,
    { warning?: string; steps: readonly Gesture[]; directSteps: readonly Gesture[] }
  >;
};

const CHOOSE = ["Choisissez votre OS", "Dans le menu, à chaque démarrage"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Activez le Developer Mode, sans la carte",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Insérez la carte", "MPC Sample éteinte avec son bouton"],
  ["Allumez la MPC et répondez Yes", "Trop tard ? Projet chargé, retirez et remettez la carte"],
] as const;

export const french: Translations = {
  settings: {
    title: "Réglages",
    language: "Langue",
    theme: "Thème",
    themes: { system: "Automatique", light: "Clair", dark: "Sombre" },
    github: "Voir sur GitHub",
    close: "Fermer",
  },
  credits: {
    title: "Crédits",
    message: "MSEasyBoot ne fait qu’installer leur travail. Merci à eux.",
    back: "Retour",
  },
  units: { giga: "Go", mega: "Mo" },
  cancel: "Annuler",
  welcome: {
    subtitle: "Simplifiez l’installation de vos OS sur votre MPC Sample",
    start: "Commencer",
  },
  appUpdate: {
    available: (version) => `Version ${version} disponible`,
    running: (percent) => `Mise à jour… ${percent}`,
    ready: (version) => `La version ${version} est prête`,
    restart: "Redémarrer",
    failed: "La mise à jour a échoué",
  },
  unexpectedError: "Un problème inattendu est survenu. Revenez à l’accueil pour recommencer.",
  systems: {
    listLabel: "Choisir les OS de votre carte",
    unavailable: (firmware) => `Pas disponible pour la version ${firmware}`,
    chooseSystem: "Choisissez au moins un OS",
    installed: "Installé",
    alreadyPresent: "Déjà présent",
    incomplete: "Incomplet",
    toRemove: "Sera désinstallé",
    updateAction: "Mettre à jour",
    toUpdate: "Sera mis à jour",
    update: (version) => `Mise à jour ${version}`,
    directStart: (name) => ["Démarrage direct", ` sur ${name}`],
    menuStart: ["Choix de l’OS", " à chaque démarrage, avec SampleBoot"],
    normalStart: ["Démarrage normal", " de la MPC, sans OS ajouté"],
  },
  removal: {
    title: (names) => `Désinstaller ${new Intl.ListFormat("fr").format(names)} ?`,
    warning: (card, count) =>
      `${count > 1 ? "Ces OS seront supprimés" : "Cet OS sera supprimé"} de la carte « ${card} ». Vos projets et vos samples ne seront pas touchés.`,
    confirm: "Désinstaller",
    apply: "Appliquer",
    running: "Désinstallation…",
    done: "Désinstallation terminée",
    stopped: "Désinstallation arrêtée",
  },
  card: {
    listLabel: "Choisir une carte microSD",
    detect: "Détecter",
    noCard: "Insérez une carte microSD, puis cliquez sur « Détecter ».",
    chooseCard: "Choisissez une carte",
    space: (free, total) => `${free} libres sur ${total}`,
    wrongFormat: (format) => `${format}, exFAT requis`,
    locked: "Verrouillée",
    tooSmall: (size) => `Pas assez de place : il faut ${size}.`,
    install: "Installer",
  },
  developerMode: {
    introduction:
      "Avec la version 1.4, la MPC Sample ne lance un OS depuis la carte que si ce mode est activé.",
    gestures: [
      ["Allumez la MPC Sample", "Sans la carte microSD"],
      ["Appuyez sur SHIFT + Pad 8, puis B2", "Les réglages s’ouvrent"],
      ["Activez Dev Enhancements", "Puis Developer Mode, avec OK à chaque avertissement"],
      ["Éteignez avec le bouton, puis répondez Yes", "Sinon, le réglage n’est pas gardé"],
    ],
    caution:
      "La MPC Sample garde une trace définitive de cette activation. Un ordinateur branché en USB peut alors modifier ses fichiers, sans mot de passe : ne la branchez qu’à un ordinateur de confiance.",
    understood: "J’ai compris",
  },
  version: { label: "Version MPC Sample", detected: "Détectée", lastStart: "Dernier démarrage" },
  formatting: {
    open: "Formater",
    title: "Formater la carte ?",
    warning: (name, size) =>
      `Tout ce que contient la carte « ${name} » (${size}) sera effacé définitivement, y compris vos projets et vos samples.`,
    confirm: "Tout effacer",
    running: "Formatage…",
    failed: "La carte n’a pas pu être formatée. Fermez les fichiers ouverts, puis réessayez.",
  },
  install: {
    title: "Installation",
    done: "Installation terminée",
    percent: (value) => `${String(value)} %`,
    download: "Téléchargement",
    copy: "Copie sur la carte",
    preparing: "Préparation…",
    finishing: "Mise en place…",
    downloading: (name) => `Téléchargement de ${name}…`,
    copying: (name) => `Copie de ${name} sur la carte…`,
    retry: (count) => `Nouvel essai ${String(count)} sur 2`,
    skipped: {
      network: (name) => `${name} non téléchargé`,
      corruptDownload: (name) => `${name} : fichier abîmé`,
      badArchive: (name) => `${name} non pris en charge`,
    },
    keepCard: (card) => `Ne retirez pas la carte « ${card} ».`,
  },
  stopped: {
    title: "Installation arrêtée",
    cancelled: "Installation annulée",
    interrupted: "Installation à refaire",
    reasons: {
      cancelled: () => "Aucun nouvel OS n’a été installé. La carte est comme avant.",
      busy: () => "Une installation est déjà en cours. Attendez sa fin, puis réessayez.",
      unknownSystem: () => "Ce système n’est pas connu de l’application.",
      network: () =>
        "Le téléchargement est impossible. Vérifiez votre connexion internet, puis réessayez.",
      corruptDownload: ({ name }) =>
        `Le fichier de ${name} est arrivé abîmé. Rien n’a été copié sur la carte : réessayez.`,
      badArchive: ({ name }) =>
        `Cette version de ${name} n’est pas encore prise en charge par MSEasyBoot.`,
      cardGone: ({ card }) => `La carte « ${card} » a été retirée. Remettez-la, puis réessayez.`,
      cardRejected: () => "Cette carte n’est pas au format exFAT. Choisissez-en une autre.",
      cardLocked: () =>
        "La carte est protégée contre l’écriture. Déverrouillez-la avec le petit curseur de l’adaptateur, puis réessayez.",
      cardFull: ({ card }) =>
        `Il n’y a pas assez de place sur la carte « ${card} ». Libérez de la place ou choisissez une autre carte.`,
      computerFull: ({ size }) =>
        `Il faut ${size} libres sur votre ordinateur, le temps de l’installation. Libérez de la place, puis réessayez.`,
      accessDenied: () =>
        "Votre ordinateur bloque l’accès à la carte. Autorisez MSEasyBoot dans les réglages de confidentialité, puis réessayez.",
      verifyFailed: () =>
        "La carte n’enregistre pas correctement les fichiers. Elle est peut-être abîmée : essayez-en une autre.",
      cardFailure: () =>
        "La carte n’enregistre pas correctement les fichiers. Elle est peut-être abîmée : essayez-en une autre.",
      interrupted: () =>
        "L’installation s’est coupée juste avant la fin. Certains OS peuvent manquer sur la carte : réessayez.",
      computer: () => "Un fichier n’a pas pu être lu ou écrit sur votre ordinateur. Réessayez.",
    },
    marks: {
      cancelled: "Annulée",
      busy: "Déjà en cours",
      unknownSystem: "Système inconnu",
      network: "Pas de connexion",
      corruptDownload: "Fichier abîmé",
      badArchive: "Non pris en charge",
      cardGone: "Carte retirée",
      cardRejected: "Mauvais format",
      cardLocked: "Carte verrouillée",
      cardFull: "Carte pleine",
      computerFull: "Ordinateur plein",
      accessDenied: "Accès refusé",
      verifyFailed: "Erreur d’écriture",
      cardFailure: "Erreur d’écriture",
      interrupted: "Incomplète",
      computer: "Erreur",
    },
    retry: "Réessayer",
    resume: "Reprendre",
    otherCard: "Autre carte",
    home: "Accueil",
  },
  partial: {
    title: (installed, total) => `${String(installed)} OS sur ${String(total)} installés`,
    single: {
      network: (name) =>
        `${name} n’a pas pu être téléchargé. Vous pouvez réessayer maintenant ou plus tard.`,
      corruptDownload: (name) =>
        `Le fichier de ${name} est arrivé abîmé. Il n’a pas été copié sur la carte.`,
      badArchive: (name) =>
        `Cette version de ${name} n’est pas encore prise en charge par MSEasyBoot.`,
    },
    several: (names) => `${new Intl.ListFormat("fr").format(names)} n’ont pas pu être installés.`,
    marks: {
      network: "Non téléchargé",
      corruptDownload: "Fichier abîmé",
      badArchive: "Non pris en charge",
    },
    retry: "Réessayer",
    continue: "Continuer",
  },
  cardReady: {
    subtitle: "Votre carte est prête, insérez-la dans la MPC Sample.",
    eject: "Éjecter la carte",
    ejected: "Vous pouvez retirer la carte.",
    ejectFailed: "La carte est encore utilisée. Fermez les fichiers ouverts, puis réessayez.",
    anotherCard: "Autre carte",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Insérez la carte", "MPC Sample éteinte"],
        ["Allumez la MPC", "Le menu SampleBoot s’affiche tout seul"],
        CHOOSE,
      ],
      directSteps: [
        ["Insérez la carte", "MPC Sample éteinte"],
        ["Allumez la MPC", "Votre OS démarre tout seul"],
      ],
    },
    "1.4": {
      warning: "En 1.4, activez le Developer Mode sur la MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
