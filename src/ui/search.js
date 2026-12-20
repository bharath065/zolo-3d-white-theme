import { DESTINATIONS, EXPERIENCES } from '../data/destinations.js';
import { HOLIDAY_PACKAGES } from '../data/packages.js';
import { TRAVEL_SERVICES, GROUP_DEPARTURES } from '../data/agency.js';
import { motionEngine } from './motion.js';

const RECENT_KEY = 'zolo_recent_searches_v1';

function loadRecent() {
  try {
    const arr = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(arr) ? arr.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecent(q) {
  if (!q) return;
  const list = [q, ...loadRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function initGlobalSearch({ onOpenDestination, onOpenPackage, onOpenService, onOpenGroup }) {
  const overlay = document.getElementById('search-overlay');
  const input = document.getElementById('global-search-input');
  const clearBtn = document.getElementById('search-clear-btn');
  const closeBtn = document.getElementById('search-close-btn');
  const resultsEl = document.getElementById('search-results');

  function open() {
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    motionEngine.animateModalOpen(overlay.querySelector('.search-panel'));
    render(input.value.trim());
    setTimeout(() => input.focus(), 100);
  }

  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function render(rawQuery) {
    const q = rawQuery.toLowerCase();
    clearBtn.hidden = !q;

    if (!q) {
      const recent = loadRecent();
      resultsEl.innerHTML = `
        ${recent.length ? `
          <div class="search-group">
            <div class="search-group-label">Recent Searches</div>
            <div class="search-chips">
              ${recent.map((r) => `<button class="filter-pill" data-recent="${r.replace(/"/g, '&quot;')}" type="button">${r}</button>`).join('')}
            </div>
          </div>` : ''}
        <div class="search-group">
          <div class="search-group-label">Popular Explorations</div>
          <div class="search-chips">
            ${['Paris', 'Maldives', 'Kashmir', 'Jaipur', 'Honeymoon', 'Visa', 'Cruise', 'Tokyo'].map(
              (s) => `<button class="filter-pill" data-recent="${s}" type="button">${s}</button>`
            ).join('')}
          </div>
        </div>
        <div class="search-group">
          <div class="search-group-label">Quick Jump — Featured Spots</div>
          <div class="search-list">
            ${DESTINATIONS.slice(0, 6).map((d) => `
              <button class="search-item" data-type="dest" data-id="${d.id}" type="button">
                <img src="${d.cardImage}" alt="${d.name}" loading="lazy" />
                <div class="search-item-info">
                  <strong>${d.name}</strong>
                  <span>${d.country} · ${d.region} · ${d.scope}</span>
                </div>
                <span class="search-item-price">${d.priceLabel}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      bindResultEvents(rawQuery);
      return;
    }

    const destMatches = DESTINATIONS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.scope.toLowerCase().includes(q) ||
        d.styles.some((s) => s.toLowerCase().includes(q))
    ).slice(0, 6);

    const pkgMatches = HOLIDAY_PACKAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.destination.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    ).slice(0, 5);

    const svcMatches = TRAVEL_SERVICES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q)
    ).slice(0, 4);

    const grpMatches = GROUP_DEPARTURES.filter(
      (g) => g.title.toLowerCase().includes(q) || g.destinations.toLowerCase().includes(q) || g.type.toLowerCase().includes(q)
    ).slice(0, 3);

    const expMatches = EXPERIENCES.filter(
      (e) => e.title.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q)
    ).slice(0, 3);

    const total = destMatches.length + pkgMatches.length + svcMatches.length + grpMatches.length + expMatches.length;

    if (total === 0) {
      resultsEl.innerHTML = `
        <div class="search-empty">
          <strong>No matches for "${rawQuery.replace(/</g, '&lt;')}"</strong>
          <p>Try searching a city (Paris, Tokyo, Kashmir), travel style (Honeymoon, Family, Luxury), or service (Visa, Cruise, Flight).</p>
        </div>
      `;
      return;
    }

    let html = '';
    if (destMatches.length) {
      html += `<div class="search-group"><div class="search-group-label">Destinations (${destMatches.length})</div><div class="search-list">
        ${destMatches.map((d) => `
          <button class="search-item" data-type="dest" data-id="${d.id}" type="button">
            <img src="${d.cardImage}" alt="${d.name}" />
            <div class="search-item-info"><strong>${d.name}</strong><span>${d.country} · ${d.scope} · ${d.region}</span></div>
            <span class="search-item-price">${d.priceLabel}</span>
          </button>`).join('')}
      </div></div>`;
    }
    if (pkgMatches.length) {
      html += `<div class="search-group"><div class="search-group-label">Holiday Packages (${pkgMatches.length})</div><div class="search-list">
        ${pkgMatches.map((p) => `
          <button class="search-item" data-type="pkg" data-id="${p.id}" type="button">
            <img src="${p.image}" alt="${p.title}" />
            <div class="search-item-info"><strong>${p.title}</strong><span>${p.days}D/${p.nights}N · ${p.category} · ${p.tripType}</span></div>
            <span class="search-item-price">${p.priceLabel}</span>
          </button>`).join('')}
      </div></div>`;
    }
    if (grpMatches.length) {
      html += `<div class="search-group"><div class="search-group-label">Group Departures (${grpMatches.length})</div><div class="search-list">
        ${grpMatches.map((g) => `
          <button class="search-item" data-type="grp" data-id="${g.id}" type="button">
            <img src="${g.image}" alt="${g.title}" />
            <div class="search-item-info"><strong>${g.title}</strong><span>${g.destinations} · ${g.departureWindow}</span></div>
            <span class="search-item-price">${g.priceLabel}</span>
          </button>`).join('')}
      </div></div>`;
    }
    if (svcMatches.length) {
      html += `<div class="search-group"><div class="search-group-label">Travel Services (${svcMatches.length})</div><div class="search-list">
        ${svcMatches.map((s) => `
          <button class="search-item" data-type="svc" data-id="${s.id}" type="button">
            <div class="search-item-icon">${s.icon}</div>
            <div class="search-item-info"><strong>${s.name}</strong><span>${s.category}</span></div>
            <span class="search-item-price">Enquire →</span>
          </button>`).join('')}
      </div></div>`;
    }
    if (expMatches.length) {
      html += `<div class="search-group"><div class="search-group-label">Experiences (${expMatches.length})</div><div class="search-list">
        ${expMatches.map((e) => `
          <button class="search-item" data-type="dest" data-id="${e.destinationId}" type="button">
            <img src="${e.image}" alt="${e.title}" />
            <div class="search-item-info"><strong>${e.title}</strong><span>${e.tag}</span></div>
            <span class="search-item-price">Explore →</span>
          </button>`).join('')}
      </div></div>`;
    }

    resultsEl.innerHTML = html;
    bindResultEvents(rawQuery);
  }

  function bindResultEvents(currentQuery) {
    resultsEl.querySelectorAll('[data-recent]').forEach((btn) => {
      btn.addEventListener('click', () => {
        input.value = btn.dataset.recent;
        render(input.value.trim());
        input.focus();
      });
    });
    resultsEl.querySelectorAll('.search-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (currentQuery) saveRecent(currentQuery);
        const { type, id } = btn.dataset;
        close();
        if (type === 'dest') onOpenDestination?.(id);
        else if (type === 'pkg') onOpenPackage?.(id);
        else if (type === 'svc') onOpenService?.(id);
        else if (type === 'grp') onOpenGroup?.(id);
      });
    });
  }

  input.addEventListener('input', () => render(input.value.trim()));
  clearBtn.addEventListener('click', () => {
    input.value = '';
    render('');
    input.focus();
  });
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  return { open, close, isOpen: () => overlay.classList.contains('is-open') };
}
