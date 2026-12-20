import './styles/main.css';
import './styles/agency.css';
import './styles/ecosystem.css';
import gsap from 'gsap';

import { SITE_CONFIG } from './data/config.js';
import { preloadAndDecodeImage } from './data/media.js';
import { store } from './core/store.js';
import { navigate, getCurrentPath, onRouteChange, matchRoute } from './core/router.js';
import { applyDomTranslations, formatMoney } from './data/i18n.js';
import { ALL_SERVICES_CATALOGUE } from './data/ecosystem.js';
import { initTravelSearch } from './views/travelSearch.js';
import { initBookingFlow } from './views/bookingFlow.js';
import { renderVisaView, renderForexView, renderOffersView, renderBlogView, renderLegalView } from './views/extras.js';
import { renderAuthView, renderCustomerDashboard } from './views/account.js';
import { renderB2BLogin, renderB2BPortal } from './views/b2b.js';
import { renderAdminPortal } from './views/admin.js';
import {
  CORE_DESTINATIONS,
  DESTINATIONS,
  EXPERIENCES,
  GLOBAL_STATS,
} from './data/destinations.js';
import {
  PACKAGES,
  PACKAGE_CATEGORIES,
  HOLIDAY_PACKAGES,
  findPackagesForDestination,
} from './data/packages.js';
import {
  TRAVEL_SERVICES,
  GROUP_DEPARTURES,
  SPECIAL_COLLECTIONS,
  TRAVEL_JOURNAL,
  FAQS,
  SAMPLE_REVIEWS,
  WHY_CHOOSE_ZOLO,
} from './data/agency.js';

import { ZoloGlobeEngine, formatCoords } from './globe.js';
import {
  prefersReducedMotion,
  bindTiltCards,
  initOrbitalCursor,
  showToast,
  loadWishlist,
  saveWishlist,
} from './ui/effects.js';
import { initBookingDrawer } from './ui/booking.js';
import { initGlobalSearch } from './ui/search.js';
import { initTripPlanner } from './ui/planner.js';
import { initPackageModal, initServiceModal, initWishlistDrawer } from './ui/modals.js';
import { motionEngine } from './ui/motion.js';

// ================= DOM REFERENCES =================
const body = document.body;
const preloader = document.getElementById('preloader');
const preloaderValue = document.getElementById('preloader-value');
const floatingLogo = document.getElementById('floating-logo');
const portalIrisRing = document.getElementById('portal-iris-ring');
const webglFallback = document.getElementById('webgl-fallback');

const railList = document.getElementById('rail-list');
const portalCard = document.getElementById('portal-card');
const portalNumber = document.getElementById('portal-number');
const portalName = document.getElementById('portal-name');
const portalImg = document.getElementById('portal-img');
const portalCoords = document.getElementById('portal-coords');
const portalPrice = document.getElementById('portal-price');

const heroEyebrow = document.getElementById('hero-eyebrow');
const heroTitle = document.getElementById('hero-title');
const heroSubtitle = document.getElementById('hero-subtitle');
const heroFacts = document.getElementById('hero-facts');

const toggleRotateBtn = document.getElementById('toggle-rotate-btn');
const rotateLabel = document.getElementById('rotate-label');
const resetOrbitBtn = document.getElementById('reset-orbit-btn');
const exploreAllBtn = document.getElementById('explore-all-btn');
const openDiscoverChip = document.getElementById('open-discover-chip');

const navPills = document.querySelectorAll('.nav-pill');
const menuToggle = document.getElementById('menu-toggle');
const mobileMenu = document.getElementById('mobile-menu');
const mobileLinks = document.querySelectorAll('.mobile-link');
const mobileBookBtn = document.getElementById('mobile-book-btn');

const destView = document.getElementById('destination-view');
const destScroll = document.getElementById('dest-scroll');
const destBackdropWrap = document.getElementById('dest-backdrop-wrap');
const backdropA = document.getElementById('dest-backdrop-a');
const backdropB = document.getElementById('dest-backdrop-b');
const destCoordsPill = document.getElementById('dest-coords-pill');
const destHeroTitle = document.getElementById('dest-hero-title');
const destHeroTagline = document.getElementById('dest-hero-tagline');
const destFrameImg = document.getElementById('dest-frame-img');
const destFrameCode = document.getElementById('dest-frame-code');
const destFrameWeather = document.getElementById('dest-frame-weather');
const destFacts = document.getElementById('dest-facts');
const destCounter = document.getElementById('dest-counter');
const destNextTitle = document.getElementById('dest-next-title');
const destNextImg = document.getElementById('dest-next-img');
const destNextPortal = document.getElementById('dest-next-portal');
const backOrbitBtn = document.getElementById('back-orbit-btn');
const destPrevBtn = document.getElementById('dest-prev-btn');
const destNextBtn = document.getElementById('dest-next-btn');
const destBookBtn = document.getElementById('dest-book-btn');
const destWishlistBtn = document.getElementById('dest-wishlist-btn');
const destPinBtn = document.getElementById('dest-pin-btn');

const panelViews = document.querySelectorAll('.panel-view');
const panelScroll = document.getElementById('panel-scroll');
const wishlistBadge = document.getElementById('wishlist-badge');

// ================= STATE =================
let currentMode = 'orbit'; // 'orbit' | 'destination' | 'panel'
let activeDestIndex = 0;
let activeBackdropLayer = 'a';
let isTransitioning = false;
let irisTimeline = null;
let autoRotate = true;
let preloadDone = false;
let loadProgress = 0;
let wishlist = loadWishlist();

const destFilterState = {
  scope: 'All',
  search: '',
  region: 'All',
  style: 'All',
  budget: 'All',
  sort: 'featured',
};

const pkgFilterState = {
  category: 'All',
  search: '',
  scope: 'All',
  budget: 'All',
  duration: 'All',
  type: 'All',
  sort: 'recommended',
};

const defaultFacts = [
  ['3D Hotspots', '10 Flagship Globe Beacons'],
  ['Full Catalogue', '20 Domestic & Global Spots'],
  ['Packages', '16 Tours · 15 Categories'],
  ['Agency Desks', 'Flights · Stays · Visa · MICE'],
];

// ================= WISHLIST HELPERS =================
function isSaved(type, id) {
  return wishlist.some((w) => w.type === type && w.id === id);
}

function updateWishlistBadge() {
  if (!wishlistBadge) return;
  wishlistBadge.textContent = String(wishlist.length);
  wishlistBadge.hidden = wishlist.length === 0;
}

function toggleWishlist(type, id) {
  if (isSaved(type, id)) {
    wishlist = wishlist.filter((w) => !(w.type === type && w.id === id));
    showToast('Removed from wishlist');
  } else {
    wishlist = [{ type, id }, ...wishlist];
    showToast('Saved to wishlist');
  }
  saveWishlist(wishlist);
  updateWishlistBadge();
  // Sync heart button states visually
  document.querySelectorAll(`[data-heart="${type}:${id}"]`).forEach((btn) => {
    const saved = isSaved(type, id);
    btn.classList.toggle('is-saved', saved);
    btn.textContent = saved ? '♥' : '♡';
  });
  const activeDest = DESTINATIONS[activeDestIndex];
  if (activeDest && type === 'dest' && id === activeDest.id && destWishlistBtn) {
    destWishlistBtn.textContent = isSaved('dest', activeDest.id) ? '♥ Saved in Wishlist' : '♡ Save to Wishlist';
  }
}

// ================= MODULES =================
const bookingDrawer = initBookingDrawer();
const serviceModal = initServiceModal();
const packageModal = initPackageModal({
  onBookPackage: (pkg) => bookingDrawer.open({ destinationId: pkg.destinationId, packageId: pkg.id }),
  onCustomizePackage: () => switchView('planner'),
  onOpenPackage: (pkgId) => packageModal.open(pkgId),
});
const wishlistDrawer = initWishlistDrawer({
  getWishlist: () => wishlist,
  toggleWishlist,
  onOpenDestination: (id) => triggerFlyTo(id),
  onOpenPackage: (id) => packageModal.open(id),
});
const globalSearch = initGlobalSearch({
  onOpenDestination: (id) => triggerFlyTo(id),
  onOpenPackage: (id) => packageModal.open(id),
  onOpenService: (id) => serviceModal.open(id),
  onOpenGroup: () => switchView('groups'),
});

// ================= PRELOADER =================
let displayedPct = 0;
function finishPreloader() {
  if (preloadDone) return;
  preloadDone = true;
  preloaderValue.textContent = '100';
  preloader.classList.add('is-leaving');
  floatingLogo.classList.add('is-docked');
  body.classList.add('preload-complete');
  setTimeout(() => {
    preloader.classList.add('is-hidden');
    body.classList.add('intro-ready');
  }, 420);
}

const preloadStart = performance.now();
function tickPreloader() {
  if (preloadDone) return;
  const elapsed = performance.now() - preloadStart;
  const timePct = Math.min(100, (elapsed / 1500) * 100);
  displayedPct += (Math.max(loadProgress, timePct) - displayedPct) * 0.16;
  preloaderValue.textContent = String(Math.round(displayedPct));
  if ((loadProgress >= 100 && elapsed > 1200) || elapsed > 3400) {
    finishPreloader();
    return;
  }
  requestAnimationFrame(tickPreloader);
}
requestAnimationFrame(tickPreloader);
preloader.addEventListener('click', finishPreloader);

// ================= INIT 3D GLOBE =================
const globe = new ZoloGlobeEngine({
  canvas: document.getElementById('earth-canvas'),
  hotspotLayer: document.getElementById('hotspot-layer'),
  onLoadProgress: (pct) => { loadProgress = pct; },
  onFallback: () => {
    if (webglFallback) webglFallback.hidden = false;
  },
  onHoverDestination: (dest) => {
    if (dest) {
      updateHeroReadout(dest);
      updatePortalWidget(dest);
      setActiveRail(dest.id);
    } else {
      resetHeroToBrand();
    }
  },
  onSelectDestination: (dest) => {
    triggerFlyTo(dest.id);
  },
});

// ================= HERO / RAIL / PORTAL =================
function renderRail() {
  railList.innerHTML = CORE_DESTINATIONS.map(
    (d) => `
      <button class="rail-item" type="button" data-id="${d.id}" data-cursor="Enter" style="--item-color:${d.accent}">
        <span class="rail-idx">${d.index}</span>
        <span>${d.name}</span>
      </button>
    `
  ).join('');

  railList.querySelectorAll('.rail-item').forEach((btn) => {
    const id = btn.dataset.id;
    btn.addEventListener('pointerenter', () => {
      const dest = CORE_DESTINATIONS.find((d) => d.id === id);
      if (!dest) return;
      globe.setHoveringRail(true);
      setActiveRail(id);
      updatePortalWidget(dest);
      updateHeroReadout(dest);
      globe.focusDestinationPreview(id);
    });
    btn.addEventListener('pointerleave', () => globe.setHoveringRail(false));
    btn.addEventListener('click', () => triggerFlyTo(id));
  });

  setActiveRail(CORE_DESTINATIONS[0].id);
}

function setActiveRail(id) {
  railList.querySelectorAll('.rail-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.id === id);
  });
}

function renderFacts(container, rows) {
  container.innerHTML = rows.map(([k, v]) => `<div class="fact-row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

function swapHeroTitle(text) {
  if (heroTitle.textContent === text) return;
  heroTitle.classList.add('is-swapping');
  setTimeout(() => {
    heroTitle.textContent = text;
    heroTitle.classList.remove('is-swapping');
  }, 140);
}

function resetHeroToBrand() {
  heroEyebrow.textContent = 'ZOLO TOURS & TRAVELS · LIVE 3D ATLAS';
  swapHeroTitle('ZOLO');
  heroSubtitle.textContent = 'Spin the planet. Click any glowing beacon to travel inside.';
  renderFacts(heroFacts, defaultFacts);
}

function updateHeroReadout(dest) {
  heroEyebrow.textContent = `${dest.index} · ${dest.country.toUpperCase()} · ${dest.region.toUpperCase()}`;
  swapHeroTitle(dest.name.toUpperCase());
  heroSubtitle.textContent = dest.tagline;
  renderFacts(heroFacts, [
    ['Coordinates', formatCoords(dest.lat, dest.lon)],
    ['Best Time', dest.bestTime],
    ['Duration', dest.duration],
    ['Starting From', `${dest.priceLabel} / guest`],
  ]);
}

function updatePortalWidget(dest) {
  const idx = DESTINATIONS.findIndex((d) => d.id === dest.id);
  if (idx >= 0) activeDestIndex = idx;
  portalNumber.textContent = `[${dest.index}]`;
  portalName.textContent = dest.name;
  portalImg.src = dest.cardImage;
  portalImg.alt = dest.name;
  portalCoords.textContent = formatCoords(dest.lat, dest.lon);
  portalPrice.textContent = `From ${dest.priceLabel}`;
  portalCard.setAttribute('aria-label', `Enter ${dest.name}`);
}

portalCard.addEventListener('click', () => {
  const dest = DESTINATIONS[activeDestIndex] || CORE_DESTINATIONS[0];
  triggerFlyTo(dest.id);
});

// ================= SYNCHRONIZED 4-STAGE PORTAL TRANSITION =================
async function crossfadeBackdrop(imgSrc, fallbackSrc, altText) {
  const resolved = await preloadAndDecodeImage(imgSrc, fallbackSrc);
  const incoming = activeBackdropLayer === 'a' ? backdropB : backdropA;
  const outgoing = activeBackdropLayer === 'a' ? backdropA : backdropB;

  incoming.src = resolved;
  incoming.alt = altText;
  incoming.classList.add('is-active');
  outgoing.classList.remove('is-active');
  activeBackdropLayer = activeBackdropLayer === 'a' ? 'b' : 'a';
  return resolved;
}

function populateDestinationContent(dest) {
  const idx = DESTINATIONS.findIndex((d) => d.id === dest.id);
  activeDestIndex = idx;
  const nextDest = DESTINATIONS[(idx + 1) % DESTINATIONS.length];

  destView.style.setProperty('--dest-accent', dest.accent);
  destCoordsPill.textContent = `${formatCoords(dest.lat, dest.lon)} · ${dest.country.toUpperCase()} · ${dest.scope.toUpperCase()}`;
  destHeroTitle.textContent = dest.name.toUpperCase();
  destHeroTagline.textContent = dest.tagline;
  destFrameImg.src = dest.cardImage;
  destFrameImg.alt = `${dest.name} preview`;
  destFrameCode.textContent = dest.airportCode;
  destFrameWeather.textContent = dest.weather;
  destCounter.textContent = `${dest.index} / ${String(DESTINATIONS.length).padStart(2, '0')}`;
  destWishlistBtn.textContent = isSaved('dest', dest.id) ? '♥ Saved in Wishlist' : '♡ Save to Wishlist';

  renderFacts(destFacts, [
    ['Best Time', dest.bestTime],
    ['Duration', dest.duration],
    ['Indicative Price', `${dest.priceLabel} / guest`],
    ['Style', dest.styles.slice(0, 2).join(' · ')],
  ]);

  document.getElementById('dest-description').textContent = dest.description || dest.tagline;

  const highlights = dest.highlights || [
    { title: 'Signature Sightseeing', detail: `Curated routes covering ${dest.attractions?.slice(0, 2).join(' and ') || dest.name}.` },
    { title: 'Tailored Stays', detail: dest.stays?.[0] || 'Handpicked boutique and luxury properties.' },
    { title: 'Local Transport', detail: dest.transport || 'Private airport transfers and curated local mobility.' },
  ];
  document.getElementById('dest-highlights').innerHTML = highlights
    .map(
      (h, i) => `
      <article class="highlight-card tilt-3d" data-tilt="10">
        <span class="card-num">HIGHLIGHT 0${i + 1}</span>
        <h4>${h.title}</h4>
        <p>${h.detail}</p>
        <div class="tilt-glare"></div>
      </article>`
    )
    .join('');

  document.getElementById('dest-attractions-wrap').innerHTML = `
    <div class="info-panel">
      <h4>Must-See Attractions</h4>
      <ul>${(dest.attractions || [dest.name]).map((a) => `<li>✦ ${a}</li>`).join('')}</ul>
    </div>
    <div class="info-panel">
      <h4>Food &amp; Culinary Highlights</h4>
      <ul>${(dest.cuisine || ['Regional chef specialties']).map((c) => `<li>✦ ${c}</li>`).join('')}</ul>
    </div>
  `;

  const relPkgs = findPackagesForDestination(dest.id);
  document.getElementById('dest-related-packages').innerHTML = relPkgs.length
    ? relPkgs.map((p) => renderPackageCardHTML(p)).join('')
    : `<div class="info-panel"><p>No fixed sample package yet — customize a private <strong>${dest.name}</strong> itinerary using our Trip Planner or Enquiry Desk.</p></div>`;
  bindPackageCardActions(document.getElementById('dest-related-packages'));

  const itin = dest.itinerary || [
    { day: '01', title: `Arrival in ${dest.name}`, desc: 'Private arrival transfer, hotel check-in, and relaxed evening orientation.' },
    { day: '02', title: 'Icons & Culture', desc: `Guided discovery across ${dest.attractions?.slice(0, 2).join(' and ') || dest.name}.` },
    { day: '03', title: 'Local Experiences', desc: 'Signature dining, scenic excursions, and unhurried personal exploration.' },
    { day: '04', title: 'Departure', desc: 'Morning breakfast and private airport or rail station transfer.' },
  ];
  document.getElementById('dest-itinerary').innerHTML = itin
    .map(
      (item) => `
      <article class="day-card tilt-3d" data-tilt="9">
        <span class="day-label">DAY ${item.day}</span>
        <h4>${item.title}</h4>
        <p>${item.desc}</p>
        <div class="tilt-glare"></div>
      </article>`
    )
    .join('');

  document.getElementById('dest-gallery').innerHTML = dest.gallery
    .map(
      (g) => `
      <div class="gallery-tile">
        <img src="${g.src}" alt="${g.alt}" loading="lazy" onerror="this.src='${g.fallback}'" />
      </div>`
    )
    .join('');

  document.getElementById('dest-travel-info').innerHTML = `
    <div class="info-panel">
      <h4>Stays &amp; Transfers</h4>
      <ul>${(dest.stays || ['Curated hotel options']).map((s) => `<li>◈ ${s}</li>`).join('')}</ul>
      <p style="margin-top:12px;">${dest.transport || 'Private airport transfers coordinated on request.'}</p>
    </div>
    <div class="info-panel">
      <h4>Travel Tips</h4>
      <ul>${(dest.tips || ['Verify visa and passport validity ahead of departure.']).map((t) => `<li>• ${t}</li>`).join('')}</ul>
    </div>
  `;

  const faqs = dest.faqs || [
    { q: `Can Zolo customize a trip to ${dest.name}?`, a: 'Yes — open the Trip Planner to tailor hotel tier, duration, and experiences.' },
  ];
  document.getElementById('dest-faqs').innerHTML = faqs
    .map((f) => `<details class="faq-item"><summary>${f.q}</summary><p>${f.a}</p></details>`)
    .join('');

  destNextTitle.textContent = nextDest.name.toUpperCase();
  destNextImg.src = nextDest.cardImage;
  destNextImg.alt = nextDest.name;
  destNextPortal.dataset.nextId = nextDest.id;

  // Reset active tab to Overview
  document.querySelectorAll('.dest-tab').forEach((t) => t.classList.toggle('active', t.dataset.dtab === 'overview'));
  document.querySelectorAll('.dest-tab-pane').forEach((p) => p.classList.toggle('is-active', p.dataset.dpane === 'overview'));

  destScroll.scrollTop = 0;
  bindTiltCards(destView);
}

/**
 * Primary synchronized 4-stage transition from 3D Earth into a destination.
 */
async function triggerFlyTo(id) {
  if (isTransitioning || globe.isFlying) return;
  const dest = DESTINATIONS.find((d) => d.id === id);
  if (!dest) return;

  isTransitioning = true;
  closePanel();
  closeMobileMenu();
  globe.setHoveringRail(false);
  body.classList.remove('mode-panel');
  body.classList.add('mode-orbit');
  currentMode = 'orbit';
  updateNavActive('orbit');

  const reduced = prefersReducedMotion();

  // Stage A & B: Run hero 2560x1440 WebP preload + decode IN PARALLEL with 3D great-circle camera flight!
  const imgPromise = preloadAndDecodeImage(dest.image, dest.imageFallback);
  const flightOriginPromise = globe.animateFlightTo(dest.id, { reducedMotion: reduced });

  const [resolvedImg, origin] = await Promise.all([imgPromise, flightOriginPromise]);

  // Populate crisp already-decoded image before revealing
  const incoming = activeBackdropLayer === 'a' ? backdropB : backdropA;
  const outgoing = activeBackdropLayer === 'a' ? backdropA : backdropB;
  incoming.src = resolvedImg;
  incoming.alt = dest.name;
  incoming.classList.add('is-active');
  outgoing.classList.remove('is-active');
  activeBackdropLayer = activeBackdropLayer === 'a' ? 'b' : 'a';

  populateDestinationContent(dest);

  const ix = `${Math.round(origin.x)}px`;
  const iy = `${Math.round(origin.y)}px`;
  destView.style.setProperty('--iris-x', ix);
  destView.style.setProperty('--iris-y', iy);
  portalIrisRing.style.setProperty('--iris-x', ix);
  portalIrisRing.style.setProperty('--iris-y', iy);

  currentMode = 'destination';
  body.classList.remove('mode-orbit', 'mode-panel');
  body.classList.add('mode-destination');
  destView.setAttribute('aria-hidden', 'false');
  globe.setPausedExternally(true);

  if (reduced) {
    destView.style.clipPath = 'circle(150% at 50% 50%)';
    globe.finishFlightAndPark();
    isTransitioning = false;
    return;
  }

  // Stage C & D: Expanding circular radial portal iris reveal + subtle glowing ring + staggered hero entrance
  irisTimeline?.kill();
  irisTimeline = gsap.timeline({
    onComplete: () => {
      destView.style.clipPath = 'circle(150% at 50% 50%)';
      portalIrisRing.style.opacity = '0';
      globe.finishFlightAndPark();
      motionEngine.setMode('destination');
      motionEngine.resetScroll('dest');
      motionEngine.setupDestScrollReveals(destView);
      isTransitioning = false;
    },
  });

  gsap.set(destView, { clipPath: `circle(0% at ${ix} ${iy})` });
  gsap.set(portalIrisRing, { opacity: 1, scale: 0.25 });
  gsap.set('.dest-hero-left > *, .dest-hero-right', { opacity: 0, y: 24 });

  irisTimeline
    .to(destView, {
      clipPath: `circle(150% at ${ix} ${iy})`,
      duration: 0.92,
      ease: 'expo.inOut',
    })
    .to(portalIrisRing, {
      scale: 32,
      opacity: 0,
      duration: 0.95,
      ease: 'expo.out',
    }, 0)
    .to('.dest-hero-left > *, .dest-hero-right', {
      opacity: 1,
      y: 0,
      duration: 0.65,
      stagger: 0.06,
      ease: 'power3.out',
    }, 0.36);
}

/**
 * Smooth city-to-city transition using decoded image crossfade (zero blank frames).
 */
async function switchDestinationSmooth(id) {
  if (isTransitioning) return;
  const dest = DESTINATIONS.find((d) => d.id === id);
  if (!dest) return;
  isTransitioning = true;

  await crossfadeBackdrop(dest.image, dest.imageFallback, dest.name);
  populateDestinationContent(dest);
  motionEngine.resetScroll('dest');
  motionEngine.refresh('dest');

  if (!prefersReducedMotion()) {
    gsap.fromTo(
      '.dest-hero-left > *, .dest-hero-right',
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        onComplete: () => motionEngine.setupDestScrollReveals(destView),
      }
    );
  }
  isTransitioning = false;
}

/**
 * Smooth reverse circular iris collapse straight back onto the rotating 3D Earth.
 */
async function returnToOrbit() {
  if (isTransitioning) return;
  isTransitioning = true;

  const reduced = prefersReducedMotion();
  irisTimeline?.kill();

  if (!reduced) {
    await new Promise((resolve) => {
      gsap.to(destView, {
        clipPath: `circle(0% at var(--iris-x, 50%) var(--iris-y, 50%))`,
        duration: 0.72,
        ease: 'expo.inOut',
        onComplete: resolve,
      });
    });
  }

  currentMode = 'orbit';
  body.classList.remove('mode-destination', 'mode-panel');
  body.classList.add('mode-orbit');
  destView.setAttribute('aria-hidden', 'true');
  motionEngine.setMode('orbit');
  updateNavActive('orbit');
  await globe.returnToOrbit({ reducedMotion: reduced });
  isTransitioning = false;
}

// Destination View Controls
backOrbitBtn.addEventListener('click', returnToOrbit);
destPrevBtn.addEventListener('click', () => {
  const prevIdx = (activeDestIndex - 1 + DESTINATIONS.length) % DESTINATIONS.length;
  switchDestinationSmooth(DESTINATIONS[prevIdx].id);
});
destNextBtn.addEventListener('click', () => {
  const nextIdx = (activeDestIndex + 1) % DESTINATIONS.length;
  switchDestinationSmooth(DESTINATIONS[nextIdx].id);
});
destNextPortal.addEventListener('click', () => {
  if (destNextPortal.dataset.nextId) switchDestinationSmooth(destNextPortal.dataset.nextId);
});
destBookBtn.addEventListener('click', () => {
  const dest = DESTINATIONS[activeDestIndex];
  bookingDrawer.open({ destinationId: dest?.id });
});
destWishlistBtn.addEventListener('click', () => {
  const dest = DESTINATIONS[activeDestIndex];
  if (dest) toggleWishlist('dest', dest.id);
});
destPinBtn.addEventListener('click', async () => {
  const dest = DESTINATIONS[activeDestIndex];
  await returnToOrbit();
  if (dest) {
    globe.focusDestinationPreview(dest.id);
    updateHeroReadout(dest);
    updatePortalWidget(dest);
  }
});

// Destination Detail Tabs
document.querySelectorAll('.dest-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const key = tab.dataset.dtab;
    document.querySelectorAll('.dest-tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.dest-tab-pane').forEach((p) => p.classList.toggle('is-active', p.dataset.dpane === key));
    motionEngine.setupDestScrollReveals(destView);
    motionEngine.refresh('dest');
  });
});

// Subtle pointer parallax on destination hero backdrop (capped safely to preserve sharpness!)
window.addEventListener('pointermove', (e) => {
  if (currentMode !== 'destination' || prefersReducedMotion()) return;
  const nx = (e.clientX / window.innerWidth - 0.5) * -14;
  const ny = (e.clientY / window.innerHeight - 0.5) * -10;
  destBackdropWrap.style.setProperty('--px', `${nx.toFixed(1)}px`);
  destBackdropWrap.style.setProperty('--py', `${ny.toFixed(1)}px`);
});

// ================= NAVIGATION & PANELS =================
function updateNavActive(view) {
  navPills.forEach((pill) => pill.classList.toggle('active', pill.dataset.view === view));
}

function openPanel(name) {
  currentMode = 'panel';
  body.classList.remove('mode-orbit', 'mode-destination');
  body.classList.add('mode-panel');
  destView.setAttribute('aria-hidden', 'true');
  document.getElementById('panel-overlay').setAttribute('aria-hidden', 'false');
  let activeEl = null;
  panelViews.forEach((v) => {
    const match = v.dataset.panel === name;
    v.classList.toggle('is-active', match);
    if (match) activeEl = v;
  });
  motionEngine.setMode('panel');
  motionEngine.resetScroll('panel');
  updateNavActive(name);
  globe.setPausedExternally(true);
  closeMobileMenu();
  bindTiltCards(panelScroll);
  if (activeEl) motionEngine.animatePanelEnter(activeEl);
}

function closePanel() {
  document.getElementById('panel-overlay').setAttribute('aria-hidden', 'true');
  body.classList.remove('mode-panel');
  motionEngine.setMode('orbit');
  globe.setPausedExternally(false);
}

function switchView(view) {
  if (view === 'orbit') {
    closePanel();
    if (currentMode === 'destination') returnToOrbit();
    else {
      currentMode = 'orbit';
      body.classList.add('mode-orbit');
      updateNavActive('orbit');
      globe.setPausedExternally(false);
    }
    closeMobileMenu();
  } else {
    openPanel(view);
  }
}

// navPills routing is handled via the SPA router below
mobileLinks.forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
document.querySelectorAll('[data-jump-panel]').forEach((btn) =>
  btn.addEventListener('click', () => switchView(btn.dataset.jumpPanel))
);

function closeMobileMenu() {
  mobileMenu.classList.remove('is-open');
  mobileMenu.setAttribute('aria-hidden', 'true');
}
menuToggle.addEventListener('click', () => {
  const open = !mobileMenu.classList.contains('is-open');
  mobileMenu.classList.toggle('is-open', open);
  mobileMenu.setAttribute('aria-hidden', String(!open));
});

floatingLogo.addEventListener('click', () => {
  closePanel();
  closeMobileMenu();
  if (currentMode === 'destination') returnToOrbit();
  else {
    switchView('orbit');
    globe.resetView();
    resetHeroToBrand();
  }
});

// Header Utility Buttons
document.getElementById('open-search-btn').addEventListener('click', () => globalSearch.open());
document.getElementById('open-wishlist-btn').addEventListener('click', () => wishlistDrawer.open());
document.getElementById('open-booking-btn').addEventListener('click', () => bookingDrawer.open());
mobileBookBtn.addEventListener('click', () => { closeMobileMenu(); bookingDrawer.open(); });

// Orbit controls
toggleRotateBtn.addEventListener('click', () => {
  autoRotate = !autoRotate;
  globe.setAutoRotate(autoRotate);
  toggleRotateBtn.classList.toggle('is-paused', !autoRotate);
  toggleRotateBtn.setAttribute('aria-pressed', String(!autoRotate));
  rotateLabel.textContent = autoRotate ? 'Auto-Rotate' : 'Paused';
});
resetOrbitBtn.addEventListener('click', () => { globe.resetView(); resetHeroToBrand(); });
exploreAllBtn.addEventListener('click', () => switchView('destinations'));
openDiscoverChip.addEventListener('click', () => switchView('discover'));

// ================= REUSABLE CARD RENDERERS =================
function renderDestCardHTML(d) {
  const saved = isSaved('dest', d.id);
  return `
    <article class="dest-card-3d tilt-3d" data-tilt="9">
      <div class="dest-card-media">
        <img src="${d.cardImage}" alt="${d.name}, ${d.country}" loading="lazy" onerror="this.src='${d.imageFallback}'" />
        <span class="dest-card-code">${d.index} · ${d.airportCode}</span>
        <span class="dest-card-rating">★ ${d.rating}</span>
        <span class="dest-card-scope">${d.scope}</span>
        <button class="heart-fab ${saved ? 'is-saved' : ''}" data-heart="dest:${d.id}" type="button" aria-label="Save ${d.name} to wishlist">${saved ? '♥' : '♡'}</button>
      </div>
      <div class="dest-card-body">
        <div class="dest-card-title-row">
          <h3>${d.name}</h3>
          <span>${d.priceLabel}</span>
        </div>
        <p>${d.country} · ${d.region} — ${d.tagline}</p>
        <div class="dest-card-actions dest-card-actions--wrap">
          <button class="card-btn card-btn--primary card-btn--mini" data-enter-dest="${d.id}" data-cursor="Enter" type="button">Explore</button>
          <button class="card-btn card-btn--ghost card-btn--mini" data-locate-dest="${d.id}" data-cursor="Orbit" type="button">3D Globe</button>
          <button class="card-btn card-btn--ghost card-btn--mini" data-pkg-dest="${d.id}" type="button">Packages</button>
          <button class="card-btn card-btn--ghost card-btn--mini" data-plan-dest="${d.id}" type="button">Plan Trip</button>
        </div>
      </div>
      <div class="tilt-glare"></div>
    </article>
  `;
}

function bindDestCardActions(root) {
  root.querySelectorAll('[data-enter-dest]').forEach((btn) => {
    btn.addEventListener('click', () => triggerFlyTo(btn.dataset.enterDest));
  });
  root.querySelectorAll('[data-locate-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.locateDest;
      const dest = DESTINATIONS.find((d) => d.id === id);
      switchView('orbit');
      setTimeout(() => {
        globe.focusDestinationPreview(id);
        if (dest) {
          setActiveRail(id);
          updateHeroReadout(dest);
          updatePortalWidget(dest);
        }
      }, 240);
    });
  });
  root.querySelectorAll('[data-pkg-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = DESTINATIONS.find((d) => d.id === btn.dataset.pkgDest);
      pkgFilterState.search = dest ? dest.name : '';
      document.getElementById('pkg-search-input').value = pkgFilterState.search;
      renderHolidayPackages();
      switchView('packages');
    });
  });
  root.querySelectorAll('[data-plan-dest]').forEach((btn) => {
    btn.addEventListener('click', () => bookingDrawer.open({ destinationId: btn.dataset.planDest }));
  });
  root.querySelectorAll('[data-heart^="dest:"]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleWishlist('dest', btn.dataset.heart.split(':')[1]);
    });
  });
}

function renderPackageCardHTML(p) {
  const saved = isSaved('pkg', p.id);
  return `
    <article class="dest-card-3d tilt-3d" data-tilt="9">
      <div class="dest-card-media">
        <img src="${p.image}" alt="${p.title}" loading="lazy" />
        <span class="dest-card-code">${p.days}D/${p.nights}N · ${p.badge}</span>
        <span class="dest-card-rating">★ ${p.rating}</span>
        <span class="dest-card-scope">${p.category}</span>
        <button class="heart-fab ${saved ? 'is-saved' : ''}" data-heart="pkg:${p.id}" type="button" aria-label="Save ${p.title} to wishlist">${saved ? '♥' : '♡'}</button>
      </div>
      <div class="dest-card-body">
        <div class="dest-card-title-row">
          <h3 style="font-size:26px;">${p.title}</h3>
          <span>${p.priceLabel}</span>
        </div>
        <p>${p.destination}, ${p.country} · ${p.hotelTier} · ${p.tripType}</p>
        <div class="dest-card-actions dest-card-actions--wrap">
          <button class="card-btn card-btn--primary card-btn--mini" data-open-pkg="${p.id}" type="button">View Details</button>
          <button class="card-btn card-btn--ghost card-btn--mini" data-enquire-pkg="${p.id}" type="button">Enquire Now</button>
        </div>
      </div>
      <div class="tilt-glare"></div>
    </article>
  `;
}

function bindPackageCardActions(root) {
  root.querySelectorAll('[data-open-pkg]').forEach((btn) =>
    btn.addEventListener('click', () => packageModal.open(btn.dataset.openPkg))
  );
  root.querySelectorAll('[data-enquire-pkg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pkg = HOLIDAY_PACKAGES.find((p) => p.id === btn.dataset.enquirePkg);
      bookingDrawer.open({ destinationId: pkg?.destinationId, packageId: pkg?.id });
    });
  });
  root.querySelectorAll('[data-heart^="pkg:"]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleWishlist('pkg', btn.dataset.heart.split(':')[1]);
    });
  });
}

// ================= POPULATE DISCOVER HUB =================
function renderDiscoverHub() {
  document.getElementById('discover-promo-grid').innerHTML = `
    <button class="promo-card tilt-3d" data-tilt="7" id="promo-maldives" type="button">
      <img src="./images/hero/maldives.webp" alt="Maldives lagoon villas" />
      <div class="promo-card-inner">
        <span class="section-index">SEASONAL SPOTLIGHT</span>
        <h3>Maldives &amp; Island Sanctuaries</h3>
        <p>Sample overwater escapes, seaplane arrivals, and private reef itineraries tailored to your dates.</p>
      </div>
    </button>
    <button class="promo-card tilt-3d" data-tilt="7" id="promo-planner" type="button">
      <img src="./images/hero/swiss-alps.webp" alt="Swiss Alps alpine twilight" />
      <div class="promo-card-inner">
        <span class="section-index">BESPOKE PLANNING</span>
        <h3>Build Your Custom Circuit</h3>
        <p>Mix Europe, Asia, or domestic India inside our guided 6-step Trip Planner.</p>
      </div>
    </button>
  `;
  document.getElementById('promo-maldives').addEventListener('click', () => triggerFlyTo('maldives'));
  document.getElementById('promo-planner').addEventListener('click', () => switchView('planner'));

  const trending = document.getElementById('discover-trending-strip');
  trending.innerHTML = CORE_DESTINATIONS.slice(0, 8).map(renderDestCardHTML).join('');
  bindDestCardActions(trending);

  const domGrid = document.getElementById('discover-domestic-grid');
  domGrid.innerHTML = DESTINATIONS.filter((d) => d.scope === 'Domestic').slice(0, 4).map(renderDestCardHTML).join('');
  bindDestCardActions(domGrid);

  document.getElementById('jump-domestic-btn').addEventListener('click', () => {
    destFilterState.scope = 'Domestic';
    syncDestScopeTabs();
    renderDestinationsGrid();
    switchView('destinations');
  });

  const colGrid = document.getElementById('discover-collections-grid');
  colGrid.innerHTML = SPECIAL_COLLECTIONS.map(
    (c) => `
      <button class="collection-card tilt-3d" data-tilt="8" data-col-filter="${c.packageFilter}" type="button">
        <img src="${c.image}" alt="${c.title}" loading="lazy" />
        <div>
          <span class="section-index">${c.tag}</span>
          <h4>${c.title}</h4>
          <p>${c.desc}</p>
        </div>
      </button>`
  ).join('');
  colGrid.querySelectorAll('[data-col-filter]').forEach((btn) =>
    btn.addEventListener('click', () => {
      pkgFilterState.category = btn.dataset.colFilter;
      renderPkgCategoryChips();
      renderHolidayPackages();
      switchView('packages');
    })
  );

  const featPkgs = document.getElementById('discover-packages-grid');
  featPkgs.innerHTML = HOLIDAY_PACKAGES.slice(0, 4).map(renderPackageCardHTML).join('');
  bindPackageCardActions(featPkgs);

  document.getElementById('discover-why-grid').innerHTML = WHY_CHOOSE_ZOLO.map(
    (w) => `<div class="why-card"><span>${w.index}</span><h4>${w.title}</h4><p>${w.desc}</p></div>`
  ).join('');

  document.getElementById('discover-enquire-btn').addEventListener('click', () => bookingDrawer.open());
}

// ================= POPULATE DESTINATIONS EXPLORER =================
function populateRegionSelect() {
  const regions = ['All', ...new Set(DESTINATIONS.map((d) => d.region))];
  document.getElementById('dest-region-select').innerHTML = regions
    .map((r) => `<option value="${r}">${r === 'All' ? 'All Regions' : r}</option>`)
    .join('');
}

function syncDestScopeTabs() {
  document.querySelectorAll('#dest-scope-tabs .filter-pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.scope === destFilterState.scope);
  });
}

function renderDestinationsGrid() {
  const q = destFilterState.search.toLowerCase();
  let list = DESTINATIONS.filter((d) => {
    if (destFilterState.scope !== 'All' && d.scope !== destFilterState.scope) return false;
    if (destFilterState.region !== 'All' && d.region !== destFilterState.region) return false;
    if (destFilterState.style !== 'All' && !d.styles.includes(destFilterState.style)) return false;
    if (destFilterState.budget !== 'All' && d.budgetTier !== destFilterState.budget) return false;
    if (q && !(d.name.toLowerCase().includes(q) || d.country.toLowerCase().includes(q) || d.region.toLowerCase().includes(q) || d.styles.some((s) => s.toLowerCase().includes(q)))) return false;
    return true;
  });

  if (destFilterState.sort === 'popular') list.sort((a, b) => b.popularity - a.popularity);
  else if (destFilterState.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (destFilterState.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (destFilterState.sort === 'alpha') list.sort((a, b) => a.name.localeCompare(b.name));

  document.getElementById('dest-result-meta').textContent = `Showing ${list.length} of ${DESTINATIONS.length} destinations`;
  const grid = document.getElementById('destinations-grid');
  if (!list.length) {
    grid.innerHTML = `<div class="search-empty" style="grid-column:1 / -1;"><strong>No matching destinations</strong><p>Clear a filter to explore all 20 global and domestic spots.</p></div>`;
    return;
  }
  grid.innerHTML = list.map(renderDestCardHTML).join('');
  bindDestCardActions(grid);
  bindTiltCards(grid);
  motionEngine.refresh('panel');
}

// Destination filter events
document.querySelectorAll('#dest-scope-tabs .filter-pill').forEach((btn) =>
  btn.addEventListener('click', () => {
    destFilterState.scope = btn.dataset.scope;
    syncDestScopeTabs();
    renderDestinationsGrid();
  })
);
document.getElementById('dest-search-input').addEventListener('input', (e) => { destFilterState.search = e.target.value; renderDestinationsGrid(); });
document.getElementById('dest-region-select').addEventListener('change', (e) => { destFilterState.region = e.target.value; renderDestinationsGrid(); });
document.getElementById('dest-style-select').addEventListener('change', (e) => { destFilterState.style = e.target.value; renderDestinationsGrid(); });
document.getElementById('dest-budget-select').addEventListener('change', (e) => { destFilterState.budget = e.target.value; renderDestinationsGrid(); });
document.getElementById('dest-sort-select').addEventListener('change', (e) => { destFilterState.sort = e.target.value; renderDestinationsGrid(); });
document.getElementById('dest-clear-btn').addEventListener('click', () => {
  Object.assign(destFilterState, { scope: 'All', search: '', region: 'All', style: 'All', budget: 'All', sort: 'featured' });
  document.getElementById('dest-search-input').value = '';
  document.getElementById('dest-region-select').value = 'All';
  document.getElementById('dest-style-select').value = 'All';
  document.getElementById('dest-budget-select').value = 'All';
  document.getElementById('dest-sort-select').value = 'featured';
  syncDestScopeTabs();
  renderDestinationsGrid();
});

// ================= POPULATE PACKAGES =================
function renderFlagshipTiers() {
  const tiersGrid = document.getElementById('packages-tiers-grid');
  tiersGrid.innerHTML = PACKAGES.map(
    (pkg, i) => `
      <article class="pkg-card-3d tilt-3d ${i === 1 ? 'is-featured' : ''}" data-tilt="10">
        <div class="pkg-top"><span class="pkg-tier">TIER ${pkg.tier}</span><span class="pkg-badge">${pkg.badge}</span></div>
        <h3>${pkg.name}</h3>
        <p class="pkg-sub">${pkg.subtitle}</p>
        <div class="pkg-price"><strong>${pkg.price}</strong><span>${pkg.per}</span></div>
        <ul class="pkg-features">${pkg.features.map((f) => `<li>${f}</li>`).join('')}</ul>
        <button class="${i === 1 ? 'primary-pill-btn' : 'ghost-pill-btn'} full-width" data-book-tier="${pkg.name}" type="button">Select ${pkg.name}</button>
        <div class="tilt-glare"></div>
      </article>`
  ).join('');
  tiersGrid.querySelectorAll('[data-book-tier]').forEach((btn) =>
    btn.addEventListener('click', () => bookingDrawer.open({ tier: btn.dataset.bookTier }))
  );
}

function renderPkgCategoryChips() {
  const wrap = document.getElementById('pkg-category-chips');
  wrap.innerHTML = PACKAGE_CATEGORIES.map(
    (cat) => `<button type="button" class="filter-pill ${pkgFilterState.category === cat ? 'active' : ''}" data-pcat="${cat}">${cat}</button>`
  ).join('');
  wrap.querySelectorAll('[data-pcat]').forEach((btn) =>
    btn.addEventListener('click', () => {
      pkgFilterState.category = btn.dataset.pcat;
      renderPkgCategoryChips();
      renderHolidayPackages();
    })
  );
}

function renderHolidayPackages() {
  const q = pkgFilterState.search.toLowerCase();
  const sourcePackages = store.get().packages;
  let list = sourcePackages.filter((p) => {
    if (pkgFilterState.category !== 'All' && pkgFilterState.category !== 'Customized' && p.category !== pkgFilterState.category && !p.tags.includes(pkgFilterState.category) && p.scope !== pkgFilterState.category) return false;
    if (pkgFilterState.scope !== 'All' && p.scope !== pkgFilterState.scope) return false;
    if (pkgFilterState.budget === 'under1000' && p.price >= 1000) return false;
    if (pkgFilterState.budget === '1000-2500' && (p.price < 1000 || p.price > 2500)) return false;
    if (pkgFilterState.budget === '2500plus' && p.price <= 2500) return false;
    if (pkgFilterState.duration === 'short' && p.days > 5) return false;
    if (pkgFilterState.duration === 'medium' && p.days < 6) return false;
    if (pkgFilterState.type !== 'All' && p.tripType !== pkgFilterState.type) return false;
    if (q && !(p.title.toLowerCase().includes(q) || p.destination.toLowerCase().includes(q) || p.country.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))) return false;
    return true;
  });

  if (pkgFilterState.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (pkgFilterState.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (pkgFilterState.sort === 'rating') list.sort((a, b) => Number(b.rating) - Number(a.rating));
  else if (pkgFilterState.sort === 'duration') list.sort((a, b) => b.days - a.days);
  else list.sort((a, b) => b.popularity - a.popularity);

  document.getElementById('pkg-result-meta').textContent = `Showing ${list.length} of ${HOLIDAY_PACKAGES.length} sample holiday packages`;
  const grid = document.getElementById('holiday-packages-grid');
  if (!list.length) {
    grid.innerHTML = `<div class="search-empty" style="grid-column:1 / -1;"><strong>No packages match those filters</strong><p>Clear filters or launch our 6-step Trip Planner for a fully customized itinerary.</p></div>`;
    return;
  }
  grid.innerHTML = list.map(renderPackageCardHTML).join('');
  bindPackageCardActions(grid);
  bindTiltCards(grid);
  motionEngine.refresh('panel');
}

document.getElementById('pkg-search-input').addEventListener('input', (e) => { pkgFilterState.search = e.target.value; renderHolidayPackages(); });
document.getElementById('pkg-scope-select').addEventListener('change', (e) => { pkgFilterState.scope = e.target.value; renderHolidayPackages(); });
document.getElementById('pkg-budget-select').addEventListener('change', (e) => { pkgFilterState.budget = e.target.value; renderHolidayPackages(); });
document.getElementById('pkg-duration-select').addEventListener('change', (e) => { pkgFilterState.duration = e.target.value; renderHolidayPackages(); });
document.getElementById('pkg-type-select').addEventListener('change', (e) => { pkgFilterState.type = e.target.value; renderHolidayPackages(); });
document.getElementById('pkg-sort-select').addEventListener('change', (e) => { pkgFilterState.sort = e.target.value; renderHolidayPackages(); });
document.getElementById('pkg-clear-btn').addEventListener('click', () => {
  Object.assign(pkgFilterState, { category: 'All', search: '', scope: 'All', budget: 'All', duration: 'All', type: 'All', sort: 'recommended' });
  document.getElementById('pkg-search-input').value = '';
  document.getElementById('pkg-scope-select').value = 'All';
  document.getElementById('pkg-budget-select').value = 'All';
  document.getElementById('pkg-duration-select').value = 'All';
  document.getElementById('pkg-type-select').value = 'All';
  document.getElementById('pkg-sort-select').value = 'recommended';
  renderPkgCategoryChips();
  renderHolidayPackages();
});

// ================= POPULATE SERVICES =================
function renderServices() {
  const grid = document.getElementById('services-grid');
  grid.innerHTML = TRAVEL_SERVICES.map(
    (s) => `
      <article class="service-card-3d tilt-3d" data-tilt="9">
        <div class="service-card-top">
          <div class="service-icon">${s.icon}</div>
          <span class="section-index">${s.index} · ${s.category}</span>
        </div>
        <h3>${s.name}</h3>
        <p>${s.summary}</p>
        <ul>${s.highlights.map((h) => `<li>✦ ${h}</li>`).join('')}</ul>
        <button class="primary-pill-btn full-width" data-open-svc="${s.id}" type="button">Enquire Now</button>
        <div class="tilt-glare"></div>
      </article>`
  ).join('');
  grid.querySelectorAll('[data-open-svc]').forEach((btn) =>
    btn.addEventListener('click', () => serviceModal.open(btn.dataset.openSvc))
  );
}

// ================= POPULATE GROUPS, COLLECTIONS & EXPERIENCES =================
function renderGroupsPanel() {
  const colWrap = document.getElementById('groups-collections-grid');
  colWrap.innerHTML = SPECIAL_COLLECTIONS.map(
    (c) => `
      <button class="collection-card tilt-3d" data-tilt="8" data-gcol="${c.packageFilter}" type="button">
        <img src="${c.image}" alt="${c.title}" loading="lazy" />
        <div><span class="section-index">${c.tag}</span><h4>${c.title}</h4><p>${c.desc}</p></div>
      </button>`
  ).join('');
  colWrap.querySelectorAll('[data-gcol]').forEach((btn) =>
    btn.addEventListener('click', () => {
      pkgFilterState.category = btn.dataset.gcol;
      renderPkgCategoryChips();
      renderHolidayPackages();
      switchView('packages');
    })
  );

  const expWrap = document.getElementById('experiences-grid');
  expWrap.innerHTML = EXPERIENCES.map(
    (exp) => `
      <button class="exp-card-3d tilt-3d" type="button" data-tilt="8" data-dest="${exp.destinationId}" data-cursor="Enter">
        <img src="${exp.image}" alt="${exp.title}" loading="lazy" />
        <div class="exp-card-content"><span class="exp-tag">${exp.tag}</span><h3>${exp.title}</h3><p>${exp.desc}</p></div>
        <div class="tilt-glare"></div>
      </button>`
  ).join('');
  expWrap.querySelectorAll('[data-dest]').forEach((card) =>
    card.addEventListener('click', () => triggerFlyTo(card.dataset.dest))
  );

  const grpWrap = document.getElementById('group-departures-grid');
  grpWrap.innerHTML = GROUP_DEPARTURES.map(
    (g) => `
      <article class="dest-card-3d tilt-3d" data-tilt="9">
        <div class="dest-card-media">
          <img src="${g.image}" alt="${g.title}" loading="lazy" />
          <span class="dest-card-code">${g.returnWindow}</span>
          <span class="dest-card-scope">${g.type}</span>
        </div>
        <div class="dest-card-body">
          <div class="dest-card-title-row"><h3 style="font-size:26px;">${g.title}</h3><span>${g.priceLabel}</span></div>
          <p>${g.destinations} · ${g.departureWindow}</p>
          <p style="font-size:12px;">${g.itinerarySummary}</p>
          <div class="dest-card-actions">
            <button class="card-btn card-btn--primary" data-grp-enquire="${g.destinationId}" data-grp-title="${g.title}" type="button">Group Enquiry</button>
            <button class="card-btn card-btn--ghost" data-grp-view="${g.destinationId}" type="button">Explore Spot</button>
          </div>
        </div>
        <div class="tilt-glare"></div>
      </article>`
  ).join('');
  grpWrap.querySelectorAll('[data-grp-enquire]').forEach((btn) =>
    btn.addEventListener('click', () =>
      bookingDrawer.open({ destinationId: btn.dataset.grpEnquire, notes: `Group Departure Enquiry: ${btn.dataset.grpTitle}` })
    )
  );
  grpWrap.querySelectorAll('[data-grp-view]').forEach((btn) =>
    btn.addEventListener('click', () => triggerFlyTo(btn.dataset.grpView))
  );
}

// ================= POPULATE ABOUT & SUPPORT =================
function renderAboutPanel() {
  document.getElementById('about-stats-grid').innerHTML = GLOBAL_STATS.map(
    (s) => `
      <div class="stat-card tilt-3d" data-tilt="10">
        <strong>${s.value}<span>${s.suffix}</span></strong>
        <small>${s.label}</small>
        <div class="tilt-glare"></div>
      </div>`
  ).join('');

  const jWrap = document.getElementById('about-journal-grid');
  jWrap.innerHTML = TRAVEL_JOURNAL.map(
    (j) => `
      <button type="button" class="journal-card tilt-3d" data-tilt="7" data-jdest="${j.destinationId}">
        <img src="${j.image}" alt="${j.title}" loading="lazy" />
        <div class="journal-body"><span>${j.tag} · ${j.readTime}</span><h4>${j.title}</h4><p>${j.excerpt}</p></div>
      </button>`
  ).join('');
  jWrap.querySelectorAll('[data-jdest]').forEach((b) => b.addEventListener('click', () => triggerFlyTo(b.dataset.jdest)));

  document.getElementById('about-reviews-grid').innerHTML = SAMPLE_REVIEWS.map(
    (r) => `
      <blockquote class="testimonial-card tilt-3d" data-tilt="9">
        <p>“${r.quote}”</p>
        <footer><strong>${r.name}</strong> · ${r.destination} (${r.category} · ${r.rating}★)</footer>
        <div class="tilt-glare"></div>
      </blockquote>`
  ).join('');

  document.getElementById('about-faq-list').innerHTML = FAQS.map(
    (f) => `<details class="faq-item"><summary>${f.q}</summary><p>${f.a}</p></details>`
  ).join('');

  document.getElementById('about-contact-dl').innerHTML = `
    <div><dt>Phone</dt><dd>${SITE_CONFIG.contact.phoneDisplay}</dd></div>
    <div><dt>Email</dt><dd>${SITE_CONFIG.contact.emailDisplay}</dd></div>
    <div><dt>Hours</dt><dd>${SITE_CONFIG.contact.officeHours}</dd></div>
    <div><dt>Office</dt><dd>${SITE_CONFIG.contact.officeLocation}</dd></div>
  `;

  document.getElementById('contact-form').addEventListener('submit', (e) => {
    e.preventDefault();
    e.target.reset();
    showToast('Support enquiry recorded locally (demo mode)');
  });

  document.getElementById('about-book-btn').addEventListener('click', () => bookingDrawer.open());
  document.getElementById('about-globe-btn').addEventListener('click', () => switchView('orbit'));
}

// ================= COMPLETE ECOSYSTEM WIRING (ROUTES, SEARCH, CHECKOUT, B2B, ADMIN) =================
const travelSearchCtrl = initTravelSearch(document.getElementById('travel-search-root'), {
  onSelectBooking: (ctx) => {
    bookingFlowCtrl.start(ctx);
    navigate('/booking');
  },
  onOpenPackages: () => navigate('/packages'),
  onOpenPackageModal: (pkgId) => packageModal.open(pkgId),
});

const bookingFlowCtrl = initBookingFlow(document.getElementById('booking-flow-root'), {
  onGoDashboard: () => navigate('/dashboard/bookings'),
});

// Upgrade Services Panel to showcase all 22 agency services with real wired actions
function renderFullServicesCatalogue() {
  const grid = document.getElementById('services-grid');
  if (!grid) return;
  grid.innerHTML = ALL_SERVICES_CATALOGUE.map(
    (s) => `
      <article class="service-card-3d tilt-3d" data-tilt="7">
        <div class="service-card-top">
          <div class="service-icon">✦</div>
          <span class="section-index">${s.idx} · ${s.cat}</span>
        </div>
        <h3>${s.name}</h3>
        <p>${s.desc}</p>
        <button class="primary-pill-btn full-width" data-sv-act="${s.action}" type="button">Open ${s.cat}</button>
        <div class="tilt-glare"></div>
      </article>`
  ).join('');
  grid.querySelectorAll('[data-sv-act]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const act = btn.dataset.svAct;
      if (act.startsWith('book:')) {
        travelSearchCtrl.setTab(act.slice(5));
        navigate('/search');
      } else if (act.startsWith('route:')) {
        navigate(act.slice(6));
      } else if (act.startsWith('modal:')) {
        serviceModal.open(act.slice(6));
      }
    })
  );
  bindTiltCards(grid);
}

// Mega menu dropdown toggle & close
const megaBtn = document.getElementById('mega-toggle-btn');
const megaMenu = document.getElementById('mega-menu');
megaBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  megaMenu?.classList.toggle('is-open');
});
document.addEventListener('click', (e) => {
  if (megaMenu?.classList.contains('is-open') && !megaMenu.contains(e.target) && e.target !== megaBtn) {
    megaMenu.classList.remove('is-open');
  }
});

// Wire all [data-route] navigation links cleanly
document.querySelectorAll('[data-route]').forEach((el) => {
  el.addEventListener('click', () => {
    megaMenu?.classList.remove('is-open');
    closeMobileMenu();
    navigate(el.dataset.route);
  });
});

// Global currency & language selectors
const curSelect = document.getElementById('global-currency-select');
const langSelect = document.getElementById('global-lang-select');
if (curSelect) {
  curSelect.value = store.get().currency;
  curSelect.addEventListener('change', () => {
    store.setCurrency(curSelect.value);
    travelSearchCtrl.refresh();
    bookingFlowCtrl.refresh();
    showToast(`Currency updated to ${curSelect.value} (indicative rates)`);
  });
}
if (langSelect) {
  langSelect.value = store.get().language;
  applyDomTranslations(langSelect.value);
  langSelect.addEventListener('change', () => {
    store.setLanguage(langSelect.value);
    applyDomTranslations(langSelect.value);
    showToast(`Language switched to ${langSelect.options[langSelect.selectedIndex].text}`);
  });
}

function handleRoute(path) {
  const m = matchRoute(path);
  megaMenu?.classList.remove('is-open');

  if (m.type === 'orbit') {
    closePanel();
    if (currentMode === 'destination') returnToOrbit();
    else {
      currentMode = 'orbit';
      body.classList.add('mode-orbit');
      updateNavActive('orbit');
      globe.setPausedExternally(false);
    }
    return;
  }

  if (m.type === 'dest') {
    const dest = DESTINATIONS.find((d) => d.id === m.slug);
    if (dest) triggerFlyTo(dest.id);
    else {
      document.getElementById('not-found-path').textContent = `Destination "${m.slug}" not found.`;
      openPanel('not-found');
    }
    return;
  }

  if (m.type === 'package-detail') {
    const pkg = store.get().packages.find((p) => p.id === m.slug);
    if (pkg) {
      openPanel('packages');
      packageModal.open(pkg.id);
    } else {
      document.getElementById('not-found-path').textContent = `Package "${m.slug}" not found.`;
      openPanel('not-found');
    }
    return;
  }

  if (m.type === 'not-found') {
    document.getElementById('not-found-path').textContent = `No view matches "${m.path}".`;
    openPanel('not-found');
    return;
  }

  // Panel routes
  if (m.panel === 'packages' && m.category) {
    pkgFilterState.category = m.category;
    renderPkgCategoryChips();
    renderHolidayPackages();
  } else if (m.panel === 'visa') {
    renderVisaView(document.getElementById('visa-root'), {
      onEnquireVisa: (country) => serviceModal.open('visa'),
    });
  } else if (m.panel === 'forex') {
    renderForexView(document.getElementById('forex-root'));
  } else if (m.panel === 'offers') {
    renderOffersView(document.getElementById('offers-root'), {
      onBrowsePackages: (cat) => {
        pkgFilterState.category = cat === 'All' ? 'All' : cat;
        renderPkgCategoryChips();
        renderHolidayPackages();
        navigate('/packages');
      },
    });
  } else if (m.panel === 'blog') {
    renderBlogView(document.getElementById('blog-root'), m.slug || null, {
      onOpenPost: (slug) => navigate(slug ? `/blog/${slug}` : '/blog'),
    });
  } else if (m.panel === 'legal') {
    renderLegalView(document.getElementById('legal-root'), m.path);
  } else if (m.panel === 'auth') {
    renderAuthView(document.getElementById('auth-root'), m.mode, {
      onSuccess: () => navigate('/dashboard'),
      onSwitchMode: (next) => navigate(`/auth/${next}`),
    });
  } else if (m.panel === 'dashboard') {
    renderCustomerDashboard(document.getElementById('dashboard-root'), m.tab, {
      onTabChange: (t) => navigate(t === 'overview' ? '/dashboard' : `/dashboard/${t}`),
      onOpenDest: (id) => triggerFlyTo(id),
      onOpenPkg: (id) => packageModal.open(id),
      onLogout: () => navigate('/'),
      onOpenPlanner: () => navigate('/enquiry'),
      onOpenLogin: () => navigate('/auth/login'),
    });
  } else if (m.panel === 'b2b-login') {
    renderB2BLogin(document.getElementById('b2b-login-root'), {
      onSuccess: () => navigate('/b2b'),
    });
  } else if (m.panel === 'b2b') {
    renderB2BPortal(document.getElementById('b2b-root'), m.tab, {
      onTabChange: (t) => navigate(t === 'overview' ? '/b2b' : `/b2b/${t}`),
    });
  } else if (m.panel === 'admin') {
    renderAdminPortal(document.getElementById('admin-root'), m.tab, {
      onTabChange: (t) => navigate(t === 'overview' ? '/admin' : `/admin/${t}`),
      onCatalogMutated: () => {
        renderHolidayPackages();
        travelSearchCtrl.refresh();
      },
    });
  }

  openPanel(m.panel);
}

onRouteChange(handleRoute);

// Sync admin-added/edited packages in holiday package renderer
function refreshAllCataloguesFromStore() {
  const pkgCount = store.get().packages.length;
  if (pkgCount) {
    renderHolidayPackages();
  }
}

// Keep navPills synced with router cleanly
document.querySelectorAll('.nav-pill[data-view]').forEach((pill) => {
  pill.addEventListener('click', () => {
    const map = {
      orbit: '/',
      discover: '/discover',
      destinations: '/destinations',
      'search-hub': '/search',
      packages: '/packages',
      services: '/services',
    };
    if (map[pill.dataset.view]) navigate(map[pill.dataset.view]);
  });
});

// ================= KEYBOARD SHORTCUTS =================
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (globalSearch.isOpen()) globalSearch.close();
    else globalSearch.open();
    return;
  }
  if (e.key === 'Escape') {
    if (globalSearch.isOpen()) globalSearch.close();
    else if (packageModal.isOpen()) packageModal.close();
    else if (serviceModal.isOpen()) serviceModal.close();
    else if (wishlistDrawer.isOpen()) wishlistDrawer.close();
    else if (bookingDrawer.isOpen()) bookingDrawer.close();
    else if (currentMode === 'destination') returnToOrbit();
    else if (currentMode === 'panel') navigate('/');
  }
});

// ================= BOOTSTRAP =================
motionEngine.init({ panelScroll, destScroll });
renderRail();
renderFacts(heroFacts, defaultFacts);
updatePortalWidget(CORE_DESTINATIONS[0]);
populateRegionSelect();
renderDiscoverHub();
renderDestinationsGrid();
renderFlagshipTiers();
renderPkgCategoryChips();
renderHolidayPackages();
renderFullServicesCatalogue();
renderGroupsPanel();
initTripPlanner(document.getElementById('trip-planner-root'));
renderAboutPanel();
updateWishlistBadge();
bindTiltCards(document, portalCard);
initOrbitalCursor(document.getElementById('custom-cursor'), document.getElementById('cursor-label'));
if (getCurrentPath() !== '/') handleRoute(getCurrentPath());
