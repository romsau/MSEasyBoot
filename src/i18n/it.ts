import type { Translations } from "./fr";

const CHOOSE = ["Scegli il tuo OS", "Nel menu, a ogni avvio"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Attiva il Developer Mode, senza la scheda",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Inserisci la scheda", "Con la MPC Sample spenta dal suo pulsante"],
  ["Accendi la MPC e rispondi Yes", "Tardi? A progetto caricato, reinserisci la scheda"],
] as const;

export const italian: Translations = {
  settings: {
    title: "Impostazioni",
    language: "Lingua",
    theme: "Tema",
    themes: { system: "Automatico", light: "Chiaro", dark: "Scuro" },
    github: "Vedi su GitHub",
    close: "Chiudi",
  },
  credits: {
    title: "Crediti",
    message: "MSEasyBoot si limita a installare il loro lavoro. Grazie a tutti loro.",
    back: "Indietro",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Annulla",
  welcome: {
    subtitle: "Semplifica l’installazione degli OS sulla tua MPC Sample",
    start: "Inizia",
  },
  appUpdate: {
    available: (version) => `Versione ${version} disponibile`,
    running: (percent) => `Aggiornamento… ${percent}`,
    ready: (version) => `La versione ${version} è pronta`,
    restart: "Riavvia",
    failed: "Aggiornamento non riuscito",
  },
  unexpectedError:
    "Si è verificato un problema imprevisto. Torna alla schermata iniziale per ricominciare.",
  systems: {
    listLabel: "Scegli gli OS della tua scheda",
    unavailable: (firmware) => `Non disponibile per la versione ${firmware}`,
    chooseSystem: "Scegli almeno un OS",
    installed: "Installato",
    alreadyPresent: "Già presente",
    incomplete: "Incompleto",
    toRemove: "Da rimuovere",
    updateAction: "Aggiorna",
    toUpdate: "Da aggiornare",
    update: (version) => `Aggiorna a ${version}`,
    directStart: (name) => ["Avvio diretto", ` con ${name}`],
    menuStart: ["Scelta dell’OS", " a ogni avvio, con SampleBoot"],
    normalStart: ["Avvio normale", " della MPC, senza OS aggiunti"],
  },
  removal: {
    title: (names) => `Disinstallare ${new Intl.ListFormat("it").format(names)}?`,
    warning: (card, count) =>
      `${count > 1 ? "Questi OS verranno rimossi" : "Questo OS verrà rimosso"} dalla scheda “${card}”. I tuoi progetti e i tuoi sample non verranno toccati.`,
    confirm: "Disinstalla",
    apply: "Applica",
    running: "Disinstallazione…",
    done: "Disinstallazione completata",
    stopped: "Disinstallazione interrotta",
  },
  card: {
    listLabel: "Scegli una scheda microSD",
    detect: "Rileva",
    noCard: "Inserisci una scheda microSD, poi fai clic su «Rileva».",
    chooseCard: "Scegli una scheda",
    space: (free, total) => `${free} liberi su ${total}`,
    wrongFormat: (format) => `${format}, serve exFAT`,
    locked: "Bloccata",
    tooSmall: (size) => `Spazio insufficiente: servono ${size}.`,
    install: "Installa",
  },
  developerMode: {
    introduction:
      "Con la versione 1.4, la MPC Sample avvia un OS dalla scheda solo se questa modalità è attiva.",
    gestures: [
      ["Accendi la MPC Sample", "Senza la scheda microSD"],
      ["Premi SHIFT + Pad 8, poi B2", "Si aprono le impostazioni"],
      ["Attiva Dev Enhancements", "Poi Developer Mode, con OK a ogni avviso"],
      ["Spegnila dal pulsante e rispondi Yes", "Altrimenti l’impostazione non viene salvata"],
    ],
    caution:
      "La MPC Sample conserva una traccia permanente di questa attivazione. Un computer collegato via USB può poi modificarne i file senza password: collegala solo a un computer fidato.",
    understood: "Ho capito",
  },
  version: { label: "Versione MPC Sample", detected: "Rilevata", lastStart: "Ultimo avvio" },
  formatting: {
    open: "Formatta",
    title: "Formattare la scheda?",
    warning: (name, size) =>
      `Tutto il contenuto della scheda “${name}” (${size}) verrà cancellato definitivamente, compresi i tuoi progetti e i tuoi sample.`,
    confirm: "Cancella tutto",
    running: "Formattazione…",
    failed: "Non è stato possibile formattare la scheda. Chiudi i file aperti e riprova.",
  },
  install: {
    title: "Installazione",
    done: "Installazione completata",
    percent: (value) => `${String(value)}%`,
    download: "Download",
    copy: "Copia sulla scheda",
    preparing: "Preparazione…",
    finishing: "Ultimi ritocchi…",
    downloading: (name) => `Download di ${name}…`,
    copying: (name) => `Copia di ${name} sulla scheda…`,
    retry: (count) => `Nuovo tentativo ${String(count)} di 2`,
    skipped: {
      network: (name) => `${name} non scaricato`,
      corruptDownload: (name) => `${name}: file danneggiato`,
      badArchive: (name) => `${name} non supportato`,
    },
    keepCard: (card) => `Non rimuovere la scheda «${card}».`,
  },
  stopped: {
    title: "Installazione interrotta",
    cancelled: "Installazione annullata",
    interrupted: "Installazione da rifare",
    reasons: {
      cancelled: () => "Nessun nuovo OS è stato installato. La scheda è come prima.",
      busy: () => "Un’installazione è già in corso. Attendi che finisca, poi riprova.",
      unknownSystem: () => "L’app non conosce questo sistema.",
      network: () => "Impossibile scaricare. Controlla la connessione a internet, poi riprova.",
      corruptDownload: ({ name }) =>
        `Il file di ${name} è arrivato danneggiato. Nulla è stato copiato sulla scheda: riprova.`,
      badArchive: ({ name }) => `Questa versione di ${name} non è ancora supportata da MSEasyBoot.`,
      cardGone: ({ card }) => `La scheda «${card}» è stata rimossa. Reinseriscila, poi riprova.`,
      cardRejected: () => "Questa scheda non è in formato exFAT. Scegline un’altra.",
      cardLocked: () =>
        "La scheda è protetta da scrittura. Sbloccala con la levetta dell’adattatore, poi riprova.",
      cardFull: ({ card }) =>
        `Non c’è abbastanza spazio sulla scheda «${card}». Libera spazio o scegli un’altra scheda.`,
      computerFull: ({ size }) =>
        `Durante l’installazione servono ${size} liberi sul computer. Libera spazio, poi riprova.`,
      accessDenied: () =>
        "Il computer blocca l’accesso alla scheda. Autorizza MSEasyBoot nelle impostazioni della privacy, poi riprova.",
      verifyFailed: () =>
        "La scheda non salva correttamente i file. Forse è danneggiata: provane un’altra.",
      cardFailure: () =>
        "La scheda non salva correttamente i file. Forse è danneggiata: provane un’altra.",
      interrupted: () =>
        "L’installazione si è interrotta poco prima della fine. Alcuni OS potrebbero mancare sulla scheda: riprova.",
      computer: () => "Non è stato possibile leggere o scrivere un file sul computer. Riprova.",
    },
    marks: {
      cancelled: "Annullata",
      busy: "Già in corso",
      unknownSystem: "Sistema sconosciuto",
      network: "Nessuna connessione",
      corruptDownload: "File danneggiato",
      badArchive: "Non supportato",
      cardGone: "Scheda rimossa",
      cardRejected: "Formato errato",
      cardLocked: "Scheda bloccata",
      cardFull: "Scheda piena",
      computerFull: "Computer pieno",
      accessDenied: "Accesso negato",
      verifyFailed: "Errore di scrittura",
      cardFailure: "Errore di scrittura",
      interrupted: "Incompleta",
      computer: "Errore",
    },
    retry: "Riprova",
    resume: "Riprendi",
    otherCard: "Altra scheda",
    home: "Home",
  },
  partial: {
    title: (installed, total) => `${String(installed)} OS su ${String(total)} installati`,
    single: {
      network: (name) => `Non è stato possibile scaricare ${name}. Puoi riprovare ora o più tardi.`,
      corruptDownload: (name) =>
        `Il file di ${name} è arrivato danneggiato. Non è stato copiato sulla scheda.`,
      badArchive: (name) => `Questa versione di ${name} non è ancora supportata da MSEasyBoot.`,
    },
    several: (names) =>
      `Non è stato possibile installare ${new Intl.ListFormat("it").format(names)}.`,
    marks: {
      network: "Non scaricato",
      corruptDownload: "File danneggiato",
      badArchive: "Non supportato",
    },
    retry: "Riprova",
    continue: "Continua",
  },
  cardReady: {
    subtitle: "La tua scheda è pronta, inseriscila nella MPC Sample.",
    eject: "Espelli la scheda",
    ejected: "Puoi rimuovere la scheda.",
    ejectFailed: "La scheda è ancora in uso. Chiudi i file aperti, poi riprova.",
    anotherCard: "Altra scheda",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Inserisci la scheda", "Con la MPC Sample spenta"],
        ["Accendi la MPC", "Il menu SampleBoot appare da solo"],
        CHOOSE,
      ],
      directSteps: [
        ["Inserisci la scheda", "Con la MPC Sample spenta"],
        ["Accendi la MPC", "Il tuo OS si avvia da solo"],
      ],
    },
    "1.4": {
      warning: "Con la 1.4, attiva il Developer Mode sulla MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
