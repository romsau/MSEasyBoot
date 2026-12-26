import type { Translations } from "./fr";

const CHOOSE = ["OS auswählen", "Im Menü, bei jedem Start"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Developer Mode einschalten, ohne die Karte",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Karte einlegen", "MPC Sample mit ihrer Taste ausgeschaltet"],
  ["MPC einschalten und mit Yes antworten", "Verpasst? Nach dem Laden Karte neu einlegen"],
] as const;

export const german: Translations = {
  settings: {
    title: "Einstellungen",
    language: "Sprache",
    theme: "Design",
    themes: { system: "Automatisch", light: "Hell", dark: "Dunkel" },
    github: "Auf GitHub ansehen",
    close: "Schließen",
  },
  credits: {
    title: "Danksagung",
    message: "MSEasyBoot installiert nur, was diese Autoren geschaffen haben. Vielen Dank an sie.",
    back: "Zurück",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Abbrechen",
  welcome: {
    subtitle: "Installieren Sie OS ganz einfach auf Ihrer MPC Sample",
    start: "Los geht’s",
  },
  appUpdate: {
    available: (version) => `Version ${version} verfügbar`,
    running: (percent) => `Aktualisierung… ${percent}`,
    ready: (version) => `Version ${version} ist bereit`,
    restart: "Neu starten",
    failed: "Aktualisierung fehlgeschlagen",
  },
  unexpectedError:
    "Ein unerwartetes Problem ist aufgetreten. Kehren Sie zur Startseite zurück, um neu zu beginnen.",
  systems: {
    listLabel: "OS auf Ihrer Karte wählen",
    unavailable: (firmware) => `Nicht verfügbar für Version ${firmware}`,
    chooseSystem: "Wählen Sie mindestens ein OS",
    installed: "Installiert",
    alreadyPresent: "Schon vorhanden",
    incomplete: "Unvollständig",
    toRemove: "Wird entfernt",
    updateAction: "Aktualisieren",
    toUpdate: "Wird aktualisiert",
    update: (version) => `Update ${version}`,
    directStart: (name) => ["Direkter Start", ` mit ${name}`],
    menuStart: ["OS-Auswahl", " bei jedem Start, mit SampleBoot"],
    normalStart: ["Normaler Start", " der MPC, ohne zusätzliches OS"],
  },
  removal: {
    title: (names) => `${new Intl.ListFormat("de").format(names)} deinstallieren?`,
    warning: (card, count) =>
      `${count > 1 ? "Diese OS werden" : "Dieses OS wird"} von der Karte „${card}“ entfernt. Ihre Projekte und Samples bleiben unberührt.`,
    confirm: "Deinstallieren",
    apply: "Anwenden",
    running: "Deinstallation…",
    done: "Deinstallation abgeschlossen",
    stopped: "Deinstallation gestoppt",
  },
  card: {
    listLabel: "microSD-Karte wählen",
    detect: "Suchen",
    noCard: "Legen Sie eine microSD-Karte ein und klicken Sie auf „Suchen“.",
    chooseCard: "Wählen Sie eine Karte",
    space: (free, total) => `${free} von ${total} frei`,
    wrongFormat: (format) => `${format}, exFAT nötig`,
    locked: "Gesperrt",
    tooSmall: (size) => `Zu wenig Platz: ${size} nötig.`,
    install: "Installieren",
  },
  developerMode: {
    introduction:
      "Mit Version 1.4 startet die MPC Sample ein OS nur dann von der Karte, wenn dieser Modus eingeschaltet ist.",
    gestures: [
      ["MPC Sample einschalten", "Ohne die microSD-Karte"],
      ["SHIFT + Pad 8 drücken, dann B2", "Die Einstellungen öffnen sich"],
      ["Dev Enhancements einschalten", "Dann Developer Mode, jede Warnung mit OK bestätigen"],
      ["Per Taste ausschalten, mit Yes antworten", "Sonst wird die Einstellung nicht gespeichert"],
    ],
    caution:
      "Die MPC Sample speichert diese Aktivierung dauerhaft. Ein Computer am USB-Anschluss kann dann ohne Passwort ihre Dateien ändern: Verbinden Sie sie nur mit einem vertrauenswürdigen Computer.",
    understood: "Verstanden",
  },
  version: { label: "MPC Sample Version", detected: "Erkannt", lastStart: "Letzter Start" },
  formatting: {
    open: "Formatieren",
    title: "Karte formatieren?",
    warning: (name, size) =>
      `Alles auf der Karte „${name}“ (${size}) wird endgültig gelöscht, auch Ihre Projekte und Samples.`,
    confirm: "Alles löschen",
    running: "Formatierung…",
    failed:
      "Die Karte konnte nicht formatiert werden. Schließen Sie offene Dateien und versuchen Sie es erneut.",
  },
  install: {
    title: "Installation",
    done: "Installation abgeschlossen",
    percent: (value) => `${String(value)} %`,
    download: "Download",
    copy: "Kopie auf die Karte",
    preparing: "Vorbereitung…",
    finishing: "Wird eingerichtet…",
    downloading: (name) => `${name} wird geladen…`,
    copying: (name) => `${name} wird auf die Karte kopiert…`,
    retry: (count) => `Neuer Versuch ${String(count)} von 2`,
    skipped: {
      network: (name) => `${name} nicht geladen`,
      corruptDownload: (name) => `${name}: Datei beschädigt`,
      badArchive: (name) => `${name} nicht unterstützt`,
    },
    keepCard: (card) => `Karte „${card}“ nicht entfernen.`,
  },
  stopped: {
    title: "Installation gestoppt",
    cancelled: "Abgebrochen",
    interrupted: "Nicht vollständig",
    reasons: {
      cancelled: () => "Es wurde kein neues OS installiert. Die Karte ist wie zuvor.",
      busy: () =>
        "Eine Installation läuft bereits. Warten Sie, bis sie fertig ist, und versuchen Sie es dann erneut.",
      unknownSystem: () => "Die App kennt dieses System nicht.",
      network: () =>
        "Der Download ist nicht möglich. Prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.",
      corruptDownload: ({ name }) =>
        `Die Datei von ${name} kam beschädigt an. Auf die Karte wurde nichts kopiert: Versuchen Sie es erneut.`,
      badArchive: ({ name }) =>
        `Diese Version von ${name} wird von MSEasyBoot noch nicht unterstützt.`,
      cardGone: ({ card }) =>
        `Die Karte „${card}“ wurde entfernt. Legen Sie sie wieder ein und versuchen Sie es erneut.`,
      cardRejected: () => "Diese Karte ist nicht im exFAT-Format. Wählen Sie eine andere.",
      cardLocked: () =>
        "Die Karte ist schreibgeschützt. Entsperren Sie sie mit dem kleinen Schalter am Adapter und versuchen Sie es erneut.",
      cardFull: ({ card }) =>
        `Auf der Karte „${card}“ ist nicht genug Platz. Schaffen Sie Platz oder wählen Sie eine andere Karte.`,
      computerFull: ({ size }) =>
        `Während der Installation müssen ${size} auf Ihrem Computer frei sein. Schaffen Sie Platz und versuchen Sie es erneut.`,
      accessDenied: () =>
        "Ihr Computer blockiert den Zugriff auf die Karte. Erlauben Sie MSEasyBoot in den Datenschutzeinstellungen und versuchen Sie es erneut.",
      verifyFailed: () =>
        "Die Karte speichert Dateien nicht richtig. Vielleicht ist sie beschädigt: Versuchen Sie es mit einer anderen.",
      cardFailure: () =>
        "Die Karte speichert Dateien nicht richtig. Vielleicht ist sie beschädigt: Versuchen Sie es mit einer anderen.",
      interrupted: () =>
        "Die Installation wurde kurz vor dem Ende unterbrochen. Auf der Karte können OS fehlen: Versuchen Sie es erneut.",
      computer: () =>
        "Eine Datei konnte auf Ihrem Computer nicht gelesen oder geschrieben werden. Versuchen Sie es erneut.",
    },
    marks: {
      cancelled: "Abgebrochen",
      busy: "Läuft bereits",
      unknownSystem: "Unbekanntes System",
      network: "Keine Verbindung",
      corruptDownload: "Datei beschädigt",
      badArchive: "Nicht unterstützt",
      cardGone: "Karte entfernt",
      cardRejected: "Falsches Format",
      cardLocked: "Karte gesperrt",
      cardFull: "Karte voll",
      computerFull: "Computer voll",
      accessDenied: "Zugriff verweigert",
      verifyFailed: "Schreibfehler",
      cardFailure: "Schreibfehler",
      interrupted: "Unvollständig",
      computer: "Fehler",
    },
    retry: "Erneut versuchen",
    resume: "Fortsetzen",
    otherCard: "Andere Karte",
    home: "Startseite",
  },
  partial: {
    title: (installed, total) => `${String(installed)} von ${String(total)} OS installiert`,
    single: {
      network: (name) =>
        `${name} konnte nicht geladen werden. Sie können es jetzt oder später erneut versuchen.`,
      corruptDownload: (name) =>
        `Die Datei von ${name} kam beschädigt an. Sie wurde nicht auf die Karte kopiert.`,
      badArchive: (name) => `Diese Version von ${name} wird von MSEasyBoot noch nicht unterstützt.`,
    },
    several: (names) => `Nicht installiert: ${new Intl.ListFormat("de").format(names)}.`,
    marks: {
      network: "Nicht geladen",
      corruptDownload: "Datei beschädigt",
      badArchive: "Nicht unterstützt",
    },
    retry: "Erneut versuchen",
    continue: "Weiter",
  },
  cardReady: {
    subtitle: "Ihre Karte ist bereit für die MPC Sample.",
    eject: "Karte auswerfen",
    ejected: "Sie können die Karte entfernen.",
    ejectFailed:
      "Die Karte wird noch verwendet. Schließen Sie geöffnete Dateien und versuchen Sie es erneut.",
    anotherCard: "Andere Karte",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Karte einlegen", "Bei ausgeschalteter MPC Sample"],
        ["MPC einschalten", "Das SampleBoot-Menü erscheint von selbst"],
        CHOOSE,
      ],
      directSteps: [
        ["Karte einlegen", "Bei ausgeschalteter MPC Sample"],
        ["MPC einschalten", "Ihr OS startet von selbst"],
      ],
    },
    "1.4": {
      warning: "Bei 1.4: Developer Mode der MPC Sample einschalten.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
