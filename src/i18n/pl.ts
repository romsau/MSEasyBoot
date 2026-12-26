import type { Translations } from "./fr";

const CHOOSE = ["Wybierz OS", "W menu, przy każdym uruchomieniu"] as const;

const START_WITH_DEVELOPER_MODE = [
  ["Włącz Developer Mode, bez karty", "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode"],
  ["Włóż kartę", "Po wyłączeniu MPC Sample przyciskiem"],
  ["Włącz MPC i odpowiedz Yes", "Za późno? Po wczytaniu projektu włóż kartę ponownie"],
] as const;

export const polish: Translations = {
  settings: {
    title: "Ustawienia",
    language: "Język",
    theme: "Motyw",
    themes: { system: "Auto", light: "Jasny", dark: "Ciemny" },
    github: "Zobacz na GitHubie",
    close: "Zamknij",
  },
  credits: {
    title: "Autorzy",
    message: "MSEasyBoot tylko instaluje to, co stworzyli ci autorzy. Dziękujemy im wszystkim.",
    back: "Wróć",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Anuluj",
  welcome: {
    subtitle: "Łatwa instalacja systemów na Twoim MPC Sample",
    start: "Rozpocznij",
  },
  appUpdate: {
    available: (version) => `Wersja ${version} jest dostępna`,
    running: (percent) => `Aktualizowanie… ${percent}`,
    ready: (version) => `Wersja ${version} jest gotowa`,
    restart: "Uruchom ponownie",
    failed: "Aktualizacja nie powiodła się",
  },
  unexpectedError: "Wystąpił nieoczekiwany problem. Wróć na początek, aby zacząć od nowa.",
  systems: {
    listLabel: "Wybierz OS na swojej karcie",
    unavailable: (firmware) => `Niedostępny dla wersji ${firmware}`,
    chooseSystem: "Wybierz co najmniej jeden OS",
    installed: "Zainstalowany",
    alreadyPresent: "Już na karcie",
    incomplete: "Niekompletny",
    toRemove: "Do usunięcia",
    updateAction: "Aktualizuj",
    toUpdate: "Do aktualizacji",
    update: (version) => `Nowa wersja ${version}`,
    directStart: (name) => ["Bezpośredni start", ` z ${name}`],
    menuStart: ["Wybór OS", " przy każdym uruchomieniu, z SampleBoot"],
    normalStart: ["Zwykły start", " MPC, bez dodanego OS"],
  },
  removal: {
    title: (names) => `Odinstalować ${new Intl.ListFormat("pl").format(names)}?`,
    warning: (card, count) =>
      `${count > 1 ? "Te OS zostaną usunięte" : "Ten OS zostanie usunięty"} z karty „${card}”. Projekty i sample pozostaną nietknięte.`,
    confirm: "Odinstaluj",
    apply: "Zastosuj",
    running: "Odinstalowywanie…",
    done: "Odinstalowywanie zakończone",
    stopped: "Odinstalowywanie zatrzymane",
  },
  card: {
    listLabel: "Wybierz kartę microSD",
    detect: "Wykryj",
    noCard: "Włóż kartę microSD i kliknij „Wykryj”.",
    chooseCard: "Wybierz kartę",
    space: (free, total) => `Wolne: ${free} z ${total}`,
    wrongFormat: (format) => `${format}, wymagany exFAT`,
    locked: "Zablokowana",
    tooSmall: (size) => `Za mało miejsca: potrzeba ${size}.`,
    install: "Zainstaluj",
  },
  developerMode: {
    introduction:
      "W wersji 1.4 MPC Sample uruchamia OS z karty tylko wtedy, gdy ten tryb jest włączony.",
    gestures: [
      ["Włącz MPC Sample", "Bez karty microSD"],
      ["Naciśnij SHIFT + Pad 8, a potem B2", "Otworzą się ustawienia"],
      ["Włącz Dev Enhancements", "Potem Developer Mode, z OK przy każdym ostrzeżeniu"],
      ["Wyłącz przyciskiem i odpowiedz Yes", "Inaczej ustawienie nie zostanie zapisane"],
    ],
    caution:
      "MPC Sample trwale zapisuje ślad tej aktywacji. Komputer podłączony przez USB może wtedy zmieniać pliki urządzenia bez hasła: podłączaj je tylko do zaufanego komputera.",
    understood: "Rozumiem",
  },
  version: { label: "Wersja MPC Sample", detected: "Wykryta", lastStart: "Ostatni start" },
  formatting: {
    open: "Formatuj",
    title: "Sformatować kartę?",
    warning: (name, size) =>
      `Cała zawartość karty „${name}” (${size}) zostanie trwale usunięta, w tym projekty i sample.`,
    confirm: "Usuń wszystko",
    running: "Formatowanie…",
    failed: "Nie udało się sformatować karty. Zamknij otwarte pliki i spróbuj ponownie.",
  },
  install: {
    title: "Instalacja",
    done: "Instalacja zakończona",
    percent: (value) => `${String(value)}%`,
    download: "Pobieranie",
    copy: "Kopiowanie na kartę",
    preparing: "Przygotowanie…",
    finishing: "Kończenie…",
    downloading: (name) => `Pobieranie ${name}…`,
    copying: (name) => `Kopiowanie ${name} na kartę…`,
    retry: (count) => `Ponowna próba ${String(count)} z 2`,
    skipped: {
      network: (name) => `Nie pobrano ${name}`,
      corruptDownload: (name) => `${name}: plik uszkodzony`,
      badArchive: (name) => `${name}: brak obsługi`,
    },
    keepCard: (card) => `Nie wyjmuj karty „${card}”.`,
  },
  stopped: {
    title: "Instalacja zatrzymana",
    cancelled: "Instalacja anulowana",
    interrupted: "Instalacja niepełna",
    reasons: {
      cancelled: () => "Nie zainstalowano żadnego nowego OS. Karta jest taka jak wcześniej.",
      busy: () => "Instalacja już trwa. Poczekaj, aż się zakończy, i spróbuj ponownie.",
      unknownSystem: () => "Aplikacja nie zna tego systemu.",
      network: () => "Nie można pobrać plików. Sprawdź połączenie z internetem i spróbuj ponownie.",
      corruptDownload: ({ name }) =>
        `Plik ${name} dotarł uszkodzony. Nic nie skopiowano na kartę: spróbuj ponownie.`,
      badArchive: ({ name }) => `Ta wersja ${name} nie jest jeszcze obsługiwana przez MSEasyBoot.`,
      cardGone: ({ card }) =>
        `Karta „${card}” została wyjęta. Włóż ją z powrotem i spróbuj ponownie.`,
      cardRejected: () => "Ta karta nie ma formatu exFAT. Wybierz inną.",
      cardLocked: () =>
        "Karta jest chroniona przed zapisem. Odblokuj ją suwakiem na adapterze i spróbuj ponownie.",
      cardFull: ({ card }) =>
        `Na karcie „${card}” brakuje miejsca. Zwolnij miejsce lub wybierz inną kartę.`,
      computerFull: ({ size }) =>
        `Na czas instalacji potrzeba ${size} wolnego miejsca na komputerze. Zwolnij miejsce i spróbuj ponownie.`,
      accessDenied: () =>
        "Komputer blokuje dostęp do karty. Zezwól na dostęp dla MSEasyBoot w ustawieniach prywatności i spróbuj ponownie.",
      verifyFailed: () =>
        "Karta nieprawidłowo zapisuje pliki. Może być uszkodzona: spróbuj z inną.",
      cardFailure: () => "Karta nieprawidłowo zapisuje pliki. Może być uszkodzona: spróbuj z inną.",
      interrupted: () =>
        "Instalacja została przerwana tuż przed końcem. Na karcie może brakować niektórych OS: spróbuj ponownie.",
      computer: () => "Nie udało się odczytać lub zapisać pliku na komputerze. Spróbuj ponownie.",
    },
    marks: {
      cancelled: "Anulowano",
      busy: "Już trwa",
      unknownSystem: "Nieznany system",
      network: "Brak połączenia",
      corruptDownload: "Plik uszkodzony",
      badArchive: "Brak obsługi",
      cardGone: "Karta wyjęta",
      cardRejected: "Zły format",
      cardLocked: "Karta zablokowana",
      cardFull: "Karta pełna",
      computerFull: "Brak miejsca",
      accessDenied: "Odmowa dostępu",
      verifyFailed: "Błąd zapisu",
      cardFailure: "Błąd zapisu",
      interrupted: "Niepełna",
      computer: "Błąd",
    },
    retry: "Spróbuj ponownie",
    resume: "Wznów",
    otherCard: "Inna karta",
    home: "Początek",
  },
  partial: {
    title: (installed, total) => `Gotowe OS: ${String(installed)} z ${String(total)}`,
    single: {
      network: (name) =>
        `Nie udało się pobrać ${name}. Możesz spróbować ponownie teraz lub później.`,
      corruptDownload: (name) => `Plik ${name} dotarł uszkodzony. Nie skopiowano go na kartę.`,
      badArchive: (name) => `Ta wersja ${name} nie jest jeszcze obsługiwana przez MSEasyBoot.`,
    },
    several: (names) => `Nie udało się zainstalować: ${new Intl.ListFormat("pl").format(names)}.`,
    marks: {
      network: "Nie pobrano",
      corruptDownload: "Plik uszkodzony",
      badArchive: "Brak obsługi",
    },
    retry: "Spróbuj ponownie",
    continue: "Dalej",
  },
  cardReady: {
    subtitle: "Karta jest gotowa, włóż ją do MPC Sample.",
    eject: "Wysuń kartę",
    ejected: "Możesz wyjąć kartę.",
    ejectFailed: "Karta jest nadal używana. Zamknij otwarte pliki i spróbuj ponownie.",
    anotherCard: "Inna karta",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Włóż kartę", "Przy wyłączonym MPC Sample"],
        ["Włącz MPC", "Menu SampleBoot pojawi się samo"],
        CHOOSE,
      ],
      directSteps: [
        ["Włóż kartę", "Przy wyłączonym MPC Sample"],
        ["Włącz MPC", "OS uruchamia się sam"],
      ],
    },
    "1.4": {
      warning: "W wersji 1.4 włącz Developer Mode w MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
