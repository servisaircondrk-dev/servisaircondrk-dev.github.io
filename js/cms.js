/**
 * Modul teras CMS Owner, Poster Promosi, Info Pengguna & Jam/Tarikh Malaysia
 * Pure ES module (selamat untuk browser & Node.js unit test).
 */

export const CMS_STORAGE_KEY = 'rk_aircond_cms_override_v1';

const MY_DAYS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const MY_MONTHS = [
  'Januari',
  'Februari',
  'Mac',
  'April',
  'Mei',
  'Jun',
  'Julai',
  'Ogos',
  'September',
  'Oktober',
  'November',
  'Disember',
];

export const DEFAULT_CONTENT = {
  version: 1,
  updatedAt: '2026-12-29',
  ownerPin: '2560',
  remoteJsonUrl: '',
  clock: {
    enabled: true,
    showSeconds: true,
    label: 'Kota Bharu, Kelantan',
  },
  operating: {
    mode: 'auto', // 'auto' | 'force_open' | 'force_closed'
    openHour: 9,
    closeHour: 19,
    closedDays: [5],
    hoursDisplay: '9.00 pagi – 7.00 petang (Sabtu – Khamis · Jumaat Cuti)',
    customNote: '',
  },
  hero: {
    line1: 'AIRCOND & AUTOMOTIF',
    line2: 'KOTA BHARU',
    line3: 'BERSAMA KAMI.',
    subline: 'Aircond Kereta · Aircond Rumah · Repair Automotif · Aksesori Kereta · 011-25600322',
  },
  infoSection: {
    enabled: true,
    badge: 'INFO PENGGUNA',
    headingBold: 'INFO',
    headingLight: 'PENGGUNA',
    announcementTitle: 'Tempahan Slot Servis Harian Dibuka!',
    announcementBody:
      'Juruteknik kami sedia ke lokasi sekitar Kota Bharu & Kelantan dalam tempoh 2–24 jam. Hubungi WhatsApp 011-25600322 untuk pengesahan slot segera.',
    updatedLabel: 'Dikemas kini: 29 Dis 2026',
    cards: [
      {
        tag: 'Waktu Operasi',
        title: '9.00 Pagi – 7.00 Petang',
        text: 'Beroperasi Sabtu hingga Khamis (Jumaat cuti). Sedia menerima tempahan WhatsApp setiap hari.',
      },
      {
        tag: 'Lokasi Bengkel',
        title: '1110 Kg Banggol, Kota Bharu',
        text: 'Berdaftar rasmi SSM 202503188103 (003751373-X). Boleh walk-in untuk aircond kereta, repair automotif & aksesori kereta.',
      },
      {
        tag: 'Jaminan Kerja',
        title: 'Harga Telus & Waranti',
        text: 'Pemeriksaan dan anggaran harga diberi terlebih dahulu sebelum kerja dimulakan. Tiada caj tersembunyi.',
      },
    ],
  },
  promos: [
    {
      id: 'promo-kereta',
      active: true,
      badge: 'PROMOSI KERETA',
      title: 'Servis Aircond Kereta & Top-Up R134a',
      subtitle:
        'Pemeriksaan tekanan, semakan kebocoran, flushing & minyak kompressor supaya kabin kembali sejuk.',
      priceTag: 'Bermula RM50',
      validUntil: 'Sah sepanjang bulan ini',
      imageUrl: './assets/promo-kereta.svg',
      whatsappText:
        'Salam RK Aircond Service, saya nak tebus PROMOSI Servis Aircond Kereta (R134a) bermula RM50.',
    },
    {
      id: 'promo-rumah',
      active: true,
      badge: 'PROMOSI RUMAH',
      title: 'Pakej Chemical Wash Aircond Rumah',
      subtitle:
        'Cuci dalaman coil & blower, flush saluran paip air supaya angin lebih laju, bersih dan jimat elektrik.',
      priceTag: 'RM90 – RM150 / unit',
      validUntil: 'Tempahan slot terhad harian',
      imageUrl: './assets/promo-rumah.svg',
      whatsappText:
        'Salam RK Aircond Service, saya nak tebus PROMOSI Chemical Wash Aircond Rumah (RM90 – RM150).',
    },
  ],
};

function getPeriodLabel(hour24) {
  if (hour24 === 0) return 'tgh mlm';
  if (hour24 < 12) return 'pagi';
  if (hour24 < 14) return 'tgh hari';
  if (hour24 < 19) return 'petang';
  return 'malam';
}

export function formatMalaysiaDateTime(date = new Date(), { showSeconds = true } = {}) {
  const safeDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  let dayIdx = 0;
  let dayNum = 1;
  let monthIdx = 0;
  let year = '2026';
  let hour24 = 0;
  let minute = '00';
  let second = '00';

  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kuala_Lumpur',
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(safeDate);

    const pick = (type) => parts.find((p) => p.type === type)?.value || '';
    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    dayIdx = weekdayMap[pick('weekday')] ?? 0;
    dayNum = Number.parseInt(pick('day'), 10) || 1;
    monthIdx = Math.max(0, Math.min(11, (Number.parseInt(pick('month'), 10) || 1) - 1));
    year = pick('year') || '2026';

    hour24 = Number.parseInt(pick('hour'), 10) % 24;
    minute = pick('minute').padStart(2, '0');
    second = pick('second').padStart(2, '0');
  } catch {
    // Fallback UTC+8 (Malaysia) jika Intl timezone tidak disokong oleh pelayar/WebView
    const myDate = new Date(safeDate.getTime() + 8 * 3600000);
    dayIdx = myDate.getUTCDay();
    dayNum = myDate.getUTCDate();
    monthIdx = myDate.getUTCMonth();
    year = String(myDate.getUTCFullYear());
    hour24 = myDate.getUTCHours();
    minute = String(myDate.getUTCMinutes()).padStart(2, '0');
    second = String(myDate.getUTCSeconds()).padStart(2, '0');
  }

  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const period = getPeriodLabel(hour24);

  const dateText = `${MY_DAYS[dayIdx]}, ${dayNum} ${MY_MONTHS[monthIdx]} ${year}`;
  const timeText = showSeconds
    ? `${hour12}:${minute}:${second} ${period}`
    : `${hour12}:${minute} ${period}`;

  return {
    dayIdx,
    dateText,
    timeText,
    hour24,
    minute: Number.parseInt(minute, 10) || 0,
    fullText: `${dateText} · ${timeText}`,
  };
}

export function resolveOperatingStatus(operatingConfig = {}, date = new Date()) {
  const mode = operatingConfig?.mode || 'auto';
  const openHour = Number.isFinite(Number(operatingConfig?.openHour))
    ? Number(operatingConfig.openHour)
    : DEFAULT_CONTENT.operating.openHour;
  const closeHour = Number.isFinite(Number(operatingConfig?.closeHour))
    ? Number(operatingConfig.closeHour)
    : DEFAULT_CONTENT.operating.closeHour;
  const closedDays = Array.isArray(operatingConfig?.closedDays)
    ? operatingConfig.closedDays
        .map((d) => Number.parseInt(d, 10))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : DEFAULT_CONTENT.operating.closedDays;
  const hoursDisplay = String(operatingConfig?.hoursDisplay || DEFAULT_CONTENT.operating.hoursDisplay).trim();
  const customNote = String(operatingConfig?.customNote || '').trim();

  if (mode === 'force_open') {
    return {
      isOpen: true,
      mode: 'force_open',
      label: 'Buka Sekarang',
      shortLabel: 'BUKA',
      note: customNote,
      detail: customNote || `Status dibuka oleh owner · Waktu biasa: ${hoursDisplay}`,
    };
  }

  if (mode === 'force_closed') {
    return {
      isOpen: false,
      mode: 'force_closed',
      label: 'Tutup Sementara',
      shortLabel: 'TUTUP',
      note: customNote,
      detail: customNote || `Bengkel ditutup sementara · WhatsApp tetap boleh dihantar`,
    };
  }

  const dt = formatMalaysiaDateTime(date);
  if (closedDays.includes(dt.dayIdx)) {
    return {
      isOpen: false,
      mode: 'auto',
      label: dt.dayIdx === 5 ? 'Cuti Hari Jumaat' : 'Tutup Hari Ini',
      shortLabel: 'CUTI',
      note: customNote,
      detail: customNote || `Cuti mingguan · Waktu operasi: ${hoursDisplay} · WhatsApp tetap dibalas`,
    };
  }

  const totalMinutes = dt.hour24 * 60 + dt.minute;
  const isOpen = totalMinutes >= openHour * 60 && totalMinutes < closeHour * 60;
  const closeHour12 = closeHour % 12 === 0 ? 12 : closeHour % 12;
  const closePeriod = getPeriodLabel(closeHour % 24);
  const closeLabel = `${closeHour12}.00 ${closePeriod}`;

  return {
    isOpen,
    mode: 'auto',
    label: isOpen ? 'Buka Sekarang' : 'Tutup Buat Masa Ini',
    shortLabel: isOpen ? 'BUKA' : 'TUTUP',
    note: customNote,
    detail:
      customNote ||
      (isOpen
        ? `Beroperasi hingga ${closeLabel} · Sedia terima tempahan WhatsApp`
        : `Waktu operasi: ${hoursDisplay} · Mesej WhatsApp dibalas secepat mungkin`),
  };
}

export function isSafeImageUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return false;
  if (/^(javascript|vbscript):/i.test(raw)) return false;
  if (/^data:image\/(jpeg|jpg|png|webp|gif|svg\+xml);base64,/i.test(raw)) return true;
  if (/^https?:\/\//i.test(raw)) return true;
  if (/^(\.\/|\.\.\/|assets\/|\/assets\/)/i.test(raw)) return true;
  return false;
}

export function mergeCmsContent(baseContent, overrideContent) {
  const base = baseContent && typeof baseContent === 'object' ? baseContent : DEFAULT_CONTENT;
  const over = overrideContent && typeof overrideContent === 'object' ? overrideContent : {};

  const mergedPromos = Array.isArray(over.promos)
    ? over.promos
        .filter((p) => p && typeof p === 'object')
        .map((p, idx) => ({
          id: String(p.id || `promo-${idx + 1}`).trim(),
          active: p.active !== false,
          badge: String(p.badge || 'PROMOSI').trim(),
          title: String(p.title || 'Promosi Terkini').trim(),
          subtitle: String(p.subtitle || '').trim(),
          priceTag: String(p.priceTag || '').trim(),
          validUntil: String(p.validUntil || '').trim(),
          imageUrl: isSafeImageUrl(p.imageUrl) ? String(p.imageUrl).trim() : './assets/promo-kereta.svg',
          whatsappText: String(p.whatsappText || 'Salam RK Aircond Service, saya nak tanya mengenai promosi ini.').trim(),
        }))
    : (Array.isArray(base.promos) ? base.promos : DEFAULT_CONTENT.promos);

  const overInfo = over.infoSection && typeof over.infoSection === 'object' ? over.infoSection : {};
  const baseInfo = base.infoSection && typeof base.infoSection === 'object' ? base.infoSection : DEFAULT_CONTENT.infoSection;

  const mergedCards = Array.isArray(overInfo.cards)
    ? overInfo.cards
        .filter((c) => c && typeof c === 'object')
        .map((c) => ({
          tag: String(c.tag || 'Info').trim(),
          title: String(c.title || '').trim(),
          text: String(c.text || '').trim(),
        }))
    : (Array.isArray(baseInfo.cards) ? baseInfo.cards : DEFAULT_CONTENT.infoSection.cards);

  return {
    version: Number(over.version ?? base.version ?? 1),
    updatedAt: String(over.updatedAt ?? base.updatedAt ?? DEFAULT_CONTENT.updatedAt),
    ownerPin: String(over.ownerPin ?? base.ownerPin ?? DEFAULT_CONTENT.ownerPin).trim() || DEFAULT_CONTENT.ownerPin,
    remoteJsonUrl: String(over.remoteJsonUrl ?? base.remoteJsonUrl ?? '').trim(),
    clock: {
      ...DEFAULT_CONTENT.clock,
      ...(base.clock || {}),
      ...(over.clock || {}),
    },
    operating: {
      ...DEFAULT_CONTENT.operating,
      ...(base.operating || {}),
      ...(over.operating || {}),
      closedDays: Array.isArray(over.operating?.closedDays)
        ? over.operating.closedDays
            .map((d) => Number.parseInt(d, 10))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        : Array.isArray(base.operating?.closedDays)
          ? base.operating.closedDays
              .map((d) => Number.parseInt(d, 10))
              .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          : DEFAULT_CONTENT.operating.closedDays,
    },
    hero: {
      ...DEFAULT_CONTENT.hero,
      ...(base.hero || {}),
      ...(over.hero || {}),
    },
    infoSection: {
      ...DEFAULT_CONTENT.infoSection,
      ...baseInfo,
      ...overInfo,
      cards: mergedCards,
    },
    promos: mergedPromos,
  };
}

export function encodeUtf8ToBase64(text) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function normalizeGithubRepo(input) {
  let raw = String(input || '').trim();
  if (!raw) return null;
  raw = raw
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const [owner, repo] = parts;
  if (!/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
    return null;
  }
  return { owner, repo, fullName: `${owner}/${repo}` };
}

export async function loadLiveContent() {
  let content = mergeCmsContent(DEFAULT_CONTENT, {});
  let hasLocalPreview = false;

  try {
    const res = await fetch(`./content.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      content = mergeCmsContent(DEFAULT_CONTENT, json);
    }
  } catch {
    // Guna DEFAULT_CONTENT jika luar talian atau content.json belum tersedia
  }

  // Pilihan awan (remote JSON URL) jika owner menetapkannya
  if (content.remoteJsonUrl && /^https:\/\//i.test(content.remoteJsonUrl)) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3500);
      const remoteRes = await fetch(`${content.remoteJsonUrl}${content.remoteJsonUrl.includes('?') ? '&' : '?'}t=${Date.now()}`, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (remoteRes.ok) {
        const remoteJson = await remoteRes.json();
        content = mergeCmsContent(content, remoteJson);
      }
    } catch {
      // Kekalkan content.json jika URL awan gagal dicapai
    }
  }

  // Pratonton tempatan daripada Panel Owner (hanya pada peranti owner)
  try {
    if (typeof localStorage !== 'undefined') {
      const rawOverride = localStorage.getItem(CMS_STORAGE_KEY);
      if (rawOverride) {
        const parsed = JSON.parse(rawOverride);
        const liveVersion = Number(content.version || 0);
        const localVersion = Number(parsed?.version || 0);
        if (localVersion > 0 && liveVersion >= localVersion) {
          localStorage.removeItem(CMS_STORAGE_KEY);
          hasLocalPreview = false;
        } else {
          content = mergeCmsContent(content, parsed);
          hasLocalPreview = true;
        }
      }
    }
  } catch {
    // Abaikan jika JSON tempatan tidak sah
  }

  return { content, hasLocalPreview };
}
