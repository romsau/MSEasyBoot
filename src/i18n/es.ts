import type { Translations } from "./fr";

const CHOOSE = ["Elija su OS", "En el menú, en cada inicio"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Active el Developer Mode, sin la tarjeta",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Inserte la tarjeta", "Con la MPC Sample apagada con su botón"],
  ["Encienda la MPC y responda Yes", "¿Tarde? Con el proyecto cargado, saque y vuelva a meterla"],
] as const;

export const spanish: Translations = {
  settings: {
    title: "Ajustes",
    language: "Idioma",
    theme: "Tema",
    themes: { system: "Automático", light: "Claro", dark: "Oscuro" },
    github: "Ver en GitHub",
    close: "Cerrar",
  },
  credits: {
    title: "Créditos",
    message: "MSEasyBoot solo instala el trabajo de estos autores. Gracias a todos ellos.",
    back: "Volver",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Cancelar",
  welcome: {
    subtitle: "Simplifique la instalación de OS en su MPC Sample",
    start: "Empezar",
  },
  appUpdate: {
    available: (version) => `Versión ${version} disponible`,
    running: (percent) => `Actualizando… ${percent}`,
    ready: (version) => `La versión ${version} está lista`,
    restart: "Reiniciar",
    failed: "La actualización ha fallado",
  },
  unexpectedError:
    "Se ha producido un problema inesperado. Vuelva al inicio para empezar de nuevo.",
  systems: {
    listLabel: "Elegir los OS de su tarjeta",
    unavailable: (firmware) => `No disponible para la versión ${firmware}`,
    chooseSystem: "Elija al menos un OS",
    installed: "Instalado",
    alreadyPresent: "Ya presente",
    incomplete: "Incompleto",
    toRemove: "Se desinstalará",
    updateAction: "Actualizar",
    toUpdate: "Se actualizará",
    update: (version) => `Actualizar a ${version}`,
    directStart: (name) => ["Inicio directo", ` con ${name}`],
    menuStart: ["Elección del OS", " en cada inicio, con SampleBoot"],
    normalStart: ["Inicio normal", " de la MPC, sin OS añadido"],
  },
  removal: {
    title: (names) => `¿Desinstalar ${new Intl.ListFormat("es").format(names)}?`,
    warning: (card, count) =>
      `${count > 1 ? "Estos OS se eliminarán" : "Este OS se eliminará"} de la tarjeta «${card}». Sus proyectos y samples no se tocarán.`,
    confirm: "Desinstalar",
    apply: "Aplicar",
    running: "Desinstalando…",
    done: "Desinstalación terminada",
    stopped: "Desinstalación detenida",
  },
  card: {
    listLabel: "Elegir una tarjeta microSD",
    detect: "Detectar",
    noCard: "Inserte una tarjeta microSD y haga clic en «Detectar».",
    chooseCard: "Elija una tarjeta",
    space: (free, total) => `${free} libres de ${total}`,
    wrongFormat: (format) => `${format}, no exFAT`,
    locked: "Bloqueada",
    tooSmall: (size) => `Falta espacio: se necesitan ${size}.`,
    install: "Instalar",
  },
  developerMode: {
    introduction:
      "Con la versión 1.4, la MPC Sample solo inicia un OS desde la tarjeta si este modo está activado.",
    gestures: [
      ["Encienda la MPC Sample", "Sin la tarjeta microSD"],
      ["Pulse SHIFT + Pad 8 y luego B2", "Se abren los ajustes"],
      ["Active Dev Enhancements", "Luego Developer Mode, con OK en cada aviso"],
      ["Apáguela con el botón y responda Yes", "Si no, el ajuste no se guarda"],
    ],
    caution:
      "La MPC Sample guarda un registro permanente de esta activación. Un ordenador conectado por USB podrá modificar sus archivos sin contraseña: conéctela solo a uno de confianza.",
    understood: "Entendido",
  },
  version: { label: "Versión MPC Sample", detected: "Detectada", lastStart: "Último inicio" },
  formatting: {
    open: "Formatear",
    title: "¿Formatear la tarjeta?",
    warning: (name, size) =>
      `Todo el contenido de la tarjeta «${name}» (${size}) se borrará definitivamente, incluidos sus proyectos y samples.`,
    confirm: "Borrar todo",
    running: "Formateando…",
    failed:
      "No se ha podido formatear la tarjeta. Cierre los archivos abiertos y vuelva a intentarlo.",
  },
  install: {
    title: "Instalación",
    done: "Instalación terminada",
    percent: (value) => `${String(value)} %`,
    download: "Descarga",
    copy: "Copia en la tarjeta",
    preparing: "Preparando…",
    finishing: "Últimos ajustes…",
    downloading: (name) => `Descargando ${name}…`,
    copying: (name) => `Copiando ${name} en la tarjeta…`,
    retry: (count) => `Nuevo intento ${String(count)} de 2`,
    skipped: {
      network: (name) => `${name} no descargado`,
      corruptDownload: (name) => `${name}: archivo dañado`,
      badArchive: (name) => `${name} no compatible`,
    },
    keepCard: (card) => `No retire la tarjeta «${card}».`,
  },
  stopped: {
    title: "Instalación detenida",
    cancelled: "Instalación cancelada",
    interrupted: "Instalación incompleta",
    reasons: {
      cancelled: () => "No se ha instalado ningún OS nuevo. La tarjeta está como antes.",
      busy: () => "Ya hay una instalación en curso. Espere a que termine y vuelva a intentarlo.",
      unknownSystem: () => "La aplicación no conoce este sistema.",
      network: () =>
        "No se puede descargar. Compruebe su conexión a internet y vuelva a intentarlo.",
      corruptDownload: ({ name }) =>
        `El archivo de ${name} ha llegado dañado. No se ha copiado nada en la tarjeta: vuelva a intentarlo.`,
      badArchive: ({ name }) => `Esta versión de ${name} todavía no es compatible con MSEasyBoot.`,
      cardGone: ({ card }) =>
        `Se ha retirado la tarjeta «${card}». Vuelva a insertarla e inténtelo de nuevo.`,
      cardRejected: () => "Esta tarjeta no tiene formato exFAT. Elija otra.",
      cardLocked: () =>
        "La tarjeta está protegida contra escritura. Desbloquéela con la pestaña del adaptador y vuelva a intentarlo.",
      cardFull: ({ card }) =>
        `No hay suficiente espacio en la tarjeta «${card}». Libere espacio o elija otra tarjeta.`,
      computerFull: ({ size }) =>
        `Se necesitan ${size} libres en su ordenador durante la instalación. Libere espacio y vuelva a intentarlo.`,
      accessDenied: () =>
        "Su ordenador bloquea el acceso a la tarjeta. Autorice MSEasyBoot en los ajustes de privacidad y vuelva a intentarlo.",
      verifyFailed: () =>
        "La tarjeta no guarda bien los archivos. Puede que esté dañada: pruebe con otra.",
      cardFailure: () =>
        "La tarjeta no guarda bien los archivos. Puede que esté dañada: pruebe con otra.",
      interrupted: () =>
        "La instalación se ha cortado justo antes del final. Puede que falten OS en la tarjeta: vuelva a intentarlo.",
      computer: () =>
        "No se ha podido leer o escribir un archivo en su ordenador. Vuelva a intentarlo.",
    },
    marks: {
      cancelled: "Cancelada",
      busy: "Ya en curso",
      unknownSystem: "Sistema desconocido",
      network: "Sin conexión",
      corruptDownload: "Archivo dañado",
      badArchive: "No compatible",
      cardGone: "Tarjeta retirada",
      cardRejected: "Formato incorrecto",
      cardLocked: "Tarjeta bloqueada",
      cardFull: "Tarjeta llena",
      computerFull: "Ordenador lleno",
      accessDenied: "Acceso denegado",
      verifyFailed: "Error de escritura",
      cardFailure: "Error de escritura",
      interrupted: "Incompleta",
      computer: "Error",
    },
    retry: "Reintentar",
    resume: "Reanudar",
    otherCard: "Otra tarjeta",
    home: "Inicio",
  },
  partial: {
    title: (installed, total) => `${String(installed)} de ${String(total)} OS instalados`,
    single: {
      network: (name) =>
        `No se ha podido descargar ${name}. Puede volver a intentarlo ahora o más tarde.`,
      corruptDownload: (name) =>
        `El archivo de ${name} ha llegado dañado. No se ha copiado en la tarjeta.`,
      badArchive: (name) => `Esta versión de ${name} todavía no es compatible con MSEasyBoot.`,
    },
    several: (names) => `No se han podido instalar ${new Intl.ListFormat("es").format(names)}.`,
    marks: {
      network: "No descargado",
      corruptDownload: "Archivo dañado",
      badArchive: "No compatible",
    },
    retry: "Reintentar",
    continue: "Continuar",
  },
  cardReady: {
    subtitle: "Su tarjeta está lista, insértela en la MPC Sample.",
    eject: "Expulsar la tarjeta",
    ejected: "Ya puede retirar la tarjeta.",
    ejectFailed: "La tarjeta sigue en uso. Cierre los archivos abiertos y vuelva a intentarlo.",
    anotherCard: "Otra tarjeta",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Inserte la tarjeta", "Con la MPC Sample apagada"],
        ["Encienda la MPC", "El menú SampleBoot aparece solo"],
        CHOOSE,
      ],
      directSteps: [
        ["Inserte la tarjeta", "Con la MPC Sample apagada"],
        ["Encienda la MPC", "Su OS arranca solo"],
      ],
    },
    "1.4": {
      warning: "En 1.4, active el Developer Mode en la MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
