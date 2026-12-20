import {
  MOCK_FLIGHTS,
  MOCK_HOTELS,
  MOCK_TRAINS,
  MOCK_BUSES,
  MOCK_CABS,
  MOCK_CRUISES,
  MOCK_ACTIVITIES,
} from '../data/ecosystem.js';
import { GROUP_DEPARTURES } from '../data/agency.js';
import { store } from '../core/store.js';
import { formatMoney } from '../data/i18n.js';
import { showToast } from '../ui/effects.js';

const TABS = [
  { id: 'flights', label: 'Flights' },
  { id: 'hotels', label: 'Hotels' },
  { id: 'villas', label: 'Villas & Stays' },
  { id: 'packages', label: 'Packages' },
  { id: 'trains', label: 'Trains' },
  { id: 'buses', label: 'Buses' },
  { id: 'cabs', label: 'Cabs' },
  { id: 'cruises', label: 'Cruises' },
  { id: 'activities', label: 'Activities' },
  { id: 'groups', label: 'Group Tours' },
];

export function initTravelSearch(container, { onSelectBooking, onOpenPackages, onOpenPackageModal }) {
  if (!container) return { setTab: () => {}, refresh: () => {} };

  const state = {
    tab: 'flights',
    tripType: 'Round-Trip',
    from: '',
    to: '',
    departDate: new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0],
    returnDate: new Date(Date.now() + 26 * 86400000).toISOString().split('T')[0],
    passengers: 2,
    rooms: 1,
    cabin: 'Economy',
    specialFare: 'Regular',
    sort: 'price-asc',
    nonStopOnly: false,
    hotelRefundableOnly: false,
    selectedBusId: MOCK_BUSES[0].id,
    selectedSeats: [],
    selectedBoarding: MOCK_BUSES[0].boarding[0],
    pnrInput: '',
    pnrResult: '',
  };

  function money(usd) {
    return formatMoney(usd, store.get().currency);
  }

  function render() {
    container.innerHTML = `
      <div class="demo-banner">
        <span>DEMO SEARCH</span>
        <p>Sample fares, seats, train status, and availability are illustrative local frontend data. No live supplier API is connected.</p>
      </div>

      <div class="category-scroll-chips" role="tablist" aria-label="Travel search categories">
        ${TABS.map((tb) => `<button type="button" class="filter-pill ${state.tab === tb.id ? 'active' : ''}" data-stab="${tb.id}">${tb.label}</button>`).join('')}
      </div>

      <div class="search-console-card">
        ${renderSearchForm()}
      </div>

      <div class="search-results-stage" id="ts-results">
        ${renderResults()}
      </div>
    `;

    bindEvents();
  }

  function renderSearchForm() {
    if (state.tab === 'flights') {
      return `
        <div class="filter-row" style="margin-bottom:14px;">
          ${['One-Way', 'Round-Trip', 'Multi-City'].map((t) => `<button type="button" class="filter-pill ${state.tripType === t ? 'active' : ''}" data-trip="${t}">${t}</button>`).join('')}
          ${['Regular', 'Student', 'Senior', 'Armed Forces'].map((f) => `<button type="button" class="filter-pill ${state.specialFare === f ? 'active' : ''}" data-sfare="${f}">${f} Fare</button>`).join('')}
        </div>
        <div class="filter-toolbar" style="margin-bottom:0;">
          <input class="toolbar-search" id="ts-from" placeholder="From (MAA, DEL, BLR…)" value="${state.from}" />
          <input class="toolbar-search" id="ts-to" placeholder="To (DXB, CDG, HND, MLE…)" value="${state.to}" />
          <input class="toolbar-select" id="ts-dep" type="date" value="${state.departDate}" />
          ${state.tripType !== 'One-Way' ? `<input class="toolbar-select" id="ts-ret" type="date" value="${state.returnDate}" />` : ''}
          <select class="toolbar-select" id="ts-pax">
            ${[1, 2, 3, 4, 6].map((n) => `<option value="${n}" ${Number(state.passengers) === n ? 'selected' : ''}>${n} Pax</option>`).join('')}
          </select>
          <select class="toolbar-select" id="ts-cabin">
            ${['Economy', 'Premium Economy', 'Business', 'First'].map((c) => `<option ${state.cabin === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
          <label class="inline-check"><input type="checkbox" id="ts-nonstop" ${state.nonStopOnly ? 'checked' : ''} /> Non-stop</label>
          <select class="toolbar-select" id="ts-sort">
            <option value="price-asc" ${state.sort === 'price-asc' ? 'selected' : ''}>Cheapest First</option>
            <option value="price-desc" ${state.sort === 'price-desc' ? 'selected' : ''}>Highest First</option>
          </select>
        </div>
      `;
    }
    if (state.tab === 'hotels' || state.tab === 'villas') {
      return `
        <div class="filter-toolbar" style="margin-bottom:0;">
          <input class="toolbar-search" id="ts-to" placeholder="City / Property (Paris, Santorini, Maldives, Bali…)" value="${state.to}" />
          <input class="toolbar-select" id="ts-dep" type="date" value="${state.departDate}" title="Check-In" />
          <input class="toolbar-select" id="ts-ret" type="date" value="${state.returnDate}" title="Check-Out" />
          <select class="toolbar-select" id="ts-rooms">${[1, 2, 3, 4].map((r) => `<option value="${r}" ${Number(state.rooms) === r ? 'selected' : ''}>${r} Room(s)</option>`).join('')}</select>
          <select class="toolbar-select" id="ts-pax">${[1, 2, 3, 4, 6].map((n) => `<option value="${n}" ${Number(state.passengers) === n ? 'selected' : ''}>${n} Guest(s)</option>`).join('')}</select>
          <label class="inline-check"><input type="checkbox" id="ts-refund" ${state.hotelRefundableOnly ? 'checked' : ''} /> Refundable Only</label>
          <select class="toolbar-select" id="ts-sort">
            <option value="price-asc" ${state.sort === 'price-asc' ? 'selected' : ''}>Price: Low → High</option>
            <option value="price-desc" ${state.sort === 'price-desc' ? 'selected' : ''}>Price: High → Low</option>
          </select>
        </div>
      `;
    }
    if (state.tab === 'trains') {
      return `
        <div class="filter-toolbar" style="margin-bottom:10px;">
          <input class="toolbar-search" id="ts-from" placeholder="From station / city" value="${state.from}" />
          <input class="toolbar-search" id="ts-to" placeholder="To station / city" value="${state.to}" />
          <input class="toolbar-select" id="ts-dep" type="date" value="${state.departDate}" />
          <select class="toolbar-select" id="ts-pax">${[1, 2, 3, 4, 6].map((n) => `<option value="${n}" ${Number(state.passengers) === n ? 'selected' : ''}>${n} Pax</option>`).join('')}</select>
        </div>
        <div class="filter-toolbar" style="margin-bottom:0;background:#f2fbfa;border-color:rgba(13,143,131,0.28);">
          <input class="toolbar-search" id="ts-pnr" placeholder="Check PNR / Running Status (Simulated, e.g. 4219856201)" value="${state.pnrInput}" />
          <button type="button" class="primary-pill-btn" id="ts-pnr-btn" style="height:40px;">Check Status</button>
          ${state.pnrResult ? `<span class="pnr-readout">${state.pnrResult}</span>` : ''}
        </div>
      `;
    }
    if (state.tab === 'buses') {
      return `
        <div class="filter-toolbar" style="margin-bottom:0;">
          <input class="toolbar-search" id="ts-from" placeholder="From city (Chennai, Delhi, Bengaluru)" value="${state.from}" />
          <input class="toolbar-search" id="ts-to" placeholder="To city (Bengaluru, Manali, Munnar)" value="${state.to}" />
          <input class="toolbar-select" id="ts-dep" type="date" value="${state.departDate}" />
          <select class="toolbar-select" id="ts-pax">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${Number(state.passengers) === n ? 'selected' : ''}>${n} Seat(s)</option>`).join('')}</select>
        </div>
      `;
    }
    return `
      <div class="filter-toolbar" style="margin-bottom:0;">
        <input class="toolbar-search" id="ts-to" placeholder="Search destination, port, or activity…" value="${state.to}" />
        <input class="toolbar-select" id="ts-dep" type="date" value="${state.departDate}" />
        <select class="toolbar-select" id="ts-pax">${[1, 2, 3, 4, 6].map((n) => `<option value="${n}" ${Number(state.passengers) === n ? 'selected' : ''}>${n} Traveler(s)</option>`).join('')}</select>
        <button type="button" class="ghost-pill-btn" id="ts-reset-btn" style="height:40px;">Reset</button>
      </div>
    `;
  }

  function renderResults() {
    const qTo = state.to.toLowerCase();
    const qFrom = state.from.toLowerCase();

    if (state.tab === 'flights') {
      let list = MOCK_FLIGHTS.filter((f) => {
        if (qFrom && !`${f.from} ${f.airline}`.toLowerCase().includes(qFrom)) return false;
        if (qTo && !`${f.to} ${f.airline}`.toLowerCase().includes(qTo)) return false;
        if (state.nonStopOnly && f.stops !== 'Non-stop') return false;
        return true;
      });
      list.sort((a, b) => (state.sort === 'price-desc' ? b.priceUSD - a.priceUSD : a.priceUSD - b.priceUSD));
      if (!list.length) return `<div class="search-empty"><strong>No matching sample flights</strong><p>Clear filters to browse sample domestic &amp; international routes.</p></div>`;
      return `
        <div class="ts-list">
          ${list.map((f) => {
            const fareMult = state.specialFare === 'Student' ? 0.92 : state.specialFare === 'Senior' ? 0.94 : 1;
            const unitUSD = Math.round(f.priceUSD * fareMult);
            const totalUSD = unitUSD * Number(state.passengers);
            return `
              <article class="ts-row-card">
                <div class="ts-row-main">
                  <span class="ts-badge">${f.airline} · ${f.code} · ${state.specialFare}</span>
                  <div class="ts-flight-times">
                    <div><strong>${f.depart}</strong><small>${f.from}</small></div>
                    <div class="ts-duration"><span>${f.duration}</span><small>${f.stops}</small></div>
                    <div><strong>${f.arrive}</strong><small>${f.to}</small></div>
                  </div>
                  <span class="ts-sub">Baggage: ${f.baggage} · Cabin: ${state.cabin}</span>
                </div>
                <div class="ts-row-action">
                  <div class="ts-price"><strong>${money(unitUSD)}</strong><small>/ pax · ${money(totalUSD)} est.</small></div>
                  <button type="button" class="primary-pill-btn" data-book-flight="${f.id}">Select Flight</button>
                  <button type="button" class="link-btn" data-alert="${f.from}-${f.to}">Track Price Alert (Demo)</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (state.tab === 'hotels' || state.tab === 'villas') {
      const nights = Math.max(1, Math.round((new Date(state.returnDate) - new Date(state.departDate)) / 86400000) || 3);
      let list = MOCK_HOTELS.filter((h) => {
        if (state.tab === 'villas' && !['Villa', 'Homestay', 'Resort'].includes(h.type)) return false;
        if (qTo && !`${h.name} ${h.city} ${h.type}`.toLowerCase().includes(qTo)) return false;
        if (state.hotelRefundableOnly && !h.refundable) return false;
        return true;
      });
      list.sort((a, b) => (state.sort === 'price-desc' ? b.priceUSD - a.priceUSD : a.priceUSD - b.priceUSD));
      if (!list.length) return `<div class="search-empty"><strong>No matching properties</strong><p>Adjust your search term or refundable filter.</p></div>`;
      return `
        <div class="cards-grid-3d">
          ${list.map((h) => {
            const totalUSD = h.priceUSD * nights * Number(state.rooms);
            return `
              <article class="dest-card-3d tilt-3d" data-tilt="7">
                <div class="dest-card-media">
                  <img src="${h.image}" alt="${h.name}" loading="lazy" />
                  <span class="dest-card-code">${'★'.repeat(h.stars)} ${h.type}</span>
                  <span class="dest-card-rating">★ ${h.rating} (${h.reviews})</span>
                  <span class="dest-card-scope">${h.refundable ? 'Refundable' : 'Non-Refundable'}</span>
                </div>
                <div class="dest-card-body">
                  <div class="dest-card-title-row"><h3 style="font-size:25px;">${h.name}</h3><span>${money(h.priceUSD)}/nt</span></div>
                  <p>${h.city} · ${h.roomType} · ${h.amenities.join(', ')}</p>
                  <p class="ts-note-inline">${nights} night(s) × ${state.rooms} room(s) = <strong>${money(totalUSD)}</strong></p>
                  <div class="dest-card-actions">
                    <button type="button" class="card-btn card-btn--primary" data-book-hotel="${h.id}:flex">Refundable (${money(Math.round(totalUSD * 1.08))})</button>
                    <button type="button" class="card-btn card-btn--ghost" data-book-hotel="${h.id}:saver">Saver (${money(totalUSD)})</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (state.tab === 'packages') {
      const pkgs = store.get().packages.filter((p) => !qTo || `${p.title} ${p.destination} ${p.category}`.toLowerCase().includes(qTo));
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <span class="result-meta-bar">${pkgs.length} sample holiday packages</span>
          <button type="button" class="link-pill" id="ts-open-all-pkgs">Open Full Package Explorer →</button>
        </div>
        <div class="cards-grid-3d">
          ${pkgs.slice(0, 6).map((p) => `
            <article class="dest-card-3d tilt-3d" data-tilt="7">
              <div class="dest-card-media"><img src="${p.image}" alt="${p.title}" loading="lazy" /><span class="dest-card-code">${p.days}D/${p.nights}N</span></div>
              <div class="dest-card-body">
                <div class="dest-card-title-row"><h3 style="font-size:24px;">${p.title}</h3><span>${money(p.price)}</span></div>
                <p>${p.destination}, ${p.country} · ${p.category}</p>
                <div class="dest-card-actions">
                  <button type="button" class="card-btn card-btn--primary" data-open-pkg="${p.id}">View Details</button>
                  <button type="button" class="card-btn card-btn--ghost" data-book-pkg="${p.id}">Book (Demo)</button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }

    if (state.tab === 'trains') {
      const list = MOCK_TRAINS.filter((t) => (!qFrom || t.from.toLowerCase().includes(qFrom)) && (!qTo || t.to.toLowerCase().includes(qTo)));
      return `
        <div class="ts-list">
          ${list.map((t) => `
            <article class="ts-row-card">
              <div class="ts-row-main">
                <span class="ts-badge">#${t.number} · ${t.name}</span>
                <div class="ts-flight-times">
                  <div><strong>${t.depart}</strong><small>${t.from}</small></div>
                  <div class="ts-duration"><span>${t.duration}</span><small>${t.status}</small></div>
                  <div><strong>${t.arrive}</strong><small>${t.to}</small></div>
                </div>
              </div>
              <div class="ts-row-action">
                <div class="ts-class-btns">
                  ${Object.entries(t.classes).map(([cls, usd]) => `<button type="button" class="filter-pill" data-book-train="${t.id}:${cls}:${usd}">${cls} · ${money(usd)}</button>`).join('')}
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }

    if (state.tab === 'buses') {
      const activeBus = MOCK_BUSES.find((b) => b.id === state.selectedBusId) || MOCK_BUSES[0];
      const seats = ['1A', '1B', '1C', '2A', '2B', '2C', '3A', '3B', '3C', '4A', '4B', '4C', '5A', '5B', '5C', '6A', '6B', '6C'];
      return `
        <div class="ts-list" style="margin-bottom:20px;">
          ${MOCK_BUSES.map((b) => `
            <article class="ts-row-card ${b.id === activeBus.id ? 'is-selected-card' : ''}">
              <div class="ts-row-main">
                <span class="ts-badge">${b.operator} · ★ ${b.rating}</span>
                <div class="ts-flight-times">
                  <div><strong>${b.depart}</strong><small>${b.from}</small></div>
                  <div class="ts-duration"><span>${b.duration}</span><small>${b.type}</small></div>
                  <div><strong>${b.arrive}</strong><small>${b.to}</small></div>
                </div>
                <span class="ts-sub">${b.amenities.join(' · ')}</span>
              </div>
              <div class="ts-row-action">
                <div class="ts-price"><strong>${money(b.priceUSD)}</strong><small>/ seat</small></div>
                <button type="button" class="ghost-pill-btn" data-pick-bus="${b.id}" style="height:38px;">${b.id === activeBus.id ? 'Selected ↓' : 'Select Seats'}</button>
              </div>
            </article>
          `).join('')}
        </div>
        <div class="seat-map-panel">
          <div>
            <h4>Interactive Seat Map — ${activeBus.operator}</h4>
            <p class="ts-sub">Click available seats to carry them directly into the 4-stage booking review.</p>
            <div class="seat-grid">
              ${seats.map((s) => {
                const booked = activeBus.bookedSeats.includes(s);
                const chosen = state.selectedSeats.includes(s);
                return `<button type="button" class="seat-btn ${booked ? 'is-booked' : ''} ${chosen ? 'is-chosen' : ''}" ${booked ? 'disabled' : ''} data-seat="${s}">${s}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="seat-summary-box">
            <label class="field"><span>Boarding Point</span>
              <select id="ts-boarding">${activeBus.boarding.map((pt) => `<option ${state.selectedBoarding === pt ? 'selected' : ''}>${pt}</option>`).join('')}</select>
            </label>
            <p style="margin:12px 0;">Seats: <strong>${state.selectedSeats.join(', ') || 'None yet'}</strong></p>
            <p style="margin:0 0 14px;">Estimated Total: <strong>${money(activeBus.priceUSD * Math.max(1, state.selectedSeats.length))}</strong></p>
            <button type="button" class="primary-pill-btn full-width" id="ts-book-bus-btn" ${state.selectedSeats.length ? '' : 'disabled'}>Continue With Selected Seats</button>
          </div>
        </div>
      `;
    }

    if (state.tab === 'cabs') {
      return `
        <div class="cards-grid-3d">
          ${MOCK_CABS.map((c) => `
            <article class="service-card-3d tilt-3d" data-tilt="7">
              <span class="section-index">${c.type}</span>
              <h3>${c.category}</h3>
              <p>${c.model} · ${c.bags}</p>
              <ul>${c.features.map((f) => `<li>✦ ${f}</li>`).join('')}</ul>
              <div class="ts-price" style="text-align:left;"><strong>${money(c.priceUSD)}</strong><small> est. base transfer</small></div>
              <button type="button" class="primary-pill-btn full-width" data-book-cab="${c.id}">Book Cab (Demo)</button>
            </article>
          `).join('')}
        </div>
      `;
    }

    if (state.tab === 'cruises') {
      const list = MOCK_CRUISES.filter((c) => !qTo || `${c.name} ${c.port} ${c.itinerary}`.toLowerCase().includes(qTo));
      return `
        <div class="cards-grid-3d">
          ${list.map((c) => `
            <article class="dest-card-3d tilt-3d" data-tilt="7">
              <div class="dest-card-media"><img src="${c.image}" alt="${c.name}" loading="lazy" /><span class="dest-card-code">${c.duration}</span><span class="dest-card-scope">${c.port}</span></div>
              <div class="dest-card-body">
                <h3 style="font-size:26px;margin:0;font-family:var(--font-display);font-weight:400;">${c.name}</h3>
                <p>${c.itinerary}</p>
                <p style="font-size:11.5px;color:var(--accent);">${c.activities.join(' · ')}</p>
                <div class="dest-card-actions dest-card-actions--wrap">
                  ${Object.entries(c.cabins).slice(0, 2).map(([cab, usd]) => `<button type="button" class="card-btn card-btn--primary card-btn--mini" data-book-cruise="${c.id}:${cab}:${usd}">${cab} (${money(usd)})</button>`).join('')}
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }

    if (state.tab === 'activities') {
      const list = MOCK_ACTIVITIES.filter((a) => !qTo || `${a.title} ${a.city} ${a.type}`.toLowerCase().includes(qTo));
      return `
        <div class="cards-grid-3d">
          ${list.map((a) => `
            <article class="dest-card-3d tilt-3d" data-tilt="7">
              <div class="dest-card-media"><img src="${a.image}" alt="${a.title}" loading="lazy" /><span class="dest-card-code">${a.type}</span><span class="dest-card-rating">★ ${a.rating}</span></div>
              <div class="dest-card-body">
                <div class="dest-card-title-row"><h3 style="font-size:23px;">${a.title}</h3><span>${money(a.priceUSD)}</span></div>
                <p>${a.city} · ${a.duration}</p>
                <button type="button" class="primary-pill-btn full-width" style="height:38px;" data-book-act="${a.id}">Reserve Activity (Demo)</button>
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }

    // Group Tours
    return `
      <div class="cards-grid-3d">
        ${GROUP_DEPARTURES.map((g) => `
          <article class="dest-card-3d tilt-3d" data-tilt="7">
            <div class="dest-card-media"><img src="${g.image}" alt="${g.title}" loading="lazy" /><span class="dest-card-code">${g.returnWindow}</span><span class="dest-card-scope">${g.type}</span></div>
            <div class="dest-card-body">
              <div class="dest-card-title-row"><h3 style="font-size:24px;">${g.title}</h3><span>${g.priceLabel}</span></div>
              <p>${g.destinations} · ${g.departureWindow}</p>
              <button type="button" class="primary-pill-btn full-width" style="height:38px;" data-book-grp="${g.id}">Book Group Seat (Demo)</button>
            </div>
          </article>
        `).join('')}
      </div>
    `;
  }

  function bindEvents() {
    container.querySelectorAll('[data-stab]').forEach((b) =>
      b.addEventListener('click', () => { state.tab = b.dataset.stab; render(); })
    );
    container.querySelectorAll('[data-trip]').forEach((b) =>
      b.addEventListener('click', () => { state.tripType = b.dataset.trip; render(); })
    );
    container.querySelectorAll('[data-sfare]').forEach((b) =>
      b.addEventListener('click', () => { state.specialFare = b.dataset.sfare; render(); })
    );

    const bindVal = (id, key, rerender = true) => {
      const el = container.querySelector(`#${id}`);
      if (!el) return;
      el.addEventListener(el.type === 'checkbox' ? 'change' : el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', () => {
        state[key] = el.type === 'checkbox' ? el.checked : el.value;
        if (rerender) render();
      });
    };
    bindVal('ts-from', 'from', false);
    bindVal('ts-to', 'to', false);
    // Debounce live search re-render only on results div so focus never drops
    ['ts-from', 'ts-to'].forEach((id) => {
      container.querySelector(`#${id}`)?.addEventListener('input', () => {
        const res = container.querySelector('#ts-results');
        if (res) {
          res.innerHTML = renderResults();
          bindResultButtons();
        }
      });
    });
    bindVal('ts-dep', 'departDate');
    bindVal('ts-ret', 'returnDate');
    bindVal('ts-pax', 'passengers');
    bindVal('ts-rooms', 'rooms');
    bindVal('ts-cabin', 'cabin');
    bindVal('ts-sort', 'sort');
    bindVal('ts-nonstop', 'nonStopOnly');
    bindVal('ts-refund', 'hotelRefundableOnly');

    container.querySelector('#ts-reset-btn')?.addEventListener('click', () => {
      state.from = ''; state.to = ''; render();
    });
    container.querySelector('#ts-pnr-btn')?.addEventListener('click', () => {
      const val = container.querySelector('#ts-pnr')?.value.trim() || '4219856201';
      state.pnrInput = val;
      state.pnrResult = `Simulated PNR ${val}: CNF / Coach B4 (Demo only — not live rail status)`;
      render();
    });

    bindResultButtons();
  }

  function bindResultButtons() {
    container.querySelectorAll('[data-alert]').forEach((b) =>
      b.addEventListener('click', () => {
        store.update((s) => s.priceAlerts.push({ route: b.dataset.alert, createdAt: new Date().toISOString() }));
        showToast(`Simulated price alert saved for ${b.dataset.alert}`);
      })
    );
    container.querySelectorAll('[data-book-flight]').forEach((b) =>
      b.addEventListener('click', () => {
        const f = MOCK_FLIGHTS.find((x) => x.id === b.dataset.bookFlight);
        const mult = state.specialFare === 'Student' ? 0.92 : state.specialFare === 'Senior' ? 0.94 : 1;
        const unit = Math.round(f.priceUSD * mult);
        onSelectBooking?.({
          serviceType: 'Flight',
          title: `${f.airline} ${f.code} (${state.cabin})`,
          destination: f.to,
          route: `${f.from} → ${f.to}`,
          departDate: state.departDate,
          returnDate: state.tripType === 'One-Way' ? '' : state.returnDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Adult(s) · ${state.cabin} · ${state.specialFare}`,
          baseAmount: unit * Number(state.passengers),
          taxes: Math.round(unit * Number(state.passengers) * 0.14),
          rateType: `${f.fareType} / ${state.specialFare}`,
          category: 'Flights',
        });
      })
    );
    container.querySelectorAll('[data-book-hotel]').forEach((b) =>
      b.addEventListener('click', () => {
        const [id, tier] = b.dataset.bookHotel.split(':');
        const h = MOCK_HOTELS.find((x) => x.id === id);
        const nights = Math.max(1, Math.round((new Date(state.returnDate) - new Date(state.departDate)) / 86400000) || 3);
        const base = Math.round(h.priceUSD * nights * Number(state.rooms) * (tier === 'flex' ? 1.08 : 1));
        onSelectBooking?.({
          serviceType: state.tab === 'villas' ? 'Villa / Homestay' : 'Hotel Stay',
          title: `${h.name} — ${h.roomType}`,
          destination: h.city,
          route: `${h.city} · ${nights}N × ${state.rooms} Rm`,
          departDate: state.departDate,
          returnDate: state.returnDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Guest(s) · ${state.rooms} Room(s)`,
          baseAmount: base,
          taxes: Math.round(base * 0.12),
          rateType: tier === 'flex' ? 'Refundable Flexible Rate' : 'Non-Refundable Saver Rate',
          category: 'Hotels',
        });
      })
    );
    container.querySelectorAll('[data-open-pkg]').forEach((b) =>
      b.addEventListener('click', () => onOpenPackageModal?.(b.dataset.openPkg))
    );
    container.querySelectorAll('[data-book-pkg]').forEach((b) =>
      b.addEventListener('click', () => {
        const p = store.get().packages.find((x) => x.id === b.dataset.bookPkg);
        if (!p) return;
        onSelectBooking?.({
          serviceType: 'Holiday Package',
          title: p.title,
          destination: p.destination,
          route: `${p.destination}, ${p.country} (${p.days}D/${p.nights}N)`,
          departDate: state.departDate,
          returnDate: state.returnDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Traveler(s)`,
          baseAmount: p.price * Number(state.passengers),
          taxes: Math.round(p.price * Number(state.passengers) * 0.05),
          rateType: p.hotelTier,
          category: p.scope,
        });
      })
    );
    container.querySelector('#ts-open-all-pkgs')?.addEventListener('click', () => onOpenPackages?.());
    container.querySelectorAll('[data-book-train]').forEach((b) =>
      b.addEventListener('click', () => {
        const [id, cls, usdStr] = b.dataset.bookTrain.split(':');
        const t = MOCK_TRAINS.find((x) => x.id === id);
        const base = Number(usdStr) * Number(state.passengers);
        onSelectBooking?.({
          serviceType: 'Train',
          title: `${t.name} (${cls})`,
          destination: t.to,
          route: `${t.from} → ${t.to}`,
          departDate: state.departDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Pax · Class ${cls}`,
          baseAmount: base,
          taxes: Math.round(base * 0.05),
          category: 'Domestic',
        });
      })
    );
    container.querySelectorAll('[data-pick-bus]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedBusId = b.dataset.pickBus;
        state.selectedSeats = [];
        const bus = MOCK_BUSES.find((x) => x.id === state.selectedBusId);
        state.selectedBoarding = bus.boarding[0];
        render();
      })
    );
    container.querySelectorAll('[data-seat]').forEach((b) =>
      b.addEventListener('click', () => {
        const seat = b.dataset.seat;
        state.selectedSeats = state.selectedSeats.includes(seat)
          ? state.selectedSeats.filter((x) => x !== seat)
          : [...state.selectedSeats, seat];
        render();
      })
    );
    container.querySelector('#ts-boarding')?.addEventListener('change', (e) => {
      state.selectedBoarding = e.target.value;
    });
    container.querySelector('#ts-book-bus-btn')?.addEventListener('click', () => {
      const bus = MOCK_BUSES.find((x) => x.id === state.selectedBusId);
      const base = bus.priceUSD * state.selectedSeats.length;
      onSelectBooking?.({
        serviceType: 'Bus',
        title: `${bus.operator} (${bus.type})`,
        destination: bus.to,
        route: `${bus.from} → ${bus.to}`,
        departDate: state.departDate,
        passengers: state.selectedSeats.length,
        partySummary: `${state.selectedSeats.length} Seat(s): ${state.selectedSeats.join(', ')}`,
        seatSelection: state.selectedSeats.join(', '),
        boardingPoint: state.selectedBoarding,
        baseAmount: base,
        taxes: Math.round(base * 0.05),
        category: 'Domestic',
      });
    });
    container.querySelectorAll('[data-book-cab]').forEach((b) =>
      b.addEventListener('click', () => {
        const c = MOCK_CABS.find((x) => x.id === b.dataset.bookCab);
        onSelectBooking?.({
          serviceType: 'Cab Transfer',
          title: `${c.category} — ${c.model}`,
          destination: state.to || 'City / Airport',
          route: `${state.from || 'Pickup'} → ${state.to || 'Drop'}`,
          departDate: state.departDate,
          passengers: Number(state.passengers),
          partySummary: `${c.category} (${c.type})`,
          baseAmount: c.priceUSD,
          taxes: Math.round(c.priceUSD * 0.05),
          category: 'Domestic',
        });
      })
    );
    container.querySelectorAll('[data-book-cruise]').forEach((b) =>
      b.addEventListener('click', () => {
        const [id, cab, usdStr] = b.dataset.bookCruise.split(':');
        const c = MOCK_CRUISES.find((x) => x.id === id);
        const base = Number(usdStr) * Number(state.passengers);
        onSelectBooking?.({
          serviceType: 'Cruise',
          title: `${c.name} — ${cab}`,
          destination: c.port,
          route: c.itinerary,
          departDate: state.departDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Guest(s) · ${cab} Cabin`,
          baseAmount: base,
          taxes: Math.round(base * 0.08),
          category: 'Cruise',
        });
      })
    );
    container.querySelectorAll('[data-book-act]').forEach((b) =>
      b.addEventListener('click', () => {
        const a = MOCK_ACTIVITIES.find((x) => x.id === b.dataset.bookAct);
        const base = a.priceUSD * Number(state.passengers);
        onSelectBooking?.({
          serviceType: 'Activity / Tour',
          title: a.title,
          destination: a.city,
          route: `${a.city} · ${a.duration}`,
          departDate: state.departDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Guest(s)`,
          baseAmount: base,
          taxes: Math.round(base * 0.05),
          category: 'International',
        });
      })
    );
    container.querySelectorAll('[data-book-grp]').forEach((b) =>
      b.addEventListener('click', () => {
        const g = GROUP_DEPARTURES.find((x) => x.id === b.dataset.bookGrp);
        const num = Number(String(g.priceLabel).replace(/[^0-9]/g, '')) || 1500;
        onSelectBooking?.({
          serviceType: 'Group Tour',
          title: g.title,
          destination: g.destinations,
          route: `${g.destinations} (${g.returnWindow})`,
          departDate: state.departDate,
          passengers: Number(state.passengers),
          partySummary: `${state.passengers} Guest(s) · ${g.type}`,
          baseAmount: num * Number(state.passengers),
          taxes: Math.round(num * Number(state.passengers) * 0.05),
          category: 'Group',
        });
      })
    );
  }

  render();
  return {
    setTab: (tab) => { state.tab = tab; render(); },
    refresh: render,
  };
}
