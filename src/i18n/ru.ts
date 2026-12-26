import type { Translations } from "./fr";

const CHOOSE = ["Выберите ОС", "В меню, при каждом запуске"] as const;

const START_WITH_DEVELOPER_MODE = [
  ["Включите Developer Mode, без карты", "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode"],
  ["Вставьте карту", "MPC Sample выключена кнопкой"],
  ["Включите MPC и ответьте Yes", "Не успели? После загрузки вставьте карту заново"],
] as const;

export const russian: Translations = {
  settings: {
    title: "Настройки",
    language: "Язык",
    theme: "Тема",
    themes: { system: "Авто", light: "Светлая", dark: "Тёмная" },
    github: "Открыть на GitHub",
    close: "Закрыть",
  },
  credits: {
    title: "Авторы",
    message: "MSEasyBoot лишь устанавливает то, что создали эти авторы. Спасибо им всем.",
    back: "Назад",
  },
  units: { giga: "ГБ", mega: "МБ" },
  cancel: "Отмена",
  welcome: {
    subtitle: "Простая установка ОС на вашу MPC Sample",
    start: "Начать",
  },
  appUpdate: {
    available: (version) => `Доступна версия ${version}`,
    running: (percent) => `Обновление… ${percent}`,
    ready: (version) => `Версия ${version} готова`,
    restart: "Перезапустить",
    failed: "Не удалось обновить",
  },
  unexpectedError: "Произошла непредвиденная ошибка. Вернитесь на главную, чтобы начать заново.",
  systems: {
    listLabel: "Выберите ОС для вашей карты",
    unavailable: (firmware) => `Недоступно для версии ${firmware}`,
    chooseSystem: "Выберите хотя бы одну ОС",
    installed: "Установлена",
    alreadyPresent: "Уже на карте",
    incomplete: "Неполная",
    toRemove: "Будет удалена",
    updateAction: "Обновить",
    toUpdate: "Обновится",
    update: (version) => `Обновить: ${version}`,
    directStart: (name) => ["Прямой запуск", ` ${name}`],
    menuStart: ["Выбор ОС", " при каждом запуске, через SampleBoot"],
    normalStart: ["Обычный запуск", " MPC, без добавленных ОС"],
  },
  removal: {
    title: (names) => `Удалить ${new Intl.ListFormat("ru").format(names)}?`,
    warning: (card, count) =>
      `${count > 1 ? "Эти ОС будут удалены" : "Эта ОС будет удалена"} с карты «${card}». Ваши проекты и сэмплы не будут затронуты.`,
    confirm: "Удалить",
    apply: "Применить",
    running: "Удаление…",
    done: "Удаление завершено",
    stopped: "Удаление остановлено",
  },
  card: {
    listLabel: "Выберите карту microSD",
    detect: "Найти",
    noCard: "Вставьте карту microSD и нажмите «Найти».",
    chooseCard: "Выберите карту",
    space: (free, total) => `Свободно ${free} из ${total}`,
    wrongFormat: (format) => `${format}, не exFAT`,
    locked: "Заблокирована",
    tooSmall: (size) => `Мало места: нужно ${size}.`,
    install: "Установить",
  },
  developerMode: {
    introduction: "В версии 1.4 MPC Sample запускает ОС с карты, только если этот режим включён.",
    gestures: [
      ["Включите MPC Sample", "Без карты microSD"],
      ["Нажмите SHIFT + Pad 8, затем B2", "Откроются настройки"],
      ["Включите Dev Enhancements", "Затем Developer Mode, всегда нажимая OK"],
      ["Выключите кнопкой и ответьте Yes", "Иначе настройка не сохранится"],
    ],
    caution:
      "MPC Sample навсегда сохраняет отметку об этом включении. После этого компьютер, подключённый по USB, может менять её файлы без пароля: подключайте её только к надёжному компьютеру.",
    understood: "Понятно",
  },
  version: { label: "Версия MPC Sample", detected: "Обнаружена", lastStart: "Последний запуск" },
  formatting: {
    open: "Форматировать",
    title: "Форматировать карту?",
    warning: (name, size) =>
      `Всё содержимое карты «${name}» (${size}) будет безвозвратно удалено, включая ваши проекты и сэмплы.`,
    confirm: "Стереть всё",
    running: "Форматирование…",
    failed: "Не удалось отформатировать карту. Закройте открытые файлы и попробуйте снова.",
  },
  install: {
    title: "Установка",
    done: "Установка завершена",
    percent: (value) => `${String(value)} %`,
    download: "Загрузка",
    copy: "Копирование на карту",
    preparing: "Подготовка…",
    finishing: "Завершение…",
    downloading: (name) => `Загрузка ${name}…`,
    copying: (name) => `Копирование ${name} на карту…`,
    retry: (count) => `Повтор ${String(count)} из 2`,
    skipped: {
      network: (name) => `${name}: не загружено`,
      corruptDownload: (name) => `${name}: файл повреждён`,
      badArchive: (name) => `${name}: не поддерживается`,
    },
    keepCard: (card) => `Не вынимайте карту «${card}».`,
  },
  stopped: {
    title: "Установка прервана",
    cancelled: "Установка отменена",
    interrupted: "Не завершено",
    reasons: {
      cancelled: () => "Новые ОС не установлены. Карта осталась прежней.",
      busy: () => "Установка уже идёт. Дождитесь её окончания и попробуйте снова.",
      unknownSystem: () => "Приложение не знает эту систему.",
      network: () => "Загрузка невозможна. Проверьте подключение к интернету и попробуйте снова.",
      corruptDownload: ({ name }) =>
        `Файл ${name} пришёл повреждённым. На карту ничего не скопировано: попробуйте снова.`,
      badArchive: ({ name }) => `Эта версия ${name} пока не поддерживается в MSEasyBoot.`,
      cardGone: ({ card }) => `Карта «${card}» извлечена. Вставьте её обратно и попробуйте снова.`,
      cardRejected: () => "Эта карта не в формате exFAT. Выберите другую.",
      cardLocked: () =>
        "Карта защищена от записи. Снимите защиту переключателем на адаптере и попробуйте снова.",
      cardFull: ({ card }) =>
        `На карте «${card}» недостаточно места. Освободите место или выберите другую карту.`,
      computerFull: ({ size }) =>
        `На время установки на компьютере нужно ${size} свободного места. Освободите место и попробуйте снова.`,
      accessDenied: () =>
        "Компьютер блокирует доступ к карте. Разрешите доступ для MSEasyBoot в настройках конфиденциальности и попробуйте снова.",
      verifyFailed: () =>
        "Карта неправильно сохраняет файлы. Возможно, она повреждена: попробуйте другую.",
      cardFailure: () =>
        "Карта неправильно сохраняет файлы. Возможно, она повреждена: попробуйте другую.",
      interrupted: () =>
        "Установка прервалась перед самым концом. На карте может не хватать некоторых ОС: попробуйте снова.",
      computer: () => "Не удалось прочитать или записать файл на компьютере. Попробуйте снова.",
    },
    marks: {
      cancelled: "Отменено",
      busy: "Уже идёт",
      unknownSystem: "Неизвестная система",
      network: "Нет подключения",
      corruptDownload: "Файл повреждён",
      badArchive: "Не поддерживается",
      cardGone: "Карта извлечена",
      cardRejected: "Неверный формат",
      cardLocked: "Карта заблокирована",
      cardFull: "Карта заполнена",
      computerFull: "Мало места на диске",
      accessDenied: "Доступ запрещён",
      verifyFailed: "Ошибка записи",
      cardFailure: "Ошибка записи",
      interrupted: "Не завершено",
      computer: "Ошибка",
    },
    retry: "Повторить",
    resume: "Продолжить",
    otherCard: "Другая карта",
    home: "Главная",
  },
  partial: {
    title: (installed, total) => `Готово ОС: ${String(installed)} из ${String(total)}`,
    single: {
      network: (name) => `Не удалось загрузить ${name}. Можно повторить сейчас или позже.`,
      corruptDownload: (name) => `Файл ${name} пришёл повреждённым. Он не скопирован на карту.`,
      badArchive: (name) => `Эта версия ${name} пока не поддерживается в MSEasyBoot.`,
    },
    several: (names) => `Не удалось установить: ${new Intl.ListFormat("ru").format(names)}.`,
    marks: {
      network: "Не загружено",
      corruptDownload: "Файл повреждён",
      badArchive: "Не поддерживается",
    },
    retry: "Повторить",
    continue: "Далее",
  },
  cardReady: {
    subtitle: "Карта готова, вставьте её в MPC Sample.",
    eject: "Извлечь карту",
    ejected: "Карту можно вынуть.",
    ejectFailed: "Карта ещё используется. Закройте открытые файлы и попробуйте снова.",
    anotherCard: "Другая карта",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Вставьте карту", "При выключенной MPC Sample"],
        ["Включите MPC", "Меню SampleBoot появится само"],
        CHOOSE,
      ],
      directSteps: [
        ["Вставьте карту", "При выключенной MPC Sample"],
        ["Включите MPC", "ОС запускается сама"],
      ],
    },
    "1.4": {
      warning: "Для 1.4 включите Developer Mode на MPC Sample.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
