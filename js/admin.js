import {
  CMS_STORAGE_KEY,
  DEFAULT_CONTENT,
  encodeUtf8ToBase64,
  formatMalaysiaDateTime,
  isSafeImageUrl,
  mergeCmsContent,
  normalizeGithubRepo,
} from './cms.js?v=15';

const SESSION_KEY = 'rk_admin_unlocked_v1';
const GITHUB_CFG_KEY = 'rk_admin_github_cfg_v1';
const DEFAULT_GITHUB_CFG = {
  repo: 'servisaircondrk-dev/servisaircondrk-dev.github.io',
  branch: 'main',
  token: '',
};

let state = mergeCmsContent(DEFAULT_CONTENT, {});
let canSaveToLocalServer = false;
let toastTimer = null;

function loadGithubCfg() {
  try {
    const raw = localStorage.getItem(GITHUB_CFG_KEY);
    if (!raw) return { ...DEFAULT_GITHUB_CFG };
    const parsed = JSON.parse(raw);
    return {
      repo: String(parsed?.repo || DEFAULT_GITHUB_CFG.repo).trim(),
      branch: String(parsed?.branch || DEFAULT_GITHUB_CFG.branch).trim() || 'main',
      token: String(parsed?.token || '').trim(),
    };
  } catch {
    return { ...DEFAULT_GITHUB_CFG };
  }
}

function saveGithubCfg(cfg) {
  localStorage.setItem(
    GITHUB_CFG_KEY,
    JSON.stringify({
      repo: String(cfg?.repo || DEFAULT_GITHUB_CFG.repo).trim(),
      branch: String(cfg?.branch || DEFAULT_GITHUB_CFG.branch).trim() || 'main',
      token: String(cfg?.token || '').trim(),
    })
  );
}

function escapeHtml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showPublishResult(kind, title, message, actionsHtml = '') {
  const box = document.getElementById('publishResultBox');
  if (!box) return;
  box.className = `publish-result-box is-${kind}`;
  box.innerHTML = `
    <strong>${escapeHtml(title)}</strong>
    <div>${message}</div>
    ${actionsHtml ? `<div class="publish-result-actions">${actionsHtml}</div>` : ''}
  `;
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  box.querySelector('[data-action="download-json"]')?.addEventListener('click', downloadContentJson);
  box.querySelector('[data-action="open-github-tab"]')?.addEventListener('click', () => {
    switchToTab('settings');
    const tokenEl = document.getElementById('githubToken');
    tokenEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    tokenEl?.focus();
  });
}

function switchToTab(target) {
  const tabs = document.querySelectorAll('.admin-tab');
  const panels = document.querySelectorAll('.admin-panel');
  tabs.forEach((t) => {
    const active = t.dataset.tab === target;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  panels.forEach((p) => {
    p.hidden = p.id !== `tab-${target}`;
  });
}

async function publishToGitHub(payload, cfg) {
  const parsedRepo = normalizeGithubRepo(cfg.repo);
  if (!parsedRepo) {
    throw new Error('Nama repo GitHub tidak sah. Gunakan format owner/repo (cth: servisaircondrk-dev/servisaircondrk-dev.github.io).');
  }
  const branch = String(cfg.branch || 'main').trim() || 'main';
  const token = String(cfg.token || '').trim();
  if (!token) {
    throw new Error('Token GitHub belum diisi.');
  }

  const baseUrl = `https://api.github.com/repos/${parsedRepo.owner}/${parsedRepo.repo}/contents/content.json`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
  };

  let sha;
  const getRes = await fetch(`${baseUrl}?ref=${encodeURIComponent(branch)}`, { headers, cache: 'no-store' });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing?.sha;
  } else if (getRes.status === 401) {
    throw new Error('Token GitHub tidak sah atau telah tamat tempoh (HTTP 401). Sila jana token baharu.');
  } else if (getRes.status === 403) {
    throw new Error('Akses ditolak (HTTP 403). Pastikan token mempunyai kebenaran "Contents: Read and write" untuk repo ini.');
  } else if (getRes.status !== 404) {
    throw new Error(`Gagal menyemak content.json di GitHub (HTTP ${getRes.status}).`);
  }

  const body = {
    message: 'Kemas kini content.json daripada Panel Owner',
    content: encodeUtf8ToBase64(payload),
    branch,
    ...(sha ? { sha } : {}),
  };

  const putRes = await fetch(baseUrl, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (putRes.status === 401) {
    throw new Error('Token GitHub tidak sah atau telah tamat tempoh (HTTP 401).');
  }
  if (putRes.status === 403) {
    throw new Error('Token tiada kebenaran menulis ke repo ini (HTTP 403). Pastikan "Contents: Read and write".');
  }
  if (!putRes.ok) {
    let detail = '';
    try {
      const errJson = await putRes.json();
      if (errJson?.message) detail = ` — ${errJson.message}`;
    } catch {
      // Abaikan ralat parse JSON
    }
    throw new Error(`Gagal menerbitkan ke GitHub (HTTP ${putRes.status})${detail}`);
  }

  const result = await putRes.json();
  return {
    commitUrl: result?.commit?.html_url || `https://github.com/${parsedRepo.fullName}`,
    sha: result?.content?.sha || '',
  };
}

function refreshSaveModeNotice() {
  const notice = document.getElementById('saveModeNotice');
  const badge = document.getElementById('githubStatusBadge');
  const cfg = loadGithubCfg();
  const hasToken = Boolean(cfg.token);
  const parsedRepo = normalizeGithubRepo(cfg.repo);

  if (badge) {
    if (hasToken && parsedRepo) {
      badge.classList.add('connected');
      badge.textContent = `Disambungkan ke ${parsedRepo.fullName} (${cfg.branch}) — auto-terbit 1-klik aktif!`;
    } else {
      badge.classList.remove('connected');
      badge.textContent = 'Belum disambungkan — guna muat turun manual content.json';
    }
  }

  if (!notice) return;
  notice.classList.remove('live-local');
  if (canSaveToLocalServer) {
    notice.classList.add('live-local');
    notice.innerHTML =
      '<strong>Pelayan Tempatan Aktif:</strong> Tekan <strong>Simpan &amp; Terbitkan</strong> untuk menulis perubahan terus ke fail <code>content.json</code> — terus nampak pada website!';
  } else if (hasToken && parsedRepo) {
    notice.classList.add('live-local');
    notice.innerHTML =
      `<strong>Mod 1-Klik Live GitHub Aktif:</strong> Tekan <strong>Simpan &amp; Terbitkan</strong> untuk kemas kini terus website live bagi semua pelanggan dalam 30–60 saat!`;
  } else {
    notice.innerHTML =
      '<strong>Mod GitHub Pages (Belum Sambung Auto-Terbit):</strong> Perubahan tidak akan live selagi belum sampai ke GitHub. Pilih <strong>(1)</strong> aktifkan Token 1-Klik di Tab <strong>3. Jam, Operasi &amp; Terbit Live</strong>, ATAU <strong>(2)</strong> klik <strong>Muat Turun content.json</strong> &amp; upload ke repo GitHub.';
  }
}

async function testGithubConnection() {
  const repoEl = document.getElementById('githubRepo');
  const branchEl = document.getElementById('githubBranch');
  const tokenEl = document.getElementById('githubToken');
  const btn = document.getElementById('saveGithubBtn');

  const repoInput = (repoEl?.value || '').trim();
  const branch = (branchEl?.value || 'main').trim() || 'main';
  const token = (tokenEl?.value || '').trim();
  const parsedRepo = normalizeGithubRepo(repoInput);

  if (!parsedRepo) {
    showToast('Format repo tidak sah. Contoh: servisaircondrk-dev/servisaircondrk-dev.github.io');
    return;
  }
  if (!token) {
    showToast('Sila tampal GitHub Fine-Grained Token dahulu.');
    tokenEl?.focus();
    return;
  }

  const origLabel = btn?.textContent || 'Simpan & Uji Sambungan GitHub';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menguji sambungan...';
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${parsedRepo.owner}/${parsedRepo.repo}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });

    if (res.status === 401) {
      throw new Error('Token GitHub tidak sah atau telah tamat tempoh (HTTP 401).');
    }
    if (res.status === 404) {
      throw new Error(`Repo ${parsedRepo.fullName} tidak dijumpai atau token tiada akses.`);
    }
    if (!res.ok) {
      throw new Error(`Sambungan GitHub gagal (HTTP ${res.status}).`);
    }

    const repoData = await res.json();
    if (repoData?.permissions && repoData.permissions.push === false) {
      throw new Error('Token boleh membaca sahaja. Sila aktifkan "Contents: Read and write".');
    }

    saveGithubCfg({ repo: parsedRepo.fullName, branch, token });
    if (repoEl) repoEl.value = parsedRepo.fullName;
    refreshSaveModeNotice();
    showToast(`Berjaya disambungkan ke ${parsedRepo.fullName}!`);
    showPublishResult(
      'success',
      'Sambungan GitHub Aktif!',
      `Mulai sekarang, setiap kali anda tekan <strong>Simpan &amp; Terbitkan</strong>, perubahan akan terus diterbitkan ke <code>${escapeHtml(parsedRepo.fullName)}</code> (branch <code>${escapeHtml(branch)}</code>).`
    );
  } catch (err) {
    showToast(err.message || 'Gagal menyambung ke GitHub.');
    showPublishResult(
      'error',
      'Sambungan GitHub Gagal',
      escapeHtml(err.message || 'Sila semak nama repo dan token anda.')
    );
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = origLabel;
    }
  }
}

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
        const maxWidth = 900;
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

        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function detectLocalServer() {
  const isLocalHost =
    location.hostname === '127.0.0.1' || location.hostname === 'localhost';

  if (!isLocalHost) {
    canSaveToLocalServer = false;
    refreshSaveModeNotice();
    return;
  }

  try {
    const res = await fetch('./api/health', { cache: 'no-store' });
    canSaveToLocalServer = res.ok;
  } catch {
    canSaveToLocalServer = false;
  }

  refreshSaveModeNotice();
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
      const parsed = JSON.parse(raw);
      if (Number(parsed?.version || 0) > Number(state.version || 0)) {
        state = mergeCmsContent(state, parsed);
      }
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
  document.getElementById('closeHour').value = state.operating.closeHour ?? 19;
  const fridayOffEl = document.getElementById('fridayOff');
  if (fridayOffEl) {
    const closedDays = Array.isArray(state.operating.closedDays) ? state.operating.closedDays : [5];
    fridayOffEl.checked = closedDays.includes(5);
  }
  document.getElementById('customNote').value = state.operating.customNote || '';

  document.getElementById('heroLine1').value = state.hero.line1 || '';
  document.getElementById('heroLine2').value = state.hero.line2 || '';
  document.getElementById('heroLine3').value = state.hero.line3 || '';
  document.getElementById('heroSubline').value = state.hero.subline || '';

  document.getElementById('ownerPin').value = state.ownerPin || '2560';
  document.getElementById('remoteJsonUrl').value = state.remoteJsonUrl || '';

  const ghCfg = loadGithubCfg();
  const repoEl = document.getElementById('githubRepo');
  const branchEl = document.getElementById('githubBranch');
  const tokenEl = document.getElementById('githubToken');
  if (repoEl) repoEl.value = ghCfg.repo;
  if (branchEl) branchEl.value = ghCfg.branch;
  if (tokenEl) tokenEl.value = ghCfg.token;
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
  state.operating.closeHour = Number.parseInt(document.getElementById('closeHour').value, 10) || 19;
  const fridayOffEl = document.getElementById('fridayOff');
  if (fridayOffEl) {
    state.operating.closedDays = fridayOffEl.checked ? [5] : [];
  }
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
  state.version = (Number(state.version) || 1) + 1;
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
      showPublishResult(
        'success',
        'Berjaya Disimpan ke Fail Tempatan!',
        'Fail <code>content.json</code> telah dikemas kini terus. Muat semula laman utama untuk melihat perubahan.',
        '<a href="./index.html" class="btn btn-primary btn-sm">Lihat Website Sekarang</a>'
      );
      return;
    } catch (err) {
      showToast(`Simpan ke pelayan gagal (${err.message}). Disimpan sebagai pratonton.`);
      showPublishResult(
        'error',
        'Simpan ke Pelayan Tempatan Gagal',
        `Ralat: ${escapeHtml(err.message)}. Perubahan disimpan sementara dalam pelayar ini.`,
        '<button type="button" class="btn btn-outline btn-sm" data-action="download-json">Muat Turun content.json</button>'
      );
      return;
    }
  }

  const ghCfg = loadGithubCfg();
  if (ghCfg.token && normalizeGithubRepo(ghCfg.repo)) {
    const saveBtn = document.getElementById('saveAllBtn');
    const origLabel = saveBtn?.textContent || 'Simpan & Terbitkan';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Sedang menerbitkan ke GitHub...';
    }
    try {
      const { commitUrl } = await publishToGitHub(payload, ghCfg);
      showToast('Berjaya diterbitkan ke GitHub! Live dalam 30–60 saat.');
      showPublishResult(
        'success',
        'Berjaya Diterbitkan ke GitHub!',
        `Perubahan (versi <strong>${escapeHtml(state.version)}</strong>) sudah masuk ke GitHub dan akan <strong>live untuk semua pelanggan dalam ~30–60 saat</strong>. <a href="${escapeHtml(commitUrl)}" target="_blank" rel="noopener noreferrer" class="inline-link">Lihat commit</a>`,
        '<a href="./index.html" class="btn btn-primary btn-sm">Lihat Website Sekarang</a>'
      );
    } catch (err) {
      showToast(err.message || 'Gagal menerbitkan ke GitHub.');
      showPublishResult(
        'error',
        'Gagal Menerbitkan ke GitHub',
        `${escapeHtml(err.message || 'Ralat tidak diketahui.')}<br />Anda masih boleh muat turun <code>content.json</code> secara manual di bawah.`,
        '<button type="button" class="btn btn-outline btn-sm" data-action="download-json">Muat Turun content.json</button><button type="button" class="btn btn-ghost btn-sm" data-action="open-github-tab">Semak Token GitHub</button>'
      );
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = origLabel;
      }
    }
    return;
  }

  showToast('Pratonton disimpan di pelayar ini sahaja — belum live!');
  showPublishResult(
    'warning',
    'Pratonton Disimpan di Pelayar Ini Sahaja (Belum Live!)',
    'Kerana website berada di GitHub Pages statik dan Token 1-Klik belum disambungkan, pelanggan lain belum nampak perubahan ini. Pilih salah satu cara di bawah untuk jadikan ia live:',
    `<button type="button" class="btn btn-primary btn-sm" data-action="download-json">1. Muat Turun content.json</button>
     <a href="https://github.com/servisaircondrk-dev/servisaircondrk-dev.github.io/upload/main" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">2. Upload ke GitHub</a>
     <button type="button" class="btn btn-ghost btn-sm" data-action="open-github-tab">Aktifkan 1-Klik GitHub (Sekali Sahaja)</button>`
  );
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
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      switchToTab(tab.dataset.tab);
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
  document.getElementById('saveGithubBtn')?.addEventListener('click', testGithubConnection);
  document.getElementById('clearGithubBtn')?.addEventListener('click', () => {
    localStorage.removeItem(GITHUB_CFG_KEY);
    const tokenEl = document.getElementById('githubToken');
    if (tokenEl) tokenEl.value = '';
    refreshSaveModeNotice();
    showToast('Token GitHub dipadam daripada pelayar ini.');
  });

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
