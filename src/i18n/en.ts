import type { Translations } from "./fr";

const CHOOSE = ["Choose your OS", "In the menu, every time it starts"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Turn on Developer Mode, without the card",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Insert the card", "With the MPC Sample turned off by its power button"],
  ["Turn on the MPC and answer Yes", "Missed it? Once loaded, remove and reinsert the card"],
] as const;

export const english: Translations = {
  settings: {
    title: "Settings",
    language: "Language",
    theme: "Theme",
    themes: { system: "Automatic", light: "Light", dark: "Dark" },
    github: "View on GitHub",
    close: "Close",
  },
  credits: {
    title: "Credits",
    message: "MSEasyBoot only installs their work. Thanks to them.",
    back: "Back",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Cancel",
  welcome: {
    subtitle: "Simplify installing OSes on your MPC Sample",
    start: "Get started",
  },
  appUpdate: {
    available: (version) => `Version ${version} available`,
    running: (percent) => `Updating… ${percent}`,
    ready: (version) => `Version ${version} is ready`,
    restart: "Restart",
    failed: "The update failed",
  },
  unexpectedError: "Something unexpected went wrong. Go back home to start again.",
  systems: {
    listLabel: "Choose the OSes on your card",
    unavailable: (firmware) => `Not available for version ${firmware}`,
    chooseSystem: "Choose at least one OS",
    installed: "Installed",
    alreadyPresent: "Already there",
    incomplete: "Incomplete",
    toRemove: "Will be removed",
    updateAction: "Update",
    toUpdate: "Will be updated",
    update: (version) => `Update ${version}`,
    directStart: (name) => ["Starts directly", ` with ${name}`],
    menuStart: ["Choose the OS", " at every start, with SampleBoot"],
    normalStart: ["Normal start", " of the MPC, with no added OS"],
  },
  removal: {
    title: (names) => `Uninstall ${new Intl.ListFormat("en").format(names)}?`,
    warning: (card, count) =>
      `${count > 1 ? "These OSes" : "This OS"} will be removed from the card “${card}”. Your projects and samples will not be touched.`,
    confirm: "Uninstall",
    apply: "Apply",
    running: "Uninstalling…",
    done: "Uninstallation complete",
    stopped: "Uninstall stopped",
  },
  card: {
    listLabel: "Choose a microSD card",
    detect: "Detect",
    noCard: "Insert a microSD card, then click “Detect”.",
    chooseCard: "Choose a card",
    space: (free, total) => `${free} free of ${total}`,
    wrongFormat: (format) => `${format}, exFAT required`,
    locked: "Locked",
    tooSmall: (size) => `Not enough space: ${size} needed.`,
    install: "Install",
  },
  developerMode: {
    introduction:
      "On version 1.4, the MPC Sample only starts an OS from the card if this mode is turned on.",
    gestures: [
      ["Turn on the MPC Sample", "Without the microSD card"],
      ["Press SHIFT + Pad 8, then B2", "The settings open"],
      ["Turn on Dev Enhancements", "Then Developer Mode, with OK at each warning"],
      ["Turn off with the button and answer Yes", "Otherwise, the setting is not saved"],
    ],
    caution:
      "The MPC Sample keeps a permanent record of this. A computer connected by USB can then change its files without a password: only connect it to a computer you trust.",
    understood: "I understand",
  },
  version: { label: "MPC Sample version", detected: "Detected", lastStart: "Last start" },
  formatting: {
    open: "Format",
    title: "Format the card?",
    warning: (name, size) =>
      `Everything on the card “${name}” (${size}) will be permanently erased, including your projects and samples.`,
    confirm: "Erase everything",
    running: "Formatting…",
    failed: "The card could not be formatted. Close any open files, then try again.",
  },
  install: {
    title: "Installation",
    done: "Installation complete",
    percent: (value) => `${String(value)}%`,
    download: "Download",
    copy: "Copy to the card",
    preparing: "Getting ready…",
    finishing: "Putting everything in place…",
    downloading: (name) => `Downloading ${name}…`,
    copying: (name) => `Copying ${name} to the card…`,
    retry: (count) => `Retry ${String(count)} of 2`,
    skipped: {
      network: (name) => `${name} not downloaded`,
      corruptDownload: (name) => `${name}: damaged file`,
      badArchive: (name) => `${name} not supported`,
    },
    keepCard: (card) => `Do not remove the card “${card}”.`,
  },
  stopped: {
    title: "Installation stopped",
    cancelled: "Installation cancelled",
    interrupted: "Installation incomplete",
    reasons: {
      cancelled: () => "No new OS was installed. The card is as it was before.",
      busy: () => "An installation is already running. Wait for it to end, then try again.",
      unknownSystem: () => "The app does not know this system.",
      network: () =>
        "The download is not possible. Check your internet connection, then try again.",
      corruptDownload: ({ name }) =>
        `The ${name} file arrived damaged. Nothing was copied to the card: try again.`,
      badArchive: ({ name }) => `This version of ${name} is not supported by MSEasyBoot yet.`,
      cardGone: ({ card }) => `The card “${card}” was removed. Put it back, then try again.`,
      cardRejected: () => "This card is not in exFAT format. Choose another one.",
      cardLocked: () =>
        "The card is write-protected. Unlock it with the small switch on the adapter, then try again.",
      cardFull: ({ card }) =>
        `There is not enough space on the card “${card}”. Free up some space or choose another card.`,
      computerFull: ({ size }) =>
        `You need ${size} free on your computer during the installation. Free up some space, then try again.`,
      accessDenied: () =>
        "Your computer is blocking access to the card. Allow MSEasyBoot in your privacy settings, then try again.",
      verifyFailed: () =>
        "The card does not save files correctly. It may be damaged: try another one.",
      cardFailure: () =>
        "The card does not save files correctly. It may be damaged: try another one.",
      interrupted: () =>
        "The installation was cut off just before the end. Some OSes may be missing from the card: try again.",
      computer: () => "A file could not be read or written on your computer. Try again.",
    },
    marks: {
      cancelled: "Cancelled",
      busy: "Already running",
      unknownSystem: "Unknown system",
      network: "No connection",
      corruptDownload: "Damaged file",
      badArchive: "Not supported",
      cardGone: "Card removed",
      cardRejected: "Wrong format",
      cardLocked: "Card locked",
      cardFull: "Card full",
      computerFull: "Computer full",
      accessDenied: "Access denied",
      verifyFailed: "Write error",
      cardFailure: "Write error",
      interrupted: "Incomplete",
      computer: "Error",
    },
    retry: "Try again",
    resume: "Resume",
    otherCard: "Other card",
    home: "Home",
  },
  partial: {
    title: (installed, total) => `${String(installed)} of ${String(total)} OSes installed`,
    single: {
      network: (name) => `${name} could not be downloaded. You can try again now or later.`,
      corruptDownload: (name) => `The ${name} file arrived damaged. It was not copied to the card.`,
      badArchive: (name) => `This version of ${name} is not supported by MSEasyBoot yet.`,
    },
    several: (names) => `${new Intl.ListFormat("en").format(names)} could not be installed.`,
    marks: {
      network: "Not downloaded",
      corruptDownload: "Damaged file",
      badArchive: "Not supported",
    },
    retry: "Try again",
    continue: "Continue",
  },
  cardReady: {
    subtitle: "Your card is ready, insert it into the MPC Sample.",
    eject: "Eject the card",
    ejected: "You can remove the card.",
    ejectFailed: "The card is still in use. Close any open files, then try again.",
    anotherCard: "Other card",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Insert the card", "With the MPC Sample off"],
        ["Turn on the MPC", "The SampleBoot menu appears by itself"],
        CHOOSE,
      ],
      directSteps: [
        ["Insert the card", "With the MPC Sample off"],
        ["Turn on the MPC", "Your OS starts by itself"],
      ],
    },
    "1.4": {
      warning: "On 1.4, turn on Developer Mode on the MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
