import type { Translations } from "./fr";

const CHOOSE = ["Escolha seu OS", "No menu, a cada inicialização"] as const;

const START_WITH_DEVELOPER_MODE = [
  ["Ative o Developer Mode, sem o cartão", "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode"],
  ["Insira o cartão", "Com a MPC Sample desligada pelo botão"],
  ["Ligue a MPC e responda Yes", "Perdeu? Com o projeto carregado, recoloque o cartão"],
] as const;

export const portuguese: Translations = {
  settings: {
    title: "Ajustes",
    language: "Idioma",
    theme: "Tema",
    themes: { system: "Automático", light: "Claro", dark: "Escuro" },
    github: "Ver no GitHub",
    close: "Fechar",
  },
  credits: {
    title: "Créditos",
    message: "O MSEasyBoot apenas instala o trabalho destes autores. Obrigado a todos eles.",
    back: "Voltar",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "Cancelar",
  welcome: {
    subtitle: "Simplifique a instalação de OS na sua MPC Sample",
    start: "Começar",
  },
  appUpdate: {
    available: (version) => `Versão ${version} disponível`,
    running: (percent) => `Atualizando… ${percent}`,
    ready: (version) => `A versão ${version} está pronta`,
    restart: "Reiniciar",
    failed: "A atualização falhou",
  },
  unexpectedError: "Ocorreu um problema inesperado. Volte ao início para recomeçar.",
  systems: {
    listLabel: "Escolher os OS do seu cartão",
    unavailable: (firmware) => `Não disponível para a versão ${firmware}`,
    chooseSystem: "Escolha pelo menos um OS",
    installed: "Instalado",
    alreadyPresent: "Já presente",
    incomplete: "Incompleto",
    toRemove: "Será removido",
    updateAction: "Atualizar",
    toUpdate: "Será atualizado",
    update: (version) => `Atualizar: ${version}`,
    directStart: (name) => ["Início direto", ` com ${name}`],
    menuStart: ["Escolha do OS", " a cada início, com SampleBoot"],
    normalStart: ["Início normal", " da MPC, sem OS adicionado"],
  },
  removal: {
    title: (names) => `Desinstalar ${new Intl.ListFormat("pt-BR").format(names)}?`,
    warning: (card, count) =>
      `${count > 1 ? "Estes OS serão removidos" : "Este OS será removido"} do cartão “${card}”. Seus projetos e samples não serão alterados.`,
    confirm: "Desinstalar",
    apply: "Aplicar",
    running: "Desinstalando…",
    done: "Desinstalação concluída",
    stopped: "Desinstalação interrompida",
  },
  card: {
    listLabel: "Escolher um cartão microSD",
    detect: "Detectar",
    noCard: "Insira um cartão microSD e clique em “Detectar”.",
    chooseCard: "Escolha um cartão",
    space: (free, total) => `${free} livres de ${total}`,
    wrongFormat: (format) => `${format}, exFAT necessário`,
    locked: "Bloqueado",
    tooSmall: (size) => `Espaço insuficiente: são necessários ${size}.`,
    install: "Instalar",
  },
  developerMode: {
    introduction:
      "Na versão 1.4, a MPC Sample só inicia um OS pelo cartão se este modo estiver ativado.",
    gestures: [
      ["Ligue a MPC Sample", "Sem o cartão microSD"],
      ["Pressione SHIFT + Pad 8 e depois B2", "Os ajustes se abrem"],
      ["Ative Dev Enhancements", "Depois Developer Mode, com OK em cada aviso"],
      ["Desligue pelo botão e responda Yes", "Caso contrário, o ajuste não é salvo"],
    ],
    caution:
      "A MPC Sample guarda um registro permanente dessa ativação. Um computador conectado por USB poderá alterar os arquivos dela sem senha: conecte-a apenas a um computador de confiança.",
    understood: "Entendi",
  },
  version: { label: "Versão MPC Sample", detected: "Detectada", lastStart: "Última vez" },
  formatting: {
    open: "Formatar",
    title: "Formatar o cartão?",
    warning: (name, size) =>
      `Tudo o que está no cartão “${name}” (${size}) será apagado definitivamente, incluindo seus projetos e samples.`,
    confirm: "Apagar tudo",
    running: "Formatando…",
    failed: "Não foi possível formatar o cartão. Feche os arquivos abertos e tente novamente.",
  },
  install: {
    title: "Instalação",
    done: "Instalação concluída",
    percent: (value) => `${String(value)}%`,
    download: "Download",
    copy: "Cópia para o cartão",
    preparing: "Preparando…",
    finishing: "Finalizando…",
    downloading: (name) => `Baixando ${name}…`,
    copying: (name) => `Copiando ${name} para o cartão…`,
    retry: (count) => `Nova tentativa ${String(count)} de 2`,
    skipped: {
      network: (name) => `${name} não baixado`,
      corruptDownload: (name) => `${name}: arquivo danificado`,
      badArchive: (name) => `${name} não compatível`,
    },
    keepCard: (card) => `Não remova o cartão “${card}”.`,
  },
  stopped: {
    title: "Instalação interrompida",
    cancelled: "Instalação cancelada",
    interrupted: "Instalação incompleta",
    reasons: {
      cancelled: () => "Nenhum OS novo foi instalado. O cartão está como antes.",
      busy: () => "Já há uma instalação em andamento. Espere terminar e tente novamente.",
      unknownSystem: () => "O aplicativo não conhece este sistema.",
      network: () =>
        "Não é possível baixar. Verifique sua conexão com a internet e tente novamente.",
      corruptDownload: ({ name }) =>
        `O arquivo do ${name} chegou danificado. Nada foi copiado para o cartão: tente novamente.`,
      badArchive: ({ name }) => `Esta versão do ${name} ainda não é compatível com o MSEasyBoot.`,
      cardGone: ({ card }) =>
        `O cartão “${card}” foi removido. Coloque-o de volta e tente novamente.`,
      cardRejected: () => "Este cartão não está no formato exFAT. Escolha outro.",
      cardLocked: () =>
        "O cartão está protegido contra gravação. Desbloqueie-o na pequena trava do adaptador e tente novamente.",
      cardFull: ({ card }) =>
        `Não há espaço suficiente no cartão “${card}”. Libere espaço ou escolha outro cartão.`,
      computerFull: ({ size }) =>
        `São necessários ${size} livres no computador durante a instalação. Libere espaço e tente novamente.`,
      accessDenied: () =>
        "Seu computador está bloqueando o acesso ao cartão. Autorize o MSEasyBoot nos ajustes de privacidade e tente novamente.",
      verifyFailed: () =>
        "O cartão não salva os arquivos corretamente. Ele pode estar danificado: tente outro.",
      cardFailure: () =>
        "O cartão não salva os arquivos corretamente. Ele pode estar danificado: tente outro.",
      interrupted: () =>
        "A instalação foi cortada pouco antes do fim. Alguns OS podem faltar no cartão: tente novamente.",
      computer: () => "Não foi possível ler ou gravar um arquivo no computador. Tente novamente.",
    },
    marks: {
      cancelled: "Cancelada",
      busy: "Já em andamento",
      unknownSystem: "Sistema desconhecido",
      network: "Sem conexão",
      corruptDownload: "Arquivo danificado",
      badArchive: "Não compatível",
      cardGone: "Cartão removido",
      cardRejected: "Formato incorreto",
      cardLocked: "Cartão bloqueado",
      cardFull: "Cartão cheio",
      computerFull: "Computador cheio",
      accessDenied: "Acesso negado",
      verifyFailed: "Erro de gravação",
      cardFailure: "Erro de gravação",
      interrupted: "Incompleta",
      computer: "Erro",
    },
    retry: "Tentar de novo",
    resume: "Retomar",
    otherCard: "Outro cartão",
    home: "Início",
  },
  partial: {
    title: (installed, total) => `${String(installed)} de ${String(total)} OS instalados`,
    single: {
      network: (name) =>
        `Não foi possível baixar ${name}. Você pode tentar novamente agora ou mais tarde.`,
      corruptDownload: (name) =>
        `O arquivo do ${name} chegou danificado. Ele não foi copiado para o cartão.`,
      badArchive: (name) => `Esta versão do ${name} ainda não é compatível com o MSEasyBoot.`,
    },
    several: (names) => `Não foi possível instalar ${new Intl.ListFormat("pt-BR").format(names)}.`,
    marks: {
      network: "Não baixado",
      corruptDownload: "Arquivo danificado",
      badArchive: "Não compatível",
    },
    retry: "Tentar de novo",
    continue: "Continuar",
  },
  cardReady: {
    subtitle: "Seu cartão está pronto, insira-o na MPC Sample.",
    eject: "Ejetar o cartão",
    ejected: "Você pode remover o cartão.",
    ejectFailed: "O cartão ainda está em uso. Feche os arquivos abertos e tente novamente.",
    anotherCard: "Outro cartão",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Insira o cartão", "Com a MPC Sample desligada"],
        ["Ligue a MPC", "O menu SampleBoot aparece sozinho"],
        CHOOSE,
      ],
      directSteps: [
        ["Insira o cartão", "Com a MPC Sample desligada"],
        ["Ligue a MPC", "Seu OS inicia sozinho"],
      ],
    },
    "1.4": {
      warning: "Na 1.4, ative o Developer Mode na MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
