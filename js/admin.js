import {
  CMS_STORAGE_KEY,
  DEFAULT_CONTENT,
  formatMalaysiaDateTime,
  isSafeImageUrl,
  mergeCmsContent,
} from './cms.js?v=13';

const SESSION_KEY = 'rk_admin_unlocked_v1';

let state = mergeCmsContent(DEFAULT_CONTENT, {});
let canSaveToLocalServer = false;
let toastTimer = null;

function escapeAttr(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak disokong.'));
      img.onload = () => {
        const maxWidth = 1000;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.round(img.width * scale);
        const targetH = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#050d1c';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function detectLocalServer() {
  const notice = document.getElementById('saveModeNotice');
  const isLocalHost =
    location.hostname === '127.0.0.1' || location.hostname === 'localhost';

  if (!isLocalHost) {
    canSaveToLocalServer = false;
    if (notice) {
      notice.innerHTML =
        '<strong>Mod Online (Cloudflare Pages / Static):</strong> Tekan <strong>Simpan &amp; Terbitkan</strong> untuk pratonton segera, kemudian tekan <strong>Muat Turun content.json</strong> dan gantikan fail <code>content.json</code> pada hosting anda.';
    }
    return;
  }

  try {
    const res = await fetch('./api/health', { cache: 'no-store' });
    canSaveToLocalServer = res.ok;
  } catch {
    canSaveToLocalServer = false;
  }

  if (notice) {
    if (canSaveToLocalServer) {
      notice.classList.add('live-local');
      notice.innerHTML =
        '<strong>Pelayan Tempatan Aktif:</strong> Tekan <strong>Simpan &amp; Terbitkan</strong> untuk menulis perubahan terus ke fail <code>content.json</code> — terus nampak pada website!';
    } else {
      notice.innerHTML =
        '<strong>Mod Pratonton Pelayar:</strong> Perubahan disimpan dalam pelayar ini. Gunakan <strong>Muat Turun content.json</strong> untuk simpan ke folder website.';
    }
  }
}

async function loadInitialContent() {
  try {
    const res = await fetch(`./content.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      state = mergeCmsContent(DEFAULT_CONTENT, await res.json());
    }
  } catch {
    state = mergeCmsContent(DEFAULT_CONTENT, {});
  }

  try {
    const raw = localStorage.getItem(CMS_STORAGE_KEY);
    if (raw) {
      state = mergeCmsContent(state, JSON.parse(raw));
    }
  } catch {
    // Abaikan override tempatan jika rosak
  }
}

function updateAdminClock() {
  const el = document.getElementById('adminClock');
  if (!el) return;
  const dt = formatMalaysiaDateTime(new Date(), { showSeconds: true });
  el.textContent = dt.fullText;
}

function populateSettingsAndInfoFields() {
  // Info Section
  document.getElementById('infoEnabled').checked = state.infoSection.enabled !== false;
  document.getElementById('infoBadge').value = state.infoSection.badge || '';
  document.getElementById('infoUpdatedLabel').value = state.infoSection.updatedLabel || '';
  document.getElementById('infoHeadingBold').value = state.infoSection.headingBold || '';
  document.getElementById('infoHeadingLight').value = state.infoSection.headingLight || '';
  document.getElementById('infoAnnouncementTitle').value = state.infoSection.announcementTitle || '';
  document.getElementById('infoAnnouncementBody').value = state.infoSection.announcementBody || '';

  // Clock, Operating & Hero
  document.getElementById('clockEnabled').checked = state.clock.enabled !== false;
  document.getElementById('clockShowSeconds').checked = state.clock.showSeconds !== false;
  document.getElementById('operatingMode').value = state.operating.mode || 'auto';
  document.getElementById('hoursDisplay').value = state.operating.hoursDisplay || '';
  document.getElementById('openHour').value = state.operating.openHour ?? 9;
  document.getElementById('closeHour').value = state.operating.closeHour ?? 18;
  document.getElementById('customNote').value = state.operating.customNote || '';

  document.getElementById('heroLine1').value = state.hero.line1 || '';
  document.getElementById('heroLine2').value = state.hero.line2 || '';
  document.getElementById('heroLine3').value = state.hero.line3 || '';
  document.getElementById('heroSubline').value = state.hero.subline || '';

  document.getElementById('ownerPin').value = state.ownerPin || '2560';
  document.getElementById('remoteJsonUrl').value = state.remoteJsonUrl || '';
}

function collectStaticFieldsIntoState() {
  state.infoSection.enabled = document.getElementById('infoEnabled').checked;
  state.infoSection.badge = document.getElementById('infoBadge').value.trim();
  state.infoSection.updatedLabel = document.getElementById('infoUpdatedLabel').value.trim();
  state.infoSection.headingBold = document.getElementById('infoHeadingBold').value.trim();
  state.infoSection.headingLight = document.getElementById('infoHeadingLight').value.trim();
  state.infoSection.announcementTitle = document.getElementById('infoAnnouncementTitle').value.trim();
  state.infoSection.announcementBody = document.getElementById('infoAnnouncementBody').value.trim();

  state.clock.enabled = document.getElementById('clockEnabled').checked;
  state.clock.showSeconds = document.getElementById('clockShowSeconds').checked;
  state.operating.mode = document.getElementById('operatingMode').value;
  state.operating.hoursDisplay = document.getElementById('hoursDisplay').value.trim();
  state.operating.openHour = Number.parseInt(document.getElementById('openHour').value, 10) || 9;
  state.operating.closeHour = Number.parseInt(document.getElementById('closeHour').value, 10) || 18;
  state.operating.customNote = document.getElementById('customNote').value.trim();

  state.hero.line1 = document.getElementById('heroLine1').value.trim();
  state.hero.line2 = document.getElementById('heroLine2').value.trim();
  state.hero.line3 = document.getElementById('heroLine3').value.trim();
  state.hero.subline = document.getElementById('heroSubline').value.trim();

  const newPin = document.getElementById('ownerPin').value.trim();
  if (newPin.length >= 4) state.ownerPin = newPin;
  state.remoteJsonUrl = document.getElementById('remoteJsonUrl').value.trim();

  state.updatedAt = new Date().toISOString().slice(0, 10);
}

function renderPromoEditors() {
  const list = document.getElementById('promoEditorList');
  if (!list) return;

  if (!state.promos.length) {
    list.innerHTML = `<div class="editor-card"><p style="margin:0;color:#9eb9d8;">Tiada poster promosi lagi. Tekan <strong>+ Tambah Poster Baharu</strong> untuk memuat naik poster pertama.</p></div>`;
    return;
  }

  list.innerHTML = state.promos
    .map((p, idx) => {
      const safePreview = isSafeImageUrl(p.imageUrl) ? p.imageUrl : './assets/promo-kereta.svg';
      return `
        <div class="editor-card" data-promo-idx="${idx}">
          <div class="editor-card-head">
            <strong>Poster #${idx + 1}: ${escapeAttr(p.title || 'Poster Baharu')}</strong>
            <div class="card-tools">
              <label class="toggle-row" style="margin-right:8px;">
                <input type="checkbox" data-p-field="active" ${p.active !== false ? 'checked' : ''} />
                <span>Papar</span>
              </label>
              <button type="button" class="btn btn-ghost btn-xs" data-p-move="up" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn btn-ghost btn-xs" data-p-move="down" ${idx === state.promos.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="btn btn-danger-outline btn-xs" data-p-delete>Padam</button>
            </div>
          </div>

          <div class="promo-editor-layout">
            <div class="promo-preview-col">
              <img src="${escapeAttr(safePreview)}" alt="Pratonton poster ${idx + 1}" class="promo-thumb" data-p-thumb />
              <label class="btn btn-outline btn-sm btn-block file-btn">
                Muat Naik Gambar Poster
                <input type="file" accept="image/*" data-p-upload hidden />
              </label>
            </div>
            <div class="form-grid">
              <label class="field">
                <span>Badge / Riben</span>
                <input type="text" data-p-field="badge" value="${escapeAttr(p.badge)}" placeholder="PROMOSI BULANAN" />
              </label>
              <label class="field">
                <span>Harga / Tanda Tawaran</span>
                <input type="text" data-p-field="priceTag" value="${escapeAttr(p.priceTag)}" placeholder="Bermula RM50" />
              </label>
              <label class="field field-full">
                <span>Tajuk Poster</span>
                <input type="text" data-p-field="title" value="${escapeAttr(p.title)}" />
              </label>
              <label class="field field-full">
                <span>Penerangan Ringkas</span>
                <textarea rows="2" data-p-field="subtitle">${escapeAttr(p.subtitle)}</textarea>
              </label>
              <label class="field">
                <span>Tempoh Sah</span>
                <input type="text" data-p-field="validUntil" value="${escapeAttr(p.validUntil)}" placeholder="Sah hingga hujung bulan" />
              </label>
              <label class="field">
                <span>URL / Laluan Gambar</span>
                <input type="text" data-p-field="imageUrl" value="${escapeAttr(p.imageUrl)}" placeholder="./assets/promo-kereta.svg atau https://..." />
              </label>
              <label class="field field-full">
                <span>Teks Automatik WhatsApp</span>
                <input type="text" data-p-field="whatsappText" value="${escapeAttr(p.whatsappText)}" />
              </label>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  list.querySelectorAll('[data-promo-idx]').forEach((card) => {
    const idx = Number.parseInt(card.dataset.promoIdx, 10);

    card.querySelectorAll('[data-p-field]').forEach((input) => {
      const field = input.dataset.pField;
      const ev = input.type === 'checkbox' ? 'change' : 'input';
      input.addEventListener(ev, () => {
        if (input.type === 'checkbox') {
          state.promos[idx][field] = input.checked;
        } else {
          state.promos[idx][field] = input.value;
          if (field === 'title') {
            const titleEl = card.querySelector('.editor-card-head strong');
            if (titleEl) titleEl.textContent = `Poster #${idx + 1}: ${input.value || 'Poster Baharu'}`;
          }
          if (field === 'imageUrl' && isSafeImageUrl(input.value)) {
            const thumb = card.querySelector('[data-p-thumb]');
            if (thumb) thumb.src = input.value;
          }
        }
      });
    });

    const uploadInput = card.querySelector('[data-p-upload]');
    uploadInput?.addEventListener('change', async () => {
      const file = uploadInput.files?.[0];
      if (!file) return;
      try {
        showToast('Memproses gambar poster...');
        const dataUrl = await compressImageToDataUrl(file);
        state.promos[idx].imageUrl = dataUrl;
        renderPromoEditors();
        showToast('Gambar poster berjaya dimasukkan! Tekan Simpan & Terbitkan.');
      } catch (err) {
        showToast(err.message || 'Gagal memproses gambar.');
      }
    });

    card.querySelector('[data-p-delete]')?.addEventListener('click', () => {
      state.promos.splice(idx, 1);
      renderPromoEditors();
      showToast('Poster dipadam. Tekan Simpan untuk mengesahkan.');
    });

    card.querySelectorAll('[data-p-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = btn.dataset.pMove === 'up' ? -1 : 1;
        const target = idx + dir;
        if (target < 0 || target >= state.promos.length) return;
        const temp = state.promos[idx];
        state.promos[idx] = state.promos[target];
        state.promos[target] = temp;
        renderPromoEditors();
      });
    });
  });
}

function renderInfoCardsEditors() {
  const list = document.getElementById('infoCardsEditorList');
  if (!list) return;

  const cards = state.infoSection.cards || [];
  if (!cards.length) {
    list.innerHTML = `<div class="editor-card"><p style="margin:0;color:#9eb9d8;">Tiada kad info lagi. Tekan <strong>+ Tambah Kad Info</strong>.</p></div>`;
    return;
  }

  list.innerHTML = cards
    .map(
      (c, idx) => `
        <div class="editor-card" data-info-idx="${idx}">
          <div class="editor-card-head">
            <strong>Kad Info #${idx + 1}</strong>
            <button type="button" class="btn btn-danger-outline btn-xs" data-info-delete>Padam</button>
          </div>
          <div class="form-grid">
            <label class="field">
              <span>Label / Tag</span>
              <input type="text" data-i-field="tag" value="${escapeAttr(c.tag)}" />
            </label>
            <label class="field">
              <span>Tajuk Kad</span>
              <input type="text" data-i-field="title" value="${escapeAttr(c.title)}" />
            </label>
            <label class="field field-full">
              <span>Penerangan</span>
              <textarea rows="2" data-i-field="text">${escapeAttr(c.text)}</textarea>
            </label>
          </div>
        </div>
      `
    )
    .join('');

  list.querySelectorAll('[data-info-idx]').forEach((card) => {
    const idx = Number.parseInt(card.dataset.infoIdx, 10);
    card.querySelectorAll('[data-i-field]').forEach((input) => {
      input.addEventListener('input', () => {
        state.infoSection.cards[idx][input.dataset.iField] = input.value;
      });
    });
    card.querySelector('[data-info-delete]')?.addEventListener('click', () => {
      state.infoSection.cards.splice(idx, 1);
      renderInfoCardsEditors();
    });
  });
}

async function saveAllChanges() {
  collectStaticFieldsIntoState();
  const payload = JSON.stringify(state, null, 2);

  try {
    localStorage.setItem(CMS_STORAGE_KEY, payload);
  } catch {
    showToast('Nota: Saiz gambar terlalu besar untuk simpanan pratonton pelayar.');
  }

  if (canSaveToLocalServer) {
    try {
      const res = await fetch('./api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      localStorage.removeItem(CMS_STORAGE_KEY);
      showToast('Berjaya disimpan terus ke content.json!');
      return;
    } catch (err) {
      showToast(`Simpan ke pelayan gagal (${err.message}). Disimpan sebagai pratonton.`);
      return;
    }
  }

  showToast('Disimpan sebagai pratonton! Muat turun content.json untuk upload live.');
}

function downloadContentJson() {
  collectStaticFieldsIntoState();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'content.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Fail content.json berjaya dimuat turun!');
}

function setupTabs() {
  const tabs = document.querySelectorAll('.admin-tab');
  const panels = document.querySelectorAll('.admin-panel');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach((p) => {
        p.hidden = p.id !== `tab-${target}`;
      });
    });
  });
}

function unlockAdmin() {
  sessionStorage.setItem(SESSION_KEY, '1');
  document.getElementById('pinGate').hidden = true;
  document.getElementById('adminApp').hidden = false;
  populateSettingsAndInfoFields();
  renderPromoEditors();
  renderInfoCardsEditors();
  detectLocalServer();
}

function setupPinGate() {
  const form = document.getElementById('pinForm');
  const input = document.getElementById('pinInput');
  const errorEl = document.getElementById('pinError');

  if (sessionStorage.getItem(SESSION_KEY) === '1') {
    unlockAdmin();
    return;
  }

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = (input?.value || '').trim();
    const expected = String(state.ownerPin || '2560').trim();
    if (entered === expected) {
      if (errorEl) errorEl.hidden = true;
      unlockAdmin();
    } else {
      if (errorEl) errorEl.hidden = false;
      if (input) {
        input.value = '';
        input.focus();
      }
    }
  });
}

async function initAdmin() {
  await loadInitialContent();
  updateAdminClock();
  setInterval(updateAdminClock, 1000);
  setupTabs();
  setupPinGate();

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  });

  document.getElementById('addPromoBtn')?.addEventListener('click', () => {
    state.promos.unshift({
      id: `promo-${Date.now()}`,
      active: true,
      badge: 'PROMOSI BARU',
      title: 'Tajuk Promosi Terkini',
      subtitle: 'Masukkan butiran promosi di sini.',
      priceTag: 'Harga Khas',
      validUntil: 'Tempoh terhad',
      imageUrl: './assets/promo-kereta.svg',
      whatsappText: 'Salam RK Aircond Service, saya nak tebus promosi terkini di website.',
    });
    renderPromoEditors();
    showToast('Poster baharu ditambah — sila muat naik gambar & ubah teks.');
  });

  document.getElementById('addInfoCardBtn')?.addEventListener('click', () => {
    if (!Array.isArray(state.infoSection.cards)) state.infoSection.cards = [];
    state.infoSection.cards.push({
      tag: 'Info Baru',
      title: 'Tajuk Info Pengguna',
      text: 'Tulis maklumat penting untuk pelanggan di sini.',
    });
    renderInfoCardsEditors();
  });

  document.getElementById('saveAllBtn')?.addEventListener('click', saveAllChanges);
  document.getElementById('downloadJsonBtn')?.addEventListener('click', downloadContentJson);

  document.getElementById('importJsonInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = mergeCmsContent(DEFAULT_CONTENT, parsed);
      populateSettingsAndInfoFields();
      renderPromoEditors();
      renderInfoCardsEditors();
      showToast('Fail content.json berjaya diimport!');
    } catch {
      showToast('Fail JSON tidak sah.');
    }
  });

  document.getElementById('resetPreviewBtn')?.addEventListener('click', () => {
    localStorage.removeItem(CMS_STORAGE_KEY);
    showToast('Pratonton tempatan dikosongkan. Memuat semula...');
    setTimeout(() => location.reload(), 600);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdmin);
} else {
  initAdmin();
}
