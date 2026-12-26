import type { Translations } from "./fr";

const CHOOSE = ["OS 선택", "시작할 때마다 메뉴에서 선택"] as const;

const START_WITH_DEVELOPER_MODE = [
  ["카드 없이 Developer Mode 켜기", "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode"],
  ["카드 넣기", "버튼으로 MPC Sample을 끈 상태에서"],
  ["MPC를 켜고 Yes 선택", "놓쳤다면 프로젝트가 열린 후 카드를 뺐다가 다시 넣으세요"],
] as const;

export const korean: Translations = {
  settings: {
    title: "설정",
    language: "언어",
    theme: "테마",
    themes: { system: "자동", light: "밝게", dark: "어둡게" },
    github: "GitHub에서 보기",
    close: "닫기",
  },
  credits: {
    title: "크레딧",
    message: "MSEasyBoot는 이 제작자들의 작업물을 설치할 뿐입니다. 모든 제작자에게 감사드립니다.",
    back: "뒤로",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "취소",
  welcome: {
    subtitle: "MPC Sample에 OS를 더 쉽게 설치하세요",
    start: "시작하기",
  },
  appUpdate: {
    available: (version) => `${version} 버전 사용 가능`,
    running: (percent) => `업데이트 중… ${percent}`,
    ready: (version) => `${version} 버전 준비 완료`,
    restart: "다시 시작",
    failed: "업데이트하지 못했습니다",
  },
  unexpectedError: "예기치 않은 문제가 발생했습니다. 홈으로 돌아가 다시 시작하세요.",
  systems: {
    listLabel: "카드의 OS 선택",
    unavailable: (firmware) => `버전 ${firmware}에서는 사용할 수 없음`,
    chooseSystem: "OS를 하나 이상 선택하세요",
    installed: "설치됨",
    alreadyPresent: "이미 있음",
    incomplete: "불완전",
    toRemove: "제거 예정",
    updateAction: "업데이트",
    toUpdate: "업데이트 예정",
    update: (version) => `업데이트 ${version}`,
    directStart: (name) => ["바로 시작", `: ${name}`],
    menuStart: ["OS 선택", ": 시작할 때마다 SampleBoot에서"],
    normalStart: ["일반 시작", ": 추가 OS 없이 MPC 시작"],
  },
  removal: {
    title: (names) => `${new Intl.ListFormat("ko").format(names)}을(를) 제거할까요?`,
    warning: (card, count) =>
      `${count > 1 ? "이 OS들이" : "이 OS가"} 카드 ‘${card}’에서 삭제됩니다. 프로젝트와 샘플은 그대로 유지됩니다.`,
    confirm: "제거",
    apply: "적용",
    running: "제거 중…",
    done: "제거 완료",
    stopped: "제거가 중단됨",
  },
  card: {
    listLabel: "microSD 카드 선택",
    detect: "감지",
    noCard: "microSD 카드를 넣고 ‘감지’를 클릭하세요.",
    chooseCard: "카드를 선택하세요",
    space: (free, total) => `${total} 중 ${free} 사용 가능`,
    wrongFormat: (format) => `${format}, exFAT 필요`,
    locked: "잠김",
    tooSmall: (size) => `공간이 부족합니다. ${size}가 필요합니다.`,
    install: "설치",
  },
  developerMode: {
    introduction: "버전 1.4에서는 이 모드가 켜져 있어야만 MPC Sample이 카드의 OS를 시작합니다.",
    gestures: [
      ["MPC Sample 켜기", "microSD 카드를 넣지 않은 상태에서"],
      ["SHIFT + Pad 8을 누른 다음 B2 누르기", "설정이 열립니다"],
      ["Dev Enhancements 켜기", "그다음 Developer Mode, 경고마다 OK 선택"],
      ["버튼으로 끄고 Yes 선택", "그러지 않으면 설정이 저장되지 않습니다"],
    ],
    caution:
      "MPC Sample에는 이 모드를 켠 기록이 영구적으로 남습니다. 이후 USB로 연결된 컴퓨터가 비밀번호 없이 파일을 변경할 수 있으니 신뢰할 수 있는 컴퓨터에만 연결하세요.",
    understood: "확인했습니다",
  },
  version: { label: "MPC Sample 버전", detected: "감지됨", lastStart: "마지막 시작" },
  formatting: {
    open: "포맷",
    title: "카드를 포맷할까요?",
    warning: (name, size) =>
      `카드 ‘${name}’(${size})의 모든 내용이 프로젝트와 샘플을 포함하여 영구적으로 삭제됩니다.`,
    confirm: "모두 지우기",
    running: "포맷 중…",
    failed: "카드를 포맷하지 못했습니다. 열려 있는 파일을 닫고 다시 시도하세요.",
  },
  install: {
    title: "설치",
    done: "설치 완료",
    percent: (value) => `${String(value)}%`,
    download: "다운로드",
    copy: "카드로 복사",
    preparing: "준비 중…",
    finishing: "마무리 중…",
    downloading: (name) => `${name} 다운로드 중…`,
    copying: (name) => `${name} 카드로 복사 중…`,
    retry: (count) => `재시도 ${String(count)}/2`,
    skipped: {
      network: (name) => `${name} 다운로드 안 됨`,
      corruptDownload: (name) => `${name}: 파일 손상`,
      badArchive: (name) => `${name} 지원 안 됨`,
    },
    keepCard: (card) => `‘${card}’ 카드를 빼지 마세요.`,
  },
  stopped: {
    title: "설치 중단됨",
    cancelled: "설치 취소됨",
    interrupted: "설치 미완료",
    reasons: {
      cancelled: () => "새 OS가 설치되지 않았습니다. 카드는 이전과 같습니다.",
      busy: () => "이미 설치가 진행 중입니다. 끝난 후 다시 시도하세요.",
      unknownSystem: () => "앱이 이 시스템을 알지 못합니다.",
      network: () => "다운로드할 수 없습니다. 인터넷 연결을 확인한 후 다시 시도하세요.",
      corruptDownload: ({ name }) =>
        `${name} 파일이 손상되었습니다. 카드에는 아무것도 복사되지 않았습니다. 다시 시도하세요.`,
      badArchive: ({ name }) => `이 버전의 ${name}은(는) 아직 MSEasyBoot에서 지원되지 않습니다.`,
      cardGone: ({ card }) => `‘${card}’ 카드가 제거되었습니다. 다시 넣고 시도하세요.`,
      cardRejected: () => "이 카드는 exFAT 형식이 아닙니다. 다른 카드를 선택하세요.",
      cardLocked: () =>
        "카드가 쓰기 금지 상태입니다. 어댑터의 작은 스위치로 잠금을 풀고 다시 시도하세요.",
      cardFull: ({ card }) =>
        `‘${card}’ 카드의 공간이 부족합니다. 공간을 확보하거나 다른 카드를 선택하세요.`,
      computerFull: ({ size }) =>
        `설치하는 동안 컴퓨터에 ${size}의 여유 공간이 필요합니다. 공간을 확보한 후 다시 시도하세요.`,
      accessDenied: () =>
        "컴퓨터가 카드 접근을 차단하고 있습니다. 개인정보 보호 설정에서 MSEasyBoot를 허용한 후 다시 시도하세요.",
      verifyFailed: () =>
        "카드에 파일이 제대로 저장되지 않습니다. 손상되었을 수 있으니 다른 카드를 사용해 보세요.",
      cardFailure: () =>
        "카드에 파일이 제대로 저장되지 않습니다. 손상되었을 수 있으니 다른 카드를 사용해 보세요.",
      interrupted: () =>
        "완료 직전에 설치가 끊겼습니다. 카드에 일부 OS가 없을 수 있습니다. 다시 시도하세요.",
      computer: () => "컴퓨터에서 파일을 읽거나 쓸 수 없습니다. 다시 시도하세요.",
    },
    marks: {
      cancelled: "취소됨",
      busy: "진행 중",
      unknownSystem: "알 수 없는 시스템",
      network: "연결 없음",
      corruptDownload: "파일 손상",
      badArchive: "지원 안 됨",
      cardGone: "카드 제거됨",
      cardRejected: "잘못된 형식",
      cardLocked: "카드 잠김",
      cardFull: "카드 공간 부족",
      computerFull: "컴퓨터 공간 부족",
      accessDenied: "접근 거부됨",
      verifyFailed: "쓰기 오류",
      cardFailure: "쓰기 오류",
      interrupted: "미완료",
      computer: "오류",
    },
    retry: "다시 시도",
    resume: "이어서 하기",
    otherCard: "다른 카드",
    home: "홈",
  },
  partial: {
    title: (installed, total) => `OS ${String(total)}개 중 ${String(installed)}개 설치됨`,
    single: {
      network: (name) =>
        `${name}을(를) 다운로드할 수 없습니다. 지금 또는 나중에 다시 시도할 수 있습니다.`,
      corruptDownload: (name) => `${name} 파일이 손상되었습니다. 카드에 복사되지 않았습니다.`,
      badArchive: (name) => `이 버전의 ${name}은(는) 아직 MSEasyBoot에서 지원되지 않습니다.`,
    },
    several: (names) => `설치하지 못한 OS: ${new Intl.ListFormat("ko").format(names)}.`,
    marks: {
      network: "다운로드 안 됨",
      corruptDownload: "파일 손상",
      badArchive: "지원 안 됨",
    },
    retry: "다시 시도",
    continue: "계속",
  },
  cardReady: {
    subtitle: "카드가 준비되었습니다. MPC Sample에 넣으세요.",
    eject: "카드 꺼내기",
    ejected: "카드를 빼도 됩니다.",
    ejectFailed: "카드가 아직 사용 중입니다. 열린 파일을 닫고 다시 시도하세요.",
    anotherCard: "다른 카드",
  },
  firmware: {
    "1.3": {
      steps: [
        ["카드 넣기", "MPC Sample이 꺼진 상태에서"],
        ["MPC 켜기", "SampleBoot 메뉴가 자동으로 나타납니다"],
        CHOOSE,
      ],
      directSteps: [
        ["카드 넣기", "MPC Sample이 꺼진 상태에서"],
        ["MPC 켜기", "OS가 자동으로 시작됩니다"],
      ],
    },
    "1.4": {
      warning: "1.4에서는 MPC Sample의 Developer Mode를 켜세요.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
