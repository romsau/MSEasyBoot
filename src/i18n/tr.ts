import type { Translations } from "./fr";

const CHOOSE = ["OS seçin", "Menüde, her açılışta"] as const;

const START_WITH_DEVELOPER_MODE = [
  [
    "Kart takılı değilken Developer Mode’u açın",
    "SHIFT + Pad 8, B2, Dev Enhancements, Developer Mode",
  ],
  ["Kartı takın", "MPC Sample düğmesinden kapatılmışken"],
  [
    "MPC’yi açın ve Yes yanıtını verin",
    "Kaçırdınız mı? Proje yüklenince kartı çıkarıp yeniden takın",
  ],
] as const;

export const turkish: Translations = {
  settings: {
    title: "Ayarlar",
    language: "Dil",
    theme: "Tema",
    themes: { system: "Otomatik", light: "Açık", dark: "Koyu" },
    github: "GitHub’da gör",
    close: "Kapat",
  },
  credits: {
    title: "Emeği geçenler",
    message: "MSEasyBoot yalnızca bu geliştiricilerin emeğini kurar. Hepsine teşekkürler.",
    back: "Geri",
  },
  units: { giga: "GB", mega: "MB" },
  cancel: "İptal",
  welcome: {
    subtitle: "MPC Sample’ınıza OS kurmayı kolaylaştırın",
    start: "Başla",
  },
  appUpdate: {
    available: (version) => `${version} sürümü yayınlandı`,
    running: (percent) => `Güncelleniyor… ${percent}`,
    ready: (version) => `${version} sürümü kuruluma hazır`,
    restart: "Yeniden başlat",
    failed: "Güncelleme başarısız oldu",
  },
  unexpectedError: "Beklenmeyen bir sorun oluştu. Yeniden başlamak için ana sayfaya dönün.",
  systems: {
    listLabel: "Kartınızdaki OS’leri seçin",
    unavailable: (firmware) => `Sürüm ${firmware} için kullanılamaz`,
    chooseSystem: "En az bir OS seçin",
    installed: "Kurulu",
    alreadyPresent: "Zaten var",
    incomplete: "Eksik",
    toRemove: "Kaldırılacak",
    updateAction: "Güncelle",
    toUpdate: "Güncellenecek",
    update: (version) => `Güncelle: ${version}`,
    directStart: (name) => ["Doğrudan açılış", `: ${name}`],
    menuStart: ["OS seçimi", ": her açılışta, SampleBoot ile"],
    normalStart: ["Normal açılış", ": MPC, eklenmiş OS olmadan"],
  },
  removal: {
    title: (names) => `${new Intl.ListFormat("tr").format(names)} kaldırılsın mı?`,
    warning: (card, count) =>
      `${count > 1 ? "Bu OS’ler" : "Bu OS"} “${card}” kartından silinecek. Projelerinize ve sample’larınıza dokunulmayacak.`,
    confirm: "Kaldır",
    apply: "Uygula",
    running: "Kaldırılıyor…",
    done: "Kaldırma tamamlandı",
    stopped: "Kaldırma durduruldu",
  },
  card: {
    listLabel: "Bir microSD kart seçin",
    detect: "Algıla",
    noCard: "Bir microSD kart takın, ardından “Algıla”ya tıklayın.",
    chooseCard: "Bir kart seçin",
    space: (free, total) => `${total} içinde ${free} boş`,
    wrongFormat: (format) => `${format}, exFAT gerekli`,
    locked: "Kilitli",
    tooSmall: (size) => `Yer yetersiz: ${size} gerekli.`,
    install: "Kur",
  },
  developerMode: {
    introduction: "1.4 sürümünde MPC Sample, karttaki bir OS’yi yalnızca bu mod açıksa başlatır.",
    gestures: [
      ["MPC Sample’ı açın", "microSD kart takılı değilken"],
      ["SHIFT + Pad 8’e, ardından B2’ye basın", "Ayarlar açılır"],
      ["Dev Enhancements’ı açın", "Ardından Developer Mode; her uyarıda OK’ye basın"],
      ["Düğmeden kapatıp Yes yanıtını verin", "Yoksa ayar kaydedilmez"],
    ],
    caution:
      "MPC Sample bu işlemin kaydını kalıcı olarak tutar. USB ile bağlanan bir bilgisayar, dosyalarını parola olmadan değiştirebilir: yalnızca güvendiğiniz bir bilgisayara bağlayın.",
    understood: "Anladım",
  },
  version: { label: "MPC Sample sürümü", detected: "Algılandı", lastStart: "Son açılış" },
  formatting: {
    open: "Biçimlendir",
    title: "Kart biçimlendirilsin mi?",
    warning: (name, size) =>
      `“${name}” (${size}) kartındaki her şey, projeleriniz ve sample’larınız dahil, kalıcı olarak silinecek.`,
    confirm: "Her şeyi sil",
    running: "Biçimlendiriliyor…",
    failed: "Kart biçimlendirilemedi. Açık dosyaları kapatıp yeniden deneyin.",
  },
  install: {
    title: "Kurulum",
    done: "Kurulum tamamlandı",
    percent: (value) => `%${String(value)}`,
    download: "İndirme",
    copy: "Karta kopyalama",
    preparing: "Hazırlanıyor…",
    finishing: "Tamamlanıyor…",
    downloading: (name) => `${name} indiriliyor…`,
    copying: (name) => `${name} karta kopyalanıyor…`,
    retry: (count) => `Yeniden deneme ${String(count)}/2`,
    skipped: {
      network: (name) => `${name} indirilemedi`,
      corruptDownload: (name) => `${name}: dosya bozuk`,
      badArchive: (name) => `${name} desteklenmiyor`,
    },
    keepCard: (card) => `“${card}” kartını çıkarmayın.`,
  },
  stopped: {
    title: "Kurulum durdu",
    cancelled: "Kurulum iptal edildi",
    interrupted: "Kurulum eksik",
    reasons: {
      cancelled: () => "Yeni bir OS kurulmadı. Kart eskisi gibi.",
      busy: () => "Zaten bir kurulum sürüyor. Bitmesini bekleyip yeniden deneyin.",
      unknownSystem: () => "Uygulama bu sistemi tanımıyor.",
      network: () => "İndirme yapılamıyor. İnternet bağlantınızı kontrol edip yeniden deneyin.",
      corruptDownload: ({ name }) =>
        `${name} dosyası bozuk geldi. Karta hiçbir şey kopyalanmadı: yeniden deneyin.`,
      badArchive: ({ name }) =>
        `${name} sisteminin bu sürümü MSEasyBoot tarafından henüz desteklenmiyor.`,
      cardGone: ({ card }) => `“${card}” kartı çıkarıldı. Geri takıp yeniden deneyin.`,
      cardRejected: () => "Bu kart exFAT biçiminde değil. Başka bir kart seçin.",
      cardLocked: () =>
        "Kart yazmaya karşı korumalı. Adaptördeki küçük anahtarla kilidi açıp yeniden deneyin.",
      cardFull: ({ card }) =>
        `“${card}” kartında yeterli yer yok. Yer açın veya başka bir kart seçin.`,
      computerFull: ({ size }) =>
        `Kurulum sırasında bilgisayarınızda ${size} boş yer gerekir. Yer açıp yeniden deneyin.`,
      accessDenied: () =>
        "Bilgisayarınız karta erişimi engelliyor. Gizlilik ayarlarında MSEasyBoot’a izin verip yeniden deneyin.",
      verifyFailed: () =>
        "Kart dosyaları düzgün kaydetmiyor. Bozuk olabilir: başka bir kart deneyin.",
      cardFailure: () =>
        "Kart dosyaları düzgün kaydetmiyor. Bozuk olabilir: başka bir kart deneyin.",
      interrupted: () =>
        "Kurulum bitmeden hemen önce kesildi. Kartta bazı OS’ler eksik olabilir: yeniden deneyin.",
      computer: () => "Bilgisayarınızdaki bir dosya okunamadı veya yazılamadı. Yeniden deneyin.",
    },
    marks: {
      cancelled: "İptal edildi",
      busy: "Zaten sürüyor",
      unknownSystem: "Bilinmeyen sistem",
      network: "Bağlantı yok",
      corruptDownload: "Dosya bozuk",
      badArchive: "Desteklenmiyor",
      cardGone: "Kart çıkarıldı",
      cardRejected: "Yanlış biçim",
      cardLocked: "Kart kilitli",
      cardFull: "Kart dolu",
      computerFull: "Bilgisayar dolu",
      accessDenied: "Erişim engellendi",
      verifyFailed: "Yazma hatası",
      cardFailure: "Yazma hatası",
      interrupted: "Eksik",
      computer: "Hata",
    },
    retry: "Yeniden dene",
    resume: "Sürdür",
    otherCard: "Başka kart",
    home: "Ana sayfa",
  },
  partial: {
    title: (installed, total) => `${String(installed)}/${String(total)} OS kuruldu`,
    single: {
      network: (name) => `${name} indirilemedi. Şimdi veya daha sonra yeniden deneyebilirsiniz.`,
      corruptDownload: (name) => `${name} dosyası bozuk geldi. Karta kopyalanmadı.`,
      badArchive: (name) =>
        `${name} sisteminin bu sürümü MSEasyBoot tarafından henüz desteklenmiyor.`,
    },
    several: (names) => `Kurulamadı: ${new Intl.ListFormat("tr").format(names)}.`,
    marks: {
      network: "İndirilemedi",
      corruptDownload: "Dosya bozuk",
      badArchive: "Desteklenmiyor",
    },
    retry: "Yeniden dene",
    continue: "Devam",
  },
  cardReady: {
    subtitle: "Kartınız hazır, MPC Sample’a takın.",
    eject: "Kartı çıkar",
    ejected: "Kartı çıkarabilirsiniz.",
    ejectFailed: "Kart hâlâ kullanılıyor. Açık dosyaları kapatıp yeniden deneyin.",
    anotherCard: "Başka kart",
  },
  firmware: {
    "1.3": {
      steps: [
        ["Kartı takın", "MPC Sample kapalıyken"],
        ["MPC’yi açın", "SampleBoot menüsü kendiliğinden açılır"],
        CHOOSE,
      ],
      directSteps: [
        ["Kartı takın", "MPC Sample kapalıyken"],
        ["MPC’yi açın", "OS kendiliğinden açılır"],
      ],
    },
    "1.4": {
      warning: "1.4’te MPC Sample’da Developer Mode’u açın.",
      steps: [...START_WITH_DEVELOPER_MODE, CHOOSE],
      directSteps: START_WITH_DEVELOPER_MODE,
    },
  },
};
