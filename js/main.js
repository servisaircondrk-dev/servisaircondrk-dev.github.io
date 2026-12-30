import {
  BUSINESS,
  COVERAGE_AREAS,
  FAQS,
  FEATURED_FOUR,
  GALLERY_CATEGORIES,
  PREMISE_TYPES,
  PRICING_ITEMS,
  QUICK_OFFERINGS,
  SERVICE_CATEGORIES,
  SERVICES,
  TESTIMONIALS,
  WHY_CHOOSE_US,
  WORK_GALLERY,
} from './data.js?v=15';
import {
  buildBookingMessage,
  buildWhatsappUrl,
  calculateEstimate,
} from './calculator.js?v=15';
import {
  DEFAULT_CONTENT,
  formatMalaysiaDateTime,
  isSafeImageUrl,
  loadLiveContent,
  resolveOperatingStatus,
} from './cms.js?v=15';

let activeContent = DEFAULT_CONTENT;
let clockInterval = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const CHECK_ICON = `<svg class="check-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

/**
 * Medallion SVG bulatan faset biru ais + geometri bulatan bertindih navy & cyan
 * diinspirasikan terus daripada contoh reka bentuk pilihan pengguna.
 */
function buildFacetMedallionSvg(variant) {
  const facetBase = `
    <circle cx="62" cy="62" r="58" fill="#d8f3fd" />
    <path d="M62 62 L21 21 A58 58 0 0 1 103 21 Z" fill="#c2ecfb" />
    <path d="M62 62 L103 21 A58 58 0 0 1 103 103 Z" fill="#e8f8fe" />
    <path d="M62 62 L103 103 A58 58 0 0 1 21 103 Z" fill="#cff0fc" />
    <path d="M62 62 L21 103 A58 58 0 0 1 21 21 Z" fill="#def5fd" />
  `;

  if (variant === 'one') {
    // Aircond Kereta: Electric Blue + Midnight Navy
    return `
      <svg viewBox="0 0 124 124" width="124" height="124" aria-hidden="true">
        ${facetBase}
        <circle cx="52" cy="64" r="19" fill="none" stroke="#0099ff" stroke-width="2.6" />
        <circle cx="38" cy="79" r="5" fill="#0099ff" />
        <circle cx="67" cy="48" r="3.5" fill="#00bfff" />
        <circle cx="71" cy="60" r="18" fill="#0a1e3f" />
        <g transform="translate(71 60)" stroke="#7ce0fc" stroke-width="2" stroke-linecap="round">
          <line x1="0" y1="-7.5" x2="0" y2="7.5" />
          <line x1="-6.5" y1="-3.7" x2="6.5" y2="3.7" />
          <line x1="-6.5" y1="3.7" x2="6.5" y2="-3.7" />
          <circle cx="0" cy="0" r="1.6" fill="#ffffff" stroke="none" />
        </g>
      </svg>
    `;
  }

  if (variant === 'two') {
    // Aircond Rumah: Electric Blue + Crimson Red highlight + Midnight Navy
    return `
      <svg viewBox="0 0 124 124" width="124" height="124" aria-hidden="true">
        ${facetBase}
        <circle cx="62" cy="48" r="18" fill="none" stroke="#0099ff" stroke-width="2.6" />
        <circle cx="48" cy="36" r="5" fill="#e11d2e" />
        <circle cx="79" cy="44" r="3.5" fill="#00bfff" />
        <circle cx="62" cy="72" r="18" fill="#0a1e3f" />
        <g transform="translate(62 72)" fill="none" stroke="#7ce0fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="-8.5" y="-6" width="17" height="8" rx="2.5" />
          <line x1="-5" y1="5" x2="-3" y2="8" />
          <line x1="0" y1="5" x2="0" y2="8.5" />
          <line x1="5" y1="5" x2="3" y2="8" />
        </g>
      </svg>
    `;
  }

  if (variant === 'three') {
    // Repair Automotif: Electric Blue + Midnight Navy
    return `
      <svg viewBox="0 0 124 124" width="124" height="124" aria-hidden="true">
        ${facetBase}
        <circle cx="70" cy="68" r="17" fill="none" stroke="#0099ff" stroke-width="2.6" />
        <circle cx="84" cy="74" r="6" fill="#0084ff" />
        <circle cx="52" cy="56" r="18" fill="#0a1e3f" />
        <g transform="translate(52 56)" fill="none" stroke="#7ce0fc" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5.5-5.5a5 5 0 0 0-7 0l-1 1 2 2 1-1a2 2 0 0 1 2.8 0l2.2-2z" />
          <path d="M-7 6l6-6" />
          <circle cx="-6" cy="5" r="1.3" fill="#ffffff" stroke="none" />
        </g>
      </svg>
    `;
  }

  // Aksesori Kereta: Electric Blue + Crimson Red highlight + Midnight Navy
  return `
    <svg viewBox="0 0 124 124" width="124" height="124" aria-hidden="true">
      ${facetBase}
      <circle cx="69" cy="54" r="18" fill="none" stroke="#0099ff" stroke-width="2.6" />
      <circle cx="82" cy="40" r="4.8" fill="#e11d2e" />
      <circle cx="79" cy="71" r="4.5" fill="#00bfff" />
      <circle cx="51" cy="66" r="19" fill="#0a1e3f" />
      <g transform="translate(51 66)" fill="none" stroke="#7ce0fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="0 -8 2.4 -2.6 8.2 -2 3.8 2 5.1 7.6 0 4.6 -5.1 7.6 -3.8 2 -8.2 -2 -2.4 -2.6" />
      </g>
    </svg>
  `;
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2600);
}

function updateLiveClockAndStatus() {
  const showSeconds = activeContent.clock?.showSeconds !== false;
  const clockBar = document.getElementById('liveClockBar');
  if (clockBar) {
    clockBar.hidden = activeContent.clock?.enabled === false;
  }

  const dt = formatMalaysiaDateTime(new Date(), { showSeconds });
  const dateEl = document.getElementById('liveDateText');
  const timeEl = document.getElementById('liveTimeText');
  if (dateEl) dateEl.textContent = dt.dateText;
  if (timeEl) timeEl.textContent = dt.timeText;

  const status = resolveOperatingStatus(activeContent.operating);
  const stateAttr = status.isOpen ? 'open' : 'closed';

  document.querySelectorAll('[data-status-pill]').forEach((pill) => {
    pill.dataset.status = stateAttr;
    const textEl = pill.querySelector('[data-status-text]');
    if (textEl) textEl.textContent = status.label;
    pill.setAttribute('title', status.detail);
  });

  const noteEl = document.getElementById('liveOperatingNote');
  if (noteEl) {
    if (status.note) {
      noteEl.textContent = status.note;
      noteEl.hidden = false;
    } else {
      noteEl.textContent = '';
      noteEl.hidden = true;
    }
  }

  const detailEl = document.getElementById('contactStatusDetail');
  if (detailEl) {
    detailEl.textContent = `${status.label} · ${status.detail}`;
    detailEl.dataset.status = stateAttr;
  }

  const hoursText =
    String(activeContent.operating?.hoursDisplay || BUSINESS.hoursDisplay).trim() ||
    BUSINESS.hoursDisplay;
  const contactHoursEl = document.getElementById('contactHoursDisplay');
  if (contactHoursEl) {
    contactHoursEl.textContent = hoursText;
  }
  const liveHoursSummaryEl = document.getElementById('liveHoursSummary');
  if (liveHoursSummaryEl) {
    liveHoursSummaryEl.textContent = hoursText;
  }
}

function applyHeroContent() {
  const hero = activeContent.hero || DEFAULT_CONTENT.hero;
  const l1 = document.getElementById('heroLine1');
  const l2 = document.getElementById('heroLine2');
  const l3 = document.getElementById('heroLine3');
  const sub = document.getElementById('heroSubline');
  if (l1 && hero.line1) l1.textContent = hero.line1;
  if (l2 && hero.line2) l2.textContent = hero.line2;
  if (l3 && hero.line3) l3.textContent = hero.line3;
  if (sub && hero.subline) sub.textContent = hero.subline;
}

let activeLightboxItems = [];
let activeLightboxIndex = 0;

function showLightboxItem(index) {
  const modal = document.getElementById('promoLightbox');
  const img = document.getElementById('lightboxImg');
  const title = document.getElementById('lightboxTitle');
  const sub = document.getElementById('lightboxSub');
  const waBtn = document.getElementById('lightboxWaBtn');
  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');
  if (!modal || !img || !activeLightboxItems.length) return;

  activeLightboxIndex =
    (index + activeLightboxItems.length) % activeLightboxItems.length;
  const item = activeLightboxItems[activeLightboxIndex];

  img.src = isSafeImageUrl(item.imageUrl) ? item.imageUrl : './assets/promo-kereta.svg';
  img.alt = item.title || 'Paparan Gambar';
  if (title) title.textContent = item.title || '';
  if (sub) sub.textContent = item.subText || '';
  if (waBtn) {
    waBtn.href = buildWhatsappUrl(item.whatsappText);
    waBtn.textContent = item.ctaLabel || 'TANYA DI WHATSAPP';
  }

  const showNav = activeLightboxItems.length > 1;
  if (prevBtn) prevBtn.hidden = !showNav;
  if (nextBtn) nextBtn.hidden = !showNav;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function openPromoLightbox(promo) {
  if (!promo) return;
  activeLightboxItems = [
    {
      imageUrl: promo.imageUrl,
      title: promo.title || '',
      subText: [promo.priceTag, promo.validUntil].filter(Boolean).join(' · '),
      whatsappText:
        promo.whatsappText ||
        `Salam RK Aircond Service, saya nak tanya mengenai promosi: ${promo.title}`,
      ctaLabel: 'TEBUS DI WHATSAPP',
    },
  ];
  showLightboxItem(0);
}

function closePromoLightbox() {
  const modal = document.getElementById('promoLightbox');
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

function setupPromoLightbox() {
  document.getElementById('closeLightboxBtn')?.addEventListener('click', closePromoLightbox);
  document.getElementById('lightboxPrevBtn')?.addEventListener('click', () => {
    showLightboxItem(activeLightboxIndex - 1);
  });
  document.getElementById('lightboxNextBtn')?.addEventListener('click', () => {
    showLightboxItem(activeLightboxIndex + 1);
  });
  document.querySelectorAll('[data-close-lightbox]').forEach((el) => {
    el.addEventListener('click', closePromoLightbox);
  });
  document.addEventListener('keydown', (e) => {
    const modal = document.getElementById('promoLightbox');
    if (!modal || modal.hidden) return;
    if (e.key === 'Escape') closePromoLightbox();
    if (e.key === 'ArrowLeft' && activeLightboxItems.length > 1) {
      showLightboxItem(activeLightboxIndex - 1);
    }
    if (e.key === 'ArrowRight' && activeLightboxItems.length > 1) {
      showLightboxItem(activeLightboxIndex + 1);
    }
  });
}

let activeGalleryCategory = 'semua';

function renderGalleryTabs() {
  const container = document.getElementById('galleryTabs');
  if (!container) return;

  container.innerHTML = GALLERY_CATEGORIES.map((cat) => {
    const count =
      cat.id === 'semua'
        ? WORK_GALLERY.length
        : WORK_GALLERY.filter((g) => g.category === cat.id).length;
    return `
      <button
        type="button"
        class="tab-chip ${cat.id === activeGalleryCategory ? 'active' : ''}"
        data-gallery-cat="${escapeHtml(cat.id)}"
        aria-pressed="${cat.id === activeGalleryCategory ? 'true' : 'false'}"
      >
        ${escapeHtml(cat.label)}<span class="tab-count">${count}</span>
      </button>
    `;
  }).join('');

  container.querySelectorAll('[data-gallery-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGalleryCategory = btn.dataset.galleryCat || 'semua';
      renderGalleryTabs();
      renderGallery();
    });
  });
}

function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;

  const items =
    activeGalleryCategory === 'semua'
      ? WORK_GALLERY
      : WORK_GALLERY.filter((g) => g.category === activeGalleryCategory);

  grid.innerHTML = items
    .map(
      (item, idx) => `
        <button type="button" class="gallery-card" data-gallery-idx="${idx}" aria-label="Besarkan gambar ${escapeHtml(item.title)}">
          <div class="gallery-media">
            <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" class="gallery-img" loading="lazy" decoding="async" />
            <span class="gallery-cat-badge cat-${escapeHtml(item.category)}">${escapeHtml(item.categoryLabel)}</span>
          </div>
          <div class="gallery-body">
            <strong>${escapeHtml(item.title)}</strong>
            <span>${escapeHtml(item.caption)}</span>
          </div>
        </button>
      `
    )
    .join('');

  grid.querySelectorAll('[data-gallery-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number.parseInt(btn.dataset.galleryIdx || '0', 10);
      activeLightboxItems = items.map((g) => ({
        imageUrl: g.imageUrl,
        title: g.title,
        subText: `${g.categoryLabel} · ${g.caption}`,
        whatsappText: `Salam RK Aircond Service, saya nak tanya mengenai servis: ${g.title} (${g.categoryLabel}).`,
        ctaLabel: 'TANYA SERVIS INI DI WHATSAPP',
      }));
      showLightboxItem(idx);
    });
  });
}

function renderPromos() {
  const section = document.getElementById('promosi');
  const grid = document.getElementById('promoGrid');
  if (!section || !grid) return;

  const activePromos = (activeContent.promos || []).filter((p) => p && p.active !== false);
  if (!activePromos.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;

  grid.innerHTML = activePromos
    .map((p, idx) => {
      const safeImg = isSafeImageUrl(p.imageUrl) ? p.imageUrl : './assets/promo-kereta.svg';
      const waUrl = buildWhatsappUrl(
        p.whatsappText || `Salam RK Aircond Service, saya nak tebus promosi: ${p.title}`
      );
      return `
        <article class="promo-card">
          <button type="button" class="promo-media" data-open-promo="${idx}" aria-label="Besarkan poster ${escapeHtml(p.title)}">
            <img src="${escapeHtml(safeImg)}" alt="${escapeHtml(p.title)}" class="promo-img" loading="lazy" />
            ${p.badge ? `<span class="promo-badge-float">${escapeHtml(p.badge)}</span>` : ''}
            <span class="promo-zoom-hint">Klik untuk besar</span>
          </button>
          <div class="promo-body">
            <div class="promo-top-meta">
              ${p.priceTag ? `<span class="promo-price-tag">${escapeHtml(p.priceTag)}</span>` : ''}
              ${p.validUntil ? `<span class="promo-valid">${escapeHtml(p.validUntil)}</span>` : ''}
            </div>
            <h3>${escapeHtml(p.title)}</h3>
            ${p.subtitle ? `<p>${escapeHtml(p.subtitle)}</p>` : ''}
            <a class="btn btn-pill-wa btn-sm btn-block" href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">
              TEBUS PROMO DI WHATSAPP
            </a>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-open-promo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number.parseInt(btn.dataset.openPromo || '0', 10);
      openPromoLightbox(activePromos[idx]);
    });
  });
}

function renderInfoSection() {
  const section = document.getElementById('info-pengguna');
  const banner = document.getElementById('infoAnnouncementCard');
  const grid = document.getElementById('infoCardsGrid');
  if (!section || !banner || !grid) return;

  const info = activeContent.infoSection || DEFAULT_CONTENT.infoSection;
  if (info.enabled === false) {
    section.hidden = true;
    return;
  }
  section.hidden = false;

  const badgeEl = document.getElementById('infoSectionBadge');
  const boldEl = document.getElementById('infoHeadingBold');
  const lightEl = document.getElementById('infoHeadingLight');
  if (badgeEl) badgeEl.textContent = info.badge || 'INFO PENGGUNA';
  if (boldEl) boldEl.textContent = info.headingBold || 'INFO';
  if (lightEl) lightEl.textContent = info.headingLight || 'PENGGUNA';

  banner.innerHTML = `
    <div class="info-banner-icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
      </svg>
    </div>
    <div class="info-banner-content">
      <h3>${escapeHtml(info.announcementTitle || 'Makluman Terkini')}</h3>
      <p>${escapeHtml(info.announcementBody || '')}</p>
      ${info.updatedLabel ? `<span class="info-updated">${escapeHtml(info.updatedLabel)}</span>` : ''}
    </div>
  `;

  const cards = Array.isArray(info.cards) ? info.cards : [];
  grid.innerHTML = cards
    .map(
      (c) => `
        <article class="info-user-card">
          ${c.tag ? `<span class="info-user-tag">${escapeHtml(c.tag)}</span>` : ''}
          <h4>${escapeHtml(c.title)}</h4>
          <p>${escapeHtml(c.text)}</p>
        </article>
      `
    )
    .join('');
}

function renderFeaturedFour() {
  const container = document.getElementById('featuredServicesGrid');
  if (!container) return;

  container.innerHTML = FEATURED_FOUR.map(
    (item) => `
      <article class="featured-item">
        <div class="medallion-wrap">
          ${buildFacetMedallionSvg(item.iconVariant)}
        </div>
        <h3><strong>${escapeHtml(item.titleBold)}</strong> <span>${escapeHtml(item.titleLight)}</span></h3>
        <p>${escapeHtml(item.desc)}</p>
        <div class="featured-price">${escapeHtml(item.priceHint)}</div>
        <button type="button" class="btn btn-pill-outline" data-featured-select="${escapeHtml(item.pricingId)}">
          KIRA HARGA
        </button>
      </article>
    `
  ).join('');

  container.querySelectorAll('[data-featured-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectServiceAndScroll(btn.dataset.featuredSelect);
    });
  });
}

function renderQuickOfferings() {
  const container = document.getElementById('quickOfferings');
  if (!container) return;
  container.innerHTML = QUICK_OFFERINGS.map(
    (item) => `
      <div class="offering-chip">
        <span class="offering-dot" aria-hidden="true"></span>
        <span class="offering-label">${escapeHtml(item.label)}</span>
        <span class="offering-tag">${escapeHtml(item.tag)}</span>
      </div>
    `
  ).join('');
}

function renderWhyChooseUs() {
  const container = document.getElementById('whyChooseGrid');
  if (!container) return;
  container.innerHTML = WHY_CHOOSE_US.map(
    (item) => `
      <article class="why-card">
        <span class="why-number">${escapeHtml(item.number)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.desc)}</p>
        ${
          item.points.length
            ? `<ul class="check-list compact">${item.points.map((pt) => `<li>${CHECK_ICON}<span>${escapeHtml(pt)}</span></li>`).join('')}</ul>`
            : ''
        }
      </article>
    `
  ).join('');
}

let activeCategory = 'semua';

function renderServiceTabs() {
  const container = document.getElementById('serviceTabs');
  if (!container) return;
  container.innerHTML = SERVICE_CATEGORIES.map(
    (cat) => `
      <button
        type="button"
        class="tab-chip ${cat.id === activeCategory ? 'active' : ''}"
        data-category="${escapeHtml(cat.id)}"
        aria-pressed="${cat.id === activeCategory ? 'true' : 'false'}"
      >
        ${escapeHtml(cat.label)}
      </button>
    `
  ).join('');

  container.querySelectorAll('[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.category || 'semua';
      renderServiceTabs();
      renderServices();
    });
  });
}

function renderServices() {
  const container = document.getElementById('servicesGrid');
  if (!container) return;

  const filtered =
    activeCategory === 'semua'
      ? SERVICES
      : SERVICES.filter((svc) => svc.category === activeCategory);

  container.innerHTML = filtered
    .map(
      (svc) => `
        <article class="service-card">
          <div class="service-card-top">
            <span class="service-badge">${escapeHtml(svc.badge)}</span>
            <span class="service-price">${escapeHtml(svc.priceRange)}</span>
          </div>
          <h3>${escapeHtml(svc.title)}</h3>
          <p class="service-summary">${escapeHtml(svc.summary)}</p>
          <p class="includes-label">${escapeHtml(svc.includesTitle)}</p>
          <ul class="check-list">
            ${svc.includes.map((line) => `<li>${CHECK_ICON}<span>${escapeHtml(line)}</span></li>`).join('')}
          </ul>
          <div class="service-card-footer">
            <button type="button" class="btn btn-pill-outline btn-sm" data-select-service="${escapeHtml(svc.pricingId)}">
              Kira Anggaran &amp; Tempah
            </button>
          </div>
        </article>
      `
    )
    .join('');

  container.querySelectorAll('[data-select-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectServiceAndScroll(btn.dataset.selectService);
    });
  });
}

function renderPricing() {
  const container = document.getElementById('pricingGrid');
  if (!container) return;

  container.innerHTML = PRICING_ITEMS.map(
    (item) => `
      <article class="price-card ${item.popular ? 'popular' : ''}">
        ${item.popular ? '<span class="popular-pill">Popular</span>' : ''}
        <h3>${escapeHtml(item.name)}</h3>
        <div class="price-amount">
          <span>${escapeHtml(item.priceText)}</span>
          <small>${escapeHtml(item.unitText)}</small>
        </div>
        <p>${escapeHtml(item.note)}</p>
        <button type="button" class="btn ${item.popular ? 'btn-cyan' : 'btn-pill-outline'} btn-sm btn-block" data-pick-price="${escapeHtml(item.id)}">
          Pilih Servis Ini
        </button>
      </article>
    `
  ).join('');

  container.querySelectorAll('[data-pick-price]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectServiceAndScroll(btn.dataset.pickPrice);
    });
  });
}

function renderCoverage() {
  const container = document.getElementById('coverageGrid');
  if (!container) return;

  container.innerHTML = COVERAGE_AREAS.map(
    (area) => `
      <button type="button" class="area-chip" data-pick-area="${escapeHtml(area)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        <span>${escapeHtml(area)}</span>
      </button>
    `
  ).join('');

  container.querySelectorAll('[data-pick-area]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const area = btn.dataset.pickArea;
      const areaSelect = document.getElementById('calcArea');
      if (areaSelect && area) {
        areaSelect.value = area;
        updateCalculator();
        scrollToCalculator();
        showToast(`Kawasan dipilih: ${area}`);
      }
    });
  });
}

function renderTestimonials() {
  const container = document.getElementById('testimonialsGrid');
  if (!container) return;

  const starSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;

  container.innerHTML = TESTIMONIALS.map(
    (t) => `
      <article class="testimonial-card">
        <div class="stars" aria-label="${t.rating} daripada 5 bintang">${starSvg.repeat(t.rating)}</div>
        <blockquote>“${escapeHtml(t.quote)}”</blockquote>
        <div class="testimonial-author">
          <div class="author-avatar" aria-hidden="true">${escapeHtml(t.name.split(' ').slice(-1)[0][0] || 'P')}</div>
          <div>
            <strong>${escapeHtml(t.name)}</strong>
            <span>${escapeHtml(t.location)} · ${escapeHtml(t.service)}</span>
          </div>
        </div>
      </article>
    `
  ).join('');
}

function renderFaqs() {
  const container = document.getElementById('faqList');
  if (!container) return;

  container.innerHTML = FAQS.map(
    (item, idx) => `
      <div class="faq-item ${idx === 0 ? 'open' : ''}">
        <button
          type="button"
          class="faq-trigger"
          aria-expanded="${idx === 0 ? 'true' : 'false'}"
          aria-controls="faq-panel-${idx}"
          id="faq-btn-${idx}"
        >
          <span>${escapeHtml(item.q)}</span>
          <svg class="faq-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </button>
        <div
          class="faq-panel"
          id="faq-panel-${idx}"
          role="region"
          aria-labelledby="faq-btn-${idx}"
          ${idx === 0 ? '' : 'hidden'}
        >
          <p>${escapeHtml(item.a)}</p>
        </div>
      </div>
    `
  ).join('');

  container.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const parent = btn.closest('.faq-item');
      const panelId = btn.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      const isExpanded = btn.getAttribute('aria-expanded') === 'true';

      btn.setAttribute('aria-expanded', isExpanded ? 'false' : 'true');
      parent?.classList.toggle('open', !isExpanded);
      if (panel) panel.hidden = isExpanded;
    });
  });
}

function populateCalculatorOptions() {
  const serviceSelect = document.getElementById('calcService');
  const premiseSelect = document.getElementById('calcPremise');
  const areaSelect = document.getElementById('calcArea');

  if (serviceSelect) {
    serviceSelect.innerHTML = PRICING_ITEMS.map(
      (item) => `<option value="${escapeHtml(item.id)}" ${item.id === 'chemical' ? 'selected' : ''}>${escapeHtml(item.name)} (${escapeHtml(item.priceText)})</option>`
    ).join('');
  }

  if (premiseSelect) {
    premiseSelect.innerHTML = PREMISE_TYPES.map(
      (type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`
    ).join('');
  }

  if (areaSelect) {
    areaSelect.innerHTML = COVERAGE_AREAS.map(
      (area) => `<option value="${escapeHtml(area)}">${escapeHtml(area)}</option>`
    ).join('');
  }
}

let latestWhatsappMessage = '';

function updateCalculator() {
  const serviceId = document.getElementById('calcService')?.value || 'chemical';
  const qtyInput = document.getElementById('calcQty');
  const qty = qtyInput ? qtyInput.value : 1;
  const premiseType = document.getElementById('calcPremise')?.value || PREMISE_TYPES[0];
  const area = document.getElementById('calcArea')?.value || COVERAGE_AREAS[0];
  const customerName = document.getElementById('calcName')?.value || '';
  const notes = document.getElementById('calcNotes')?.value || '';

  const estimate = calculateEstimate({ serviceId, quantity: qty });
  const message = buildBookingMessage({
    serviceId,
    quantity: estimate.quantity,
    premiseType,
    area,
    customerName,
    notes,
  });
  latestWhatsappMessage = message;

  const resultPriceEl = document.getElementById('estimateTotal');
  const resultNoteEl = document.getElementById('estimateNote');
  const previewEl = document.getElementById('messagePreview');
  const sendBtn = document.getElementById('sendWhatsappBtn');
  const qtyDisplay = document.getElementById('calcQtyDisplay');

  if (qtyInput && Number.parseInt(qtyInput.value, 10) !== estimate.quantity) {
    qtyInput.value = String(estimate.quantity);
  }
  if (qtyDisplay) {
    qtyDisplay.textContent = `${estimate.quantity} ${estimate.unitName}`;
  }
  if (resultPriceEl) resultPriceEl.textContent = estimate.formattedRange;
  if (resultNoteEl) resultNoteEl.textContent = estimate.note;
  if (previewEl) previewEl.textContent = message;
  if (sendBtn) sendBtn.href = buildWhatsappUrl(message);
}

function scrollToCalculator() {
  const el = document.getElementById('kalkulator');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function selectServiceAndScroll(serviceId) {
  const select = document.getElementById('calcService');
  if (select && serviceId) {
    select.value = serviceId;
    updateCalculator();
    scrollToCalculator();
    const selectedLabel = select.options[select.selectedIndex]?.text || 'Servis dipilih';
    showToast(`Dipilih: ${selectedLabel.split('(')[0].trim()}`);
  }
}

function setupCalculatorEvents() {
  const inputs = ['calcService', 'calcQty', 'calcPremise', 'calcArea', 'calcName', 'calcNotes'];
  inputs.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', updateCalculator);
    el.addEventListener('change', updateCalculator);
  });

  const qtyMinus = document.getElementById('qtyMinus');
  const qtyPlus = document.getElementById('qtyPlus');
  const qtyInput = document.getElementById('calcQty');

  if (qtyMinus && qtyInput) {
    qtyMinus.addEventListener('click', () => {
      const next = Math.max(1, (Number.parseInt(qtyInput.value, 10) || 1) - 1);
      qtyInput.value = String(next);
      updateCalculator();
    });
  }

  if (qtyPlus && qtyInput) {
    qtyPlus.addEventListener('click', () => {
      const next = Math.min(20, (Number.parseInt(qtyInput.value, 10) || 1) + 1);
      qtyInput.value = String(next);
      updateCalculator();
    });
  }

  const copyBtn = document.getElementById('copyMessageBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(latestWhatsappMessage);
        showToast('Mesej tempahan berjaya disalin!');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = latestWhatsappMessage;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Mesej tempahan berjaya disalin!');
      }
    });
  }

  const copyPhoneBtn = document.getElementById('copyPhoneBtn');
  if (copyPhoneBtn) {
    copyPhoneBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(BUSINESS.phoneDisplay);
        showToast(`Nombor ${BUSINESS.phoneDisplay} disalin!`);
      } catch {
        showToast(`No. Tel: ${BUSINESS.phoneDisplay}`);
      }
    });
  }
}

function setupMobileMenu() {
  const toggleBtn = document.getElementById('menuToggle');
  const drawer = document.getElementById('mobileDrawer');
  if (!toggleBtn || !drawer) return;

  const setOpen = (isOpen) => {
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    drawer.classList.toggle('open', isOpen);
    drawer.hidden = !isOpen;
  };

  toggleBtn.addEventListener('click', () => {
    const currentlyOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
    setOpen(!currentlyOpen);
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });
}

function bindStaticBusinessLinks() {
  const defaultWaUrl = buildWhatsappUrl(BUSINESS.defaultWhatsappText);
  document.querySelectorAll('[data-wa-default]').forEach((el) => {
    el.setAttribute('href', defaultWaUrl);
  });
  document.querySelectorAll('[data-tel-link]').forEach((el) => {
    el.setAttribute('href', `tel:${BUSINESS.phoneRaw}`);
  });
  document.querySelectorAll('[data-maps-link]').forEach((el) => {
    el.setAttribute('href', BUSINESS.mapsUrl);
  });
}

function safeRun(label, fn) {
  try {
    fn();
  } catch (err) {
    console.error(`[RK] Ralat semasa ${label}:`, err);
  }
}

async function init() {
  // Hentikan timer fallback inline dan hidupkan jam rasmi serta-merta
  if (window.__rkFallbackClockTimer) {
    clearInterval(window.__rkFallbackClockTimer);
    window.__rkFallbackClockTimer = null;
  }
  safeRun('updateLiveClockAndStatus', updateLiveClockAndStatus);
  if (clockInterval) clearInterval(clockInterval);
  clockInterval = setInterval(() => safeRun('clockTick', updateLiveClockAndStatus), 1000);

  safeRun('renderFeaturedFour', renderFeaturedFour);
  safeRun('renderQuickOfferings', renderQuickOfferings);
  safeRun('renderWhyChooseUs', renderWhyChooseUs);
  safeRun('renderServiceTabs', renderServiceTabs);
  safeRun('renderServices', renderServices);
  safeRun('renderGalleryTabs', renderGalleryTabs);
  safeRun('renderGallery', renderGallery);
  safeRun('renderPricing', renderPricing);
  safeRun('renderCoverage', renderCoverage);
  safeRun('renderTestimonials', renderTestimonials);
  safeRun('renderFaqs', renderFaqs);
  safeRun('populateCalculatorOptions', populateCalculatorOptions);
  safeRun('setupCalculatorEvents', setupCalculatorEvents);
  safeRun('updateCalculator', updateCalculator);
  safeRun('setupMobileMenu', setupMobileMenu);
  safeRun('setupPromoLightbox', setupPromoLightbox);
  safeRun('bindStaticBusinessLinks', bindStaticBusinessLinks);

  // Muat kandungan lalai dahulu supaya poster & info segera terpapar
  safeRun('renderPromos', renderPromos);
  safeRun('renderInfoSection', renderInfoSection);

  // Muat kandungan live daripada content.json / pratonton owner
  const { content, hasLocalPreview } = await loadLiveContent();
  activeContent = content;
  const previewBanner = document.getElementById('ownerPreviewBanner');
  if (previewBanner) previewBanner.hidden = !hasLocalPreview;

  safeRun('applyHeroContent', applyHeroContent);
  safeRun('renderPromos', renderPromos);
  safeRun('renderInfoSection', renderInfoSection);
  safeRun('updateLiveClockAndStatus', updateLiveClockAndStatus);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
