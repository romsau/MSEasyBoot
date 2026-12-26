import type { Translations } from "./fr";

const CHOOSE = ["OSを選ぶ", "起動するたびにメニューで選べます"] as const;

const START_WITH_DEVELOPER_MODE = [
  ["カードなしでDeveloper Modeをオンにする", "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode"],
  ["カードを挿入する", "MPC Sampleの電源をボタンで切った状態で"],
  ["MPCの電源を入れてYesと答える", "間に合わなければ、プロジェクトの読み込み後に挿し直します"],
] as const;

export const japanese: Translations = {
  settings: {
    title: "設定",
    language: "言語",
    theme: "テーマ",
    themes: { system: "自動", light: "ライト", dark: "ダーク" },
    github: "GitHubで見る",
    close: "閉じる",
  },
  credits: {
    title: "クレジット",
    message:
      "MSEasyBootは、作者の皆さんの作品をインストールするだけのアプリです。皆さんに感謝します。",
    back: "戻る",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "キャンセル",
  welcome: {
    subtitle: "MPC SampleへのOSのインストールをもっと簡単に",
    start: "はじめる",
  },
  appUpdate: {
    available: (version) => `バージョン${version}があります`,
    running: (percent) => `更新中… ${percent}`,
    ready: (version) => `バージョン${version}の準備ができました`,
    restart: "再起動",
    failed: "更新できませんでした",
  },
  unexpectedError: "予期しない問題が発生しました。ホームに戻ってやり直してください。",
  systems: {
    listLabel: "カードに入れるOSを選択",
    unavailable: (firmware) => `バージョン${firmware}では使えません`,
    chooseSystem: "OSを1つ以上選んでください",
    installed: "インストール済み",
    alreadyPresent: "カードにあり",
    incomplete: "不完全",
    toRemove: "削除予定",
    updateAction: "更新する",
    toUpdate: "更新予定",
    update: (version) => `更新 ${version}`,
    directStart: (name) => ["直接起動", `：${name}`],
    menuStart: ["OSを選択", "：起動するたびにSampleBootで"],
    normalStart: ["通常起動", "：追加のOSなしでMPCが起動"],
  },
  removal: {
    title: (names) => `${new Intl.ListFormat("ja").format(names)}を削除しますか？`,
    warning: (card, count) =>
      `${count > 1 ? "これらのOS" : "このOS"}をカード「${card}」から削除します。プロジェクトとサンプルはそのまま残ります。`,
    confirm: "アンインストール",
    apply: "適用",
    running: "アンインストール中…",
    done: "アンインストール完了",
    stopped: "アンインストールを中止しました",
  },
  card: {
    listLabel: "microSDカードを選択",
    detect: "検出",
    noCard: "microSDカードを挿入し、「検出」をクリックします。",
    chooseCard: "カードを選んでください",
    space: (free, total) => `空き ${free} / ${total}`,
    wrongFormat: (format) => `${format}：exFATが必要`,
    locked: "ロック中",
    tooSmall: (size) => `空き容量が足りません。${size}必要です。`,
    install: "インストール",
  },
  developerMode: {
    introduction:
      "バージョン1.4のMPC Sampleは、このモードがオンのときだけカードからOSを起動します。",
    gestures: [
      ["MPC Sampleの電源を入れる", "microSDカードは入れないでください"],
      ["SHIFT + Pad 8、次にB2を押す", "設定が開きます"],
      ["Dev Enhancementsをオンにする", "次にDeveloper Mode。警告が出るたびにOKを押します"],
      ["ボタンで電源を切り、Yesと答える", "そうしないと設定が保存されません"],
    ],
    caution:
      "オンにした記録はMPC Sampleに永久に残ります。また、USBで接続したパソコンからパスワードなしでファイルを変更できるようになります。信頼できるパソコンにだけ接続してください。",
    understood: "わかりました",
  },
  version: { label: "MPC Sampleのバージョン", detected: "検出済み", lastStart: "前回の起動時" },
  formatting: {
    open: "フォーマット",
    title: "カードをフォーマットしますか？",
    warning: (name, size) =>
      `カード「${name}」（${size}）の内容は、プロジェクトやサンプルも含め完全に消去されます。`,
    confirm: "すべて消去",
    running: "フォーマット中…",
    failed:
      "カードをフォーマットできませんでした。開いているファイルを閉じて、もう一度お試しください。",
  },
  install: {
    title: "インストール",
    done: "インストール完了",
    percent: (value) => `${String(value)}%`,
    download: "ダウンロード",
    copy: "カードへのコピー",
    preparing: "準備中…",
    finishing: "仕上げ中…",
    downloading: (name) => `${name}をダウンロード中…`,
    copying: (name) => `${name}をカードにコピー中…`,
    retry: (count) => `再試行 ${String(count)}/2`,
    skipped: {
      network: (name) => `${name}は未取得`,
      corruptDownload: (name) => `${name}：ファイル破損`,
      badArchive: (name) => `${name}は未対応`,
    },
    keepCard: (card) => `カード「${card}」を抜かないでください。`,
  },
  stopped: {
    title: "インストール停止",
    cancelled: "インストール中止",
    interrupted: "インストール未完了",
    reasons: {
      cancelled: () => "新しいOSはインストールされていません。カードは元のままです。",
      busy: () => "すでにインストール中です。終わってからもう一度お試しください。",
      unknownSystem: () => "このOSはアプリに登録されていません。",
      network: () =>
        "ダウンロードできません。インターネット接続を確認して、もう一度お試しください。",
      corruptDownload: ({ name }) =>
        `${name}のファイルが壊れていました。カードには何もコピーされていません。もう一度お試しください。`,
      badArchive: ({ name }) => `このバージョンの${name}は、MSEasyBootではまだ使えません。`,
      cardGone: ({ card }) =>
        `カード「${card}」が抜かれました。挿し直して、もう一度お試しください。`,
      cardRejected: () => "このカードはexFAT形式ではありません。別のカードを選んでください。",
      cardLocked: () =>
        "カードが書き込み禁止になっています。アダプターの小さなスイッチで解除して、もう一度お試しください。",
      cardFull: ({ card }) =>
        `カード「${card}」の空き容量が足りません。空きを増やすか、別のカードを選んでください。`,
      computerFull: ({ size }) =>
        `インストール中はパソコンに${size}の空きが必要です。空きを増やして、もう一度お試しください。`,
      accessDenied: () =>
        "パソコンがカードへのアクセスを止めています。プライバシー設定でMSEasyBootを許可して、もう一度お試しください。",
      verifyFailed: () =>
        "カードにファイルを正しく保存できません。壊れている可能性があります。別のカードをお試しください。",
      cardFailure: () =>
        "カードにファイルを正しく保存できません。壊れている可能性があります。別のカードをお試しください。",
      interrupted: () =>
        "完了の直前にインストールが途切れました。カードに一部のOSがない可能性があります。もう一度お試しください。",
      computer: () => "パソコン上のファイルを読み書きできませんでした。もう一度お試しください。",
    },
    marks: {
      cancelled: "中止",
      busy: "実行中",
      unknownSystem: "不明なOS",
      network: "接続なし",
      corruptDownload: "ファイル破損",
      badArchive: "未対応",
      cardGone: "カードなし",
      cardRejected: "形式が違います",
      cardLocked: "カードがロック中",
      cardFull: "カードの空き不足",
      computerFull: "パソコンの空き不足",
      accessDenied: "アクセス拒否",
      verifyFailed: "書き込みエラー",
      cardFailure: "書き込みエラー",
      interrupted: "未完了",
      computer: "エラー",
    },
    retry: "再試行",
    resume: "再開",
    otherCard: "別のカード",
    home: "ホーム",
  },
  partial: {
    title: (installed, total) => `${String(total)}個中${String(installed)}個のOSを追加`,
    single: {
      network: (name) =>
        `${name}をダウンロードできませんでした。今すぐ、または後でもう一度お試しください。`,
      corruptDownload: (name) =>
        `${name}のファイルが壊れていました。カードにはコピーされていません。`,
      badArchive: (name) => `このバージョンの${name}は、MSEasyBootではまだ使えません。`,
    },
    several: (names) =>
      `${new Intl.ListFormat("ja").format(names)}をインストールできませんでした。`,
    marks: {
      network: "未取得",
      corruptDownload: "ファイル破損",
      badArchive: "未対応",
    },
    retry: "再試行",
    continue: "次へ",
  },
  cardReady: {
    subtitle: "準備完了。MPC Sampleに挿入してください。",
    eject: "カードを取り出す",
    ejected: "カードを抜いても大丈夫です。",
    ejectFailed: "カードはまだ使用中です。開いているファイルを閉じて、もう一度お試しください。",
    anotherCard: "別のカード",
  },
  firmware: {
    "1.3": {
      steps: [
        ["カードを挿入する", "MPC Sampleの電源を切った状態で"],
        ["MPCの電源を入れる", "SampleBootのメニューが自動で表示されます"],
        CHOOSE,
      ],
      directSteps: [
        ["カードを挿入する", "MPC Sampleの電源を切った状態で"],
        ["MPCの電源を入れる", "OSが自動的に起動します"],
      ],
    },
    "1.4": {
      warning: "1.4ではMPC SampleのDeveloper Modeをオンにします。",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
