import type { Translations } from "./fr";

const CHOOSE = ["Kies je OS", "In het menu, bij elke start"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Zet Developer Mode aan, zonder de kaart",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Plaats de kaart", "MPC Sample uitgezet met de knop"],
  ["Zet de MPC aan en antwoord Yes", "Te laat? Plaats de kaart opnieuw na het laden"],
] as const;

export const dutch: Translations = {
  settings: {
    title: "Instellingen",
    language: "Taal",
    theme: "Thema",
    themes: { system: "Automatisch", light: "Licht", dark: "Donker" },
    github: "Bekijk op GitHub",
    close: "Sluiten",
  },
  credits: {
    title: "Credits",
    message: "MSEasyBoot installeert alleen het werk van deze makers. Bedankt allemaal.",
    back: "Terug",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Annuleren",
  welcome: {
    subtitle: "Installeer eenvoudig OS’en op je MPC Sample",
    start: "Beginnen",
  },
  appUpdate: {
    available: (version) => `Versie ${version} beschikbaar`,
    running: (percent) => `Bijwerken… ${percent}`,
    ready: (version) => `Versie ${version} is klaar`,
    restart: "Opnieuw starten",
    failed: "Bijwerken is mislukt",
  },
  unexpectedError:
    "Er is een onverwacht probleem opgetreden. Ga terug naar het begin om opnieuw te starten.",
  systems: {
    listLabel: "Kies de OS’en op je kaart",
    unavailable: (firmware) => `Niet beschikbaar voor versie ${firmware}`,
    chooseSystem: "Kies minstens één OS",
    installed: "Geïnstalleerd",
    alreadyPresent: "Al aanwezig",
    incomplete: "Onvolledig",
    toRemove: "Wordt verwijderd",
    updateAction: "Bijwerken",
    toUpdate: "Wordt bijgewerkt",
    update: (version) => `Update ${version}`,
    directStart: (name) => ["Directe start", ` met ${name}`],
    menuStart: ["OS-keuze", " bij elke start, met SampleBoot"],
    normalStart: ["Normale start", " van de MPC, zonder extra OS"],
  },
  removal: {
    title: (names) => `${new Intl.ListFormat("nl").format(names)} verwijderen?`,
    warning: (card, count) =>
      `${count > 1 ? "Deze OS’en worden" : "Dit OS wordt"} van de kaart ‘${card}’ verwijderd. Je projecten en samples blijven onaangeroerd.`,
    confirm: "Verwijderen",
    apply: "Toepassen",
    running: "Verwijderen…",
    done: "Verwijdering voltooid",
    stopped: "Verwijderen gestopt",
  },
  card: {
    listLabel: "Kies een microSD-kaart",
    detect: "Zoeken",
    noCard: "Plaats een microSD-kaart en klik op ‘Zoeken’.",
    chooseCard: "Kies een kaart",
    space: (free, total) => `${free} vrij van ${total}`,
    wrongFormat: (format) => `${format}, exFAT vereist`,
    locked: "Vergrendeld",
    tooSmall: (size) => `Te weinig ruimte: ${size} nodig.`,
    install: "Installeren",
  },
  developerMode: {
    introduction:
      "Met versie 1.4 start de MPC Sample alleen een OS vanaf de kaart als deze modus aanstaat.",
    gestures: [
      ["Zet de MPC Sample aan", "Zonder de microSD-kaart"],
      ["Druk op SHIFT + Pad 8 en dan op B2", "De instellingen gaan open"],
      ["Zet Dev Enhancements aan", "Dan Developer Mode, met OK bij elke waarschuwing"],
      ["Zet uit met de knop en antwoord Yes", "Anders wordt de instelling niet bewaard"],
    ],
    caution:
      "De MPC Sample onthoudt deze activering voorgoed. Een computer die via USB is aangesloten, kan dan zonder wachtwoord bestanden wijzigen: sluit hem alleen aan op een computer die je vertrouwt.",
    understood: "Begrepen",
  },
  version: { label: "Versie MPC Sample", detected: "Gevonden", lastStart: "Laatste start" },
  formatting: {
    open: "Formatteren",
    title: "Kaart formatteren?",
    warning: (name, size) =>
      `Alles op de kaart ‘${name}’ (${size}) wordt definitief gewist, ook je projecten en samples.`,
    confirm: "Alles wissen",
    running: "Formatteren…",
    failed:
      "De kaart kon niet worden geformatteerd. Sluit geopende bestanden en probeer het opnieuw.",
  },
  install: {
    title: "Installatie",
    done: "Installatie voltooid",
    percent: (value) => `${String(value)}%`,
    download: "Download",
    copy: "Kopie naar de kaart",
    preparing: "Voorbereiden…",
    finishing: "Afronden…",
    downloading: (name) => `${name} downloaden…`,
    copying: (name) => `${name} naar de kaart kopiëren…`,
    retry: (count) => `Nieuwe poging ${String(count)} van 2`,
    skipped: {
      network: (name) => `${name} niet gedownload`,
      corruptDownload: (name) => `${name}: bestand beschadigd`,
      badArchive: (name) => `${name} niet ondersteund`,
    },
    keepCard: (card) => `Verwijder de kaart ‘${card}’ niet.`,
  },
  stopped: {
    title: "Installatie gestopt",
    cancelled: "Installatie geannuleerd",
    interrupted: "Installatie onvolledig",
    reasons: {
      cancelled: () => "Er is geen nieuw OS geïnstalleerd. De kaart is zoals voorheen.",
      busy: () => "Er loopt al een installatie. Wacht tot die klaar is en probeer het opnieuw.",
      unknownSystem: () => "De app kent dit systeem niet.",
      network: () =>
        "Downloaden lukt niet. Controleer je internetverbinding en probeer het opnieuw.",
      corruptDownload: ({ name }) =>
        `Het bestand van ${name} kwam beschadigd aan. Er is niets naar de kaart gekopieerd: probeer het opnieuw.`,
      badArchive: ({ name }) =>
        `Deze versie van ${name} wordt nog niet ondersteund door MSEasyBoot.`,
      cardGone: ({ card }) =>
        `De kaart ‘${card}’ is verwijderd. Plaats hem terug en probeer het opnieuw.`,
      cardRejected: () => "Deze kaart heeft geen exFAT-formaat. Kies een andere.",
      cardLocked: () =>
        "De kaart is beveiligd tegen schrijven. Ontgrendel hem met het schuifje op de adapter en probeer het opnieuw.",
      cardFull: ({ card }) =>
        `Er is niet genoeg ruimte op de kaart ‘${card}’. Maak ruimte vrij of kies een andere kaart.`,
      computerFull: ({ size }) =>
        `Tijdens de installatie is ${size} vrije ruimte nodig op je computer. Maak ruimte vrij en probeer het opnieuw.`,
      accessDenied: () =>
        "Je computer blokkeert de toegang tot de kaart. Geef MSEasyBoot toegang in de privacy-instellingen en probeer het opnieuw.",
      verifyFailed: () =>
        "De kaart bewaart bestanden niet goed. Misschien is hij beschadigd: probeer een andere.",
      cardFailure: () =>
        "De kaart bewaart bestanden niet goed. Misschien is hij beschadigd: probeer een andere.",
      interrupted: () =>
        "De installatie werd vlak voor het einde onderbroken. Er kunnen OS’en op de kaart ontbreken: probeer het opnieuw.",
      computer: () =>
        "Een bestand op je computer kon niet worden gelezen of geschreven. Probeer het opnieuw.",
    },
    marks: {
      cancelled: "Geannuleerd",
      busy: "Al bezig",
      unknownSystem: "Onbekend systeem",
      network: "Geen verbinding",
      corruptDownload: "Bestand beschadigd",
      badArchive: "Niet ondersteund",
      cardGone: "Kaart verwijderd",
      cardRejected: "Verkeerd formaat",
      cardLocked: "Kaart vergrendeld",
      cardFull: "Kaart vol",
      computerFull: "Computer vol",
      accessDenied: "Toegang geweigerd",
      verifyFailed: "Schrijffout",
      cardFailure: "Schrijffout",
      interrupted: "Onvolledig",
      computer: "Fout",
    },
    retry: "Opnieuw proberen",
    resume: "Hervatten",
    otherCard: "Andere kaart",
    home: "Start",
  },
  partial: {
    title: (installed, total) => `${String(installed)} van ${String(total)} geïnstalleerd`,
    single: {
      network: (name) =>
        `${name} kon niet worden gedownload. Je kunt het nu of later opnieuw proberen.`,
      corruptDownload: (name) =>
        `Het bestand van ${name} kwam beschadigd aan. Het is niet naar de kaart gekopieerd.`,
      badArchive: (name) => `Deze versie van ${name} wordt nog niet ondersteund door MSEasyBoot.`,
    },
    several: (names) => `Niet geïnstalleerd: ${new Intl.ListFormat("nl").format(names)}.`,
    marks: {
      network: "Niet gedownload",
      corruptDownload: "Bestand beschadigd",
      badArchive: "Niet ondersteund",
    },
    retry: "Opnieuw proberen",
    continue: "Doorgaan",
  },
  cardReady: {
    subtitle: "Je kaart is klaar, plaats hem in de MPC Sample.",
    eject: "Kaart uitwerpen",
    ejected: "Je kunt de kaart verwijderen.",
    ejectFailed: "De kaart is nog in gebruik. Sluit geopende bestanden en probeer het opnieuw.",
    anotherCard: "Andere kaart",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Plaats de kaart", "Met de MPC Sample uit"],
        ["Zet de MPC aan", "Het SampleBoot-menu verschijnt vanzelf"],
        CHOOSE,
      ],
      directSteps: [
        ["Plaats de kaart", "Met de MPC Sample uit"],
        ["Zet de MPC aan", "Je OS start vanzelf"],
      ],
    },
    "1.4": {
      warning: "Bij 1.4: zet de Developer Mode van de MPC Sample aan.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
