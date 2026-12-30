/**
 * Modul logik tulen (tiada kebergantungan DOM) untuk:
 * - Pengiraan anggaran kos servis
 * - Pembinaan mesej & pautan WhatsApp rasmi
 * - Status waktu operasi langsung zon masa Asia/Kuala_Lumpur
 */

import { BUSINESS, PRICING_ITEMS } from './data.js?v=15';

function clampQuantity(rawQty) {
  const parsed = Number.parseInt(rawQty, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  if (parsed > 20) return 20;
  return parsed;
}

export function getUnitLabel(serviceId) {
  if (serviceId === 'ac-kereta') return 'kenderaan';
  if (serviceId === 'aksesori-kereta') return 'item';
  if (serviceId === 'wiring') return 'titik/unit';
  return 'unit';
}

export function formatRM(amount) {
  return `RM${Number(amount).toLocaleString('en-MY')}`;
}

export function getPricingItemById(serviceId) {
  return PRICING_ITEMS.find((item) => item.id === serviceId) || PRICING_ITEMS[0];
}

export function calculateEstimate({ serviceId = 'chemical', quantity = 1 } = {}) {
  const item = getPricingItemById(serviceId);
  const safeQty = clampQuantity(quantity);
  const unitName = getUnitLabel(item.id);

  if (!item.perUnit) {
    return {
      item,
      quantity: safeQty,
      unitName,
      perUnit: false,
      minTotal: item.min,
      maxTotal: item.max,
      formattedRange: `${formatRM(item.min)} – ${formatRM(item.max)}`,
      note: 'Caj pemeriksaan awal / diagnosis untuk satu lawatan; kos pembaikan mengikut kerosakan sebenar.',
    };
  }

  const minTotal = item.min * safeQty;
  const maxTotal = item.max * safeQty;
  const isStartingOnly = item.priceText.toLowerCase().includes('bermula');

  return {
    item,
    quantity: safeQty,
    unitName,
    perUnit: true,
    minTotal,
    maxTotal,
    formattedRange: isStartingOnly
      ? `Bermula ${formatRM(minTotal)} (${safeQty} ${unitName})`
      : `${formatRM(minTotal)} – ${formatRM(maxTotal)}`,
    note: item.note,
  };
}

export function buildBookingMessage({
  serviceId = 'chemical',
  quantity = 1,
  premiseType = 'Rumah Kediaman',
  area = 'Bandar Kota Bharu',
  customerName = '',
  notes = '',
} = {}) {
  const estimate = calculateEstimate({ serviceId, quantity });
  const unitLabel = estimate.perUnit
    ? `${estimate.quantity} ${estimate.unitName}`
    : `${estimate.quantity} ${estimate.unitName} (1 pemeriksaan/diagnosis)`;

  const lines = [
    `Salam ${BUSINESS.name}, saya nak buat pertanyaan / tempahan servis:`,
    '',
    `• Servis: ${estimate.item.name}`,
    `• Bilangan: ${unitLabel}`,
    `• Jenis Premis / Kenderaan: ${premiseType || 'Rumah Kediaman'}`,
    `• Kawasan: ${area || 'Bandar Kota Bharu'}`,
    `• Anggaran Kos Awal: ${estimate.formattedRange}`,
  ];

  const cleanName = String(customerName || '').trim();
  if (cleanName) {
    lines.push(`• Nama: ${cleanName}`);
  }

  const cleanNotes = String(notes || '').trim();
  if (cleanNotes) {
    lines.push(`• Masalah / Nota: ${cleanNotes}`);
  }

  lines.push('', 'Boleh sahkan slot juruteknik & harga muktamad? Terima kasih.');
  return lines.join('\n');
}

export function buildWhatsappUrl(message) {
  const finalText = String(message || BUSINESS.defaultWhatsappText).trim();
  return `https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(finalText)}`;
}

export function getMalaysiaOperatingStatus(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const weekdayPart = parts.find((p) => p.type === 'weekday');
  const hourPart = parts.find((p) => p.type === 'hour');
  const minutePart = parts.find((p) => p.type === 'minute');
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dayIdx = weekdayMap[weekdayPart?.value || ''] ?? 0;
  const hour = Number.parseInt(hourPart ? hourPart.value : '0', 10) % 24;
  const minute = Number.parseInt(minutePart ? minutePart.value : '0', 10);

  const closedDays = Array.isArray(BUSINESS.closedDays) ? BUSINESS.closedDays : [5];
  if (closedDays.includes(dayIdx)) {
    return {
      isOpen: false,
      hour,
      minute,
      label: dayIdx === 5 ? 'Cuti Hari Jumaat' : 'Tutup Hari Ini',
      shortLabel: 'CUTI',
      detail: `Cuti mingguan hari Jumaat · Waktu operasi: ${BUSINESS.hoursDisplay}`,
    };
  }

  const totalMinutes = hour * 60 + minute;
  const openMinutes = BUSINESS.openHour * 60;
  const closeMinutes = BUSINESS.closeHour * 60;
  const isOpen = totalMinutes >= openMinutes && totalMinutes < closeMinutes;

  return {
    isOpen,
    hour,
    minute,
    label: isOpen ? 'Buka Sekarang' : 'Tutup Buat Masa Ini',
    shortLabel: isOpen ? 'BUKA' : 'TUTUP',
    detail: isOpen
      ? `Beroperasi hingga 7.00 petang · Sedia terima tempahan WhatsApp`
      : `Waktu operasi: ${BUSINESS.hoursDisplay} · Mesej WhatsApp dibalas secepat mungkin`,
  };
}
