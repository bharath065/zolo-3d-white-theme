import { HOLIDAY_PACKAGES } from '../data/packages.js';
import { TRAVEL_SERVICES } from '../data/agency.js';
import { DESTINATIONS } from '../data/destinations.js';
import { bindTiltCards, showToast } from './effects.js';
import { motionEngine } from './motion.js';

export function initPackageModal({ onBookPackage, onCustomizePackage, onOpenPackage }) {
  const overlay = document.getElementById('pkg-modal-overlay');
  const body = document.getElementById('pkg-modal-body');
  const closeBtn = document.getElementById('pkg-modal-close');

  function open(pkgId) {
    const pkg = HOLIDAY_PACKAGES.find((p) => p.id === pkgId);
    if (!pkg) return;

    const similar = HOLIDAY_PACKAGES.filter(
      (p) => p.id !== pkg.id && (p.category === pkg.category || p.scope === pkg.scope)
    ).slice(0, 3);

    body.innerHTML = `
      <div class="pkg-modal-hero">
        <img src="${pkg.heroImage || pkg.image}" alt="${pkg.title}" />
        <div class="pkg-modal-hero-shade"></div>
        <div class="pkg-modal-hero-content">
          <div class="dest-coords-pill">${pkg.scope.toUpperCase()} · ${pkg.category.toUpperCase()} · ${pkg.days}D / ${pkg.nights}N</div>
          <h2>${pkg.title}</h2>
          <p>${pkg.destination}, ${pkg.country} · ${pkg.hotelTier} · ${pkg.tripType} · Best: ${pkg.bestMonths}</p>
        </div>
      </div>

      <div class="pkg-modal-main">
        <div class="pkg-modal-summary-bar">
          <div><small>INDICATIVE STARTING PRICE</small><strong>${pkg.priceLabel} <span>/ traveler (sample)</span></strong></div>
          <div class="pkg-modal-ctas">
            <button class="primary-pill-btn" id="pm-book-btn" type="button">Book / Enquire</button>
            <button class="ghost-pill-btn" id="pm-custom-btn" type="button">Customize Package</button>
          </div>
        </div>

        <div class="pkg-detail-section">
          <h4>Highlights</h4>
          <div class="pkg-highlight-pills">
            ${pkg.highlights.map((h) => `<span>✦ ${h}</span>`).join('')}
          </div>
        </div>

        <div class="pkg-detail-section">
          <h4>Day-by-Day Itinerary Timeline</h4>
          <div class="timeline-vertical">
            ${pkg.itinerary.map((item, i) => `
              <details class="timeline-item" ${i === 0 ? 'open' : ''}>
                <summary>
                  <span class="tl-dot">${item.day}</span>
                  <strong>${item.title}</strong>
                  <span class="tl-chevron">▾</span>
                </summary>
                <p>${item.desc}</p>
              </details>
            `).join('')}
          </div>
        </div>

        <div class="pkg-inc-exc-grid">
          <div class="pkg-info-box">
            <h4>Inclusions</h4>
            <ul>${pkg.inclusions.map((x) => `<li>✓ ${x}</li>`).join('')}</ul>
          </div>
          <div class="pkg-info-box">
            <h4>Exclusions</h4>
            <ul>${pkg.exclusions.map((x) => `<li>− ${x}</li>`).join('')}</ul>
          </div>
          <div class="pkg-info-box">
            <h4>Optional Add-Ons</h4>
            <ul>${pkg.addons.map((x) => `<li>+ ${x}</li>`).join('')}</ul>
          </div>
        </div>

        <div class="pkg-info-note">
          <strong>Important Information:</strong> Indicative prices, availability, and cancellation policies are confirmed by our travel desk against live supplier rules before any reservation is finalized.
        </div>

        ${similar.length ? `
          <div class="pkg-detail-section">
            <h4>Similar Packages</h4>
            <div class="similar-pkg-grid">
              ${similar.map((s) => `
                <button type="button" class="similar-pkg-card tilt-3d" data-tilt="8" data-sim-id="${s.id}">
                  <img src="${s.image}" alt="${s.title}" loading="lazy" />
                  <div><strong>${s.title}</strong><span>${s.days}D/${s.nights}N · ${s.priceLabel}</span></div>
                </button>
              `).join('')}
            </div>
          </div>` : ''}
      </div>
    `;

    body.querySelector('#pm-book-btn').addEventListener('click', () => {
      close();
      onBookPackage?.(pkg);
    });
    body.querySelector('#pm-custom-btn').addEventListener('click', () => {
      close();
      onCustomizePackage?.(pkg);
    });
    body.querySelectorAll('[data-sim-id]').forEach((btn) => {
      btn.addEventListener('click', () => onOpenPackage?.(btn.dataset.simId));
    });

    body.scrollTop = 0;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    motionEngine.animateModalOpen(overlay.querySelector('.modal-sheet'));
    bindTiltCards(body);
  }

  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  return { open, close, isOpen: () => overlay.classList.contains('is-open') };
}

export function initServiceModal() {
  const overlay = document.getElementById('svc-modal-overlay');
  const body = document.getElementById('svc-modal-body');
  const closeBtn = document.getElementById('svc-modal-close');

  function open(serviceId) {
    const svc = TRAVEL_SERVICES.find((s) => s.id === serviceId) || TRAVEL_SERVICES[0];
    const isFlight = svc.id === 'flights';
    const isHotel = svc.id === 'hotels';

    body.innerHTML = `
      <div class="svc-modal-head">
        <div class="drawer-eyebrow">${svc.index} · ${svc.category.toUpperCase()}</div>
        <h3>${svc.icon} ${svc.name}</h3>
        <p>${svc.summary}</p>
        <p class="svc-modal-note">${svc.note}</p>
      </div>
      <form id="svc-enquiry-form" class="booking-form">
        ${isFlight ? `
          <div class="form-row-2">
            <label class="field"><span>Trip Type</span>
              <select name="tripType"><option>Round-Trip</option><option>One-Way</option><option>Multi-City</option></select>
            </label>
            <label class="field"><span>Cabin Preference</span>
              <select name="cabin"><option>Economy</option><option>Premium Economy</option><option>Business Class</option><option>First Class</option></select>
            </label>
            <label class="field"><span>From City / Airport</span><input name="from" required placeholder="e.g., Chennai (MAA)" /></label>
            <label class="field"><span>To City / Airport</span><input name="to" required placeholder="e.g., Paris (CDG)" /></label>
            <label class="field"><span>Departure Date</span><input name="depDate" type="date" required /></label>
            <label class="field"><span>Return Date</span><input name="retDate" type="date" /></label>
          </div>` : isHotel ? `
          <div class="form-row-2">
            <label class="field"><span>Destination</span><input name="dest" required placeholder="City or resort region" /></label>
            <label class="field"><span>Accommodation Style</span>
              <select name="hotelType"><option>Luxury 5-Star</option><option>Boutique Hotel</option><option>Beach / Lagoon Resort</option><option>Private Villa</option><option>Family Suite</option><option>Budget Smart Stay</option></select>
            </label>
            <label class="field"><span>Check-In</span><input name="checkIn" type="date" required /></label>
            <label class="field"><span>Check-Out</span><input name="checkOut" type="date" required /></label>
          </div>` : `
          <label class="field"><span>Destination / Route</span><input name="dest" required placeholder="e.g., Schengen Europe, Dubai, Domestic" /></label>`}
        <div class="form-row-2">
          <label class="field"><span>Full Name *</span><input name="name" required placeholder="Your name" /></label>
          <label class="field"><span>Email *</span><input name="email" type="email" required placeholder="you@domain.com" /></label>
        </div>
        <label class="field"><span>Details / Questions</span><textarea name="notes" rows="2" placeholder="Passengers, preferences, visa country, pickup times…"></textarea></label>
        <button class="primary-pill-btn full-width" type="submit">Send ${svc.name} Enquiry</button>
      </form>
      <div id="svc-confirm" class="svc-confirm" hidden>
        <div class="drawer-eyebrow">ENQUIRY PREPARED</div>
        <h4>Thank you — request logged locally</h4>
        <p>No live availability or fare was charged or reserved. Our desk responds after verifying live supplier options.</p>
        <button class="ghost-pill-btn" id="svc-done-btn" type="button">Close</button>
      </div>
    `;

    body.querySelector('#svc-enquiry-form').addEventListener('submit', (e) => {
      e.preventDefault();
      body.querySelector('#svc-enquiry-form').hidden = true;
      body.querySelector('#svc-confirm').hidden = false;
      showToast(`${svc.name} enquiry prepared`);
    });
    body.querySelector('#svc-done-btn').addEventListener('click', close);

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    motionEngine.animateModalOpen(overlay.querySelector('.modal-sheet'));
  }

  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  return { open, close, isOpen: () => overlay.classList.contains('is-open') };
}

export function initWishlistDrawer({ getWishlist, toggleWishlist, onOpenDestination, onOpenPackage }) {
  const backdrop = document.getElementById('wishlist-backdrop');
  const drawer = document.getElementById('wishlist-drawer');
  const closeBtn = document.getElementById('wishlist-close');
  const body = document.getElementById('wishlist-body');

  function render() {
    const items = getWishlist();
    if (!items.length) {
      body.innerHTML = `<div class="search-empty"><strong>Your wishlist is empty</strong><p>Tap the heart icon on any destination or holiday package to save it for planning.</p></div>`;
      return;
    }
    body.innerHTML = items.map((item) => {
      const data =
        item.type === 'pkg'
          ? HOLIDAY_PACKAGES.find((p) => p.id === item.id)
          : DESTINATIONS.find((d) => d.id === item.id);
      if (!data) return '';
      const img = item.type === 'pkg' ? data.image : data.cardImage;
      const title = item.type === 'pkg' ? data.title : data.name;
      const sub = item.type === 'pkg' ? `${data.days}D/${data.nights}N · ${data.priceLabel}` : `${data.country} · ${data.priceLabel}`;
      return `
        <div class="wishlist-row">
          <img src="${img}" alt="${title}" />
          <div class="wishlist-info">
            <strong>${title}</strong>
            <span>${sub}</span>
            <div class="wishlist-actions">
              <button type="button" class="link-btn" data-wl-open="${item.type}:${item.id}">Open →</button>
              <button type="button" class="link-btn link-btn--muted" data-wl-rm="${item.type}:${item.id}">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    body.querySelectorAll('[data-wl-open]').forEach((b) => {
      b.addEventListener('click', () => {
        const [type, id] = b.dataset.wlOpen.split(':');
        close();
        if (type === 'pkg') onOpenPackage?.(id);
        else onOpenDestination?.(id);
      });
    });
    body.querySelectorAll('[data-wl-rm]').forEach((b) => {
      b.addEventListener('click', () => {
        const [type, id] = b.dataset.wlRm.split(':');
        toggleWishlist(type, id);
        render();
      });
    });
  }

  function open() {
    render();
    backdrop.classList.add('is-open');
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function close() {
    backdrop.classList.remove('is-open');
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);

  return { open, close, refresh: render, isOpen: () => drawer.classList.contains('is-open') };
}
