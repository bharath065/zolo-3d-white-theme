import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { prefersReducedMotion } from './effects.js';

gsap.registerPlugin(ScrollTrigger);

/**
 * Wraps direct children of a scroll container in a single invisible structural
 * element so Lenis 1.3 measures scrollHeight accurately without altering layout.
 */
function ensureLenisContent(wrapper) {
  if (!wrapper) return null;
  const existing = wrapper.querySelector(':scope > .lenis-scroll-content');
  if (existing) return existing;
  const content = document.createElement('div');
  content.className = 'lenis-scroll-content';
  while (wrapper.firstChild) {
    content.appendChild(wrapper.firstChild);
  }
  wrapper.appendChild(content);
  return content;
}

class ZoloMotionEngine {
  constructor() {
    this.panelScroll = null;
    this.destScroll = null;
    this.panelLenis = null;
    this.destLenis = null;
    this.panelCtx = null;
    this.destCtx = null;
    this.panelEnterTl = null;
    this.tickerFn = null;
    this.activeMode = 'orbit';
    this.initialized = false;
  }

  init({ panelScroll, destScroll }) {
    if (this.initialized) return;
    this.initialized = true;
    this.panelScroll = panelScroll;
    this.destScroll = destScroll;

    if (prefersReducedMotion()) {
      return;
    }

    const panelContent = ensureLenisContent(panelScroll);
    const destContent = ensureLenisContent(destScroll);

    const lenisOpts = {
      autoRaf: false,
      lerp: 0.095,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.0,
      syncTouch: false, // Keep native momentum scrolling on touch devices
      allowNestedScroll: true,
      prevent: (node) => {
        if (!node || !node.closest) return false;
        return Boolean(
          node.closest(
            '[data-lenis-prevent], .modal-overlay.is-open, .booking-drawer.is-open, .search-overlay.is-open, .mobile-menu.is-open, .horizontal-strip, .category-scroll-chips, .dest-tabs, .data-table-wrap, textarea, select, input[type="range"]'
          )
        );
      },
    };

    if (panelScroll && panelContent) {
      this.panelLenis = new Lenis({
        ...lenisOpts,
        wrapper: panelScroll,
        content: panelContent,
      });
      this.panelLenis.on('scroll', ScrollTrigger.update);
      this.panelLenis.stop();
    }

    if (destScroll && destContent) {
      this.destLenis = new Lenis({
        ...lenisOpts,
        wrapper: destScroll,
        content: destContent,
      });
      this.destLenis.on('scroll', ScrollTrigger.update);
      this.destLenis.stop();
    }

    // Shared single GSAP ticker drives both Lenis instances (no competing RAF loops)
    this.tickerFn = (time) => {
      const ms = time * 1000;
      if (this.activeMode === 'panel') this.panelLenis?.raf(ms);
      else if (this.activeMode === 'destination') this.destLenis?.raf(ms);
    };
    gsap.ticker.add(this.tickerFn);
    gsap.ticker.lagSmoothing(0);
  }

  setMode(mode) {
    this.activeMode = mode;
    if (prefersReducedMotion()) return;

    if (mode === 'panel') {
      this.destLenis?.stop();
      this.panelLenis?.start();
    } else if (mode === 'destination') {
      this.panelLenis?.stop();
      this.destLenis?.start();
    } else {
      this.panelLenis?.stop();
      this.destLenis?.stop();
    }
  }

  resetScroll(target = 'panel') {
    const isPanel = target === 'panel';
    const lenis = isPanel ? this.panelLenis : this.destLenis;
    const el = isPanel ? this.panelScroll : this.destScroll;
    if (lenis) {
      lenis.scrollTo(0, { immediate: true, force: true });
    } else if (el) {
      el.scrollTop = 0;
    }
  }

  animatePanelEnter(panelEl) {
    if (!panelEl || prefersReducedMotion()) return;
    this.panelEnterTl?.kill();

    const header = panelEl.querySelector('.panel-header');
    const firstBlocks = panelEl.querySelectorAll(
      ':scope > .demo-banner, :scope > .promo-hero-grid, :scope > .filter-toolbar, :scope > .explorer-scope-tabs, :scope > .packages-grid-3d, :scope > .portal-shell, :scope > .auth-center-wrap'
    );

    gsap.set(panelEl, { opacity: 0, y: 18 });
    this.panelEnterTl = gsap.timeline({
      onComplete: () => {
        gsap.set(panelEl, { clearProps: 'transform,opacity' });
        this.refresh('panel');
        this.setupPanelScrollReveals(panelEl);
      },
    });

    this.panelEnterTl.to(panelEl, {
      opacity: 1,
      y: 0,
      duration: 0.52,
      ease: 'power3.out',
    });

    if (header) {
      this.panelEnterTl.fromTo(
        header,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' },
        0.04
      );
    }

    if (firstBlocks.length) {
      this.panelEnterTl.fromTo(
        firstBlocks,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.55, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' },
        0.08
      );
    }
  }

  setupPanelScrollReveals(panelEl) {
    this.panelCtx?.revert();
    if (!panelEl || !this.panelScroll || prefersReducedMotion()) return;

    this.panelCtx = gsap.context(() => {
      const headings = panelEl.querySelectorAll('.hub-section-head, .section-heading-row');
      headings.forEach((head) => {
        gsap.fromTo(
          head,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: head,
              scroller: this.panelScroll,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      const groups = panelEl.querySelectorAll(
        '.cards-grid-3d, .services-grid-3d, .experiences-grid-3d, .collections-grid, .why-grid, .journal-grid, .testimonials-row, .about-stats-grid, .faq-list'
      );
      groups.forEach((group) => {
        const items = group.querySelectorAll(':scope > *');
        if (!items.length) return;
        gsap.fromTo(
          items,
          { opacity: 0, y: 24, scale: 0.975 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.68,
            stagger: { amount: Math.min(0.45, items.length * 0.055), from: 'start' },
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: group,
              scroller: this.panelScroll,
              start: 'top 89%',
              once: true,
            },
          }
        );
      });
    }, panelEl);

    ScrollTrigger.refresh();
  }

  setupDestScrollReveals(destViewEl) {
    this.destCtx?.revert();
    if (!destViewEl || !this.destScroll || prefersReducedMotion()) return;

    this.destCtx = gsap.context(() => {
      const targets = destViewEl.querySelectorAll('.dest-tab-pane.is-active .highlight-card, .dest-tab-pane.is-active .day-card, .dest-tab-pane.is-active .info-panel, .dest-tab-pane.is-active .gallery-tile, .dest-tab-pane.is-active .dest-card-3d, .dest-tab-pane.is-active .faq-item');
      if (targets.length) {
        gsap.fromTo(
          targets,
          { opacity: 0, y: 20, scale: 0.98 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            stagger: { amount: 0.28, from: 'start' },
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: targets[0],
              scroller: this.destScroll,
              start: 'top 92%',
              once: true,
            },
          }
        );
      }

      const nextStrip = destViewEl.querySelector('.dest-next-strip');
      if (nextStrip) {
        gsap.fromTo(
          nextStrip,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: nextStrip,
              scroller: this.destScroll,
              start: 'top 92%',
              once: true,
            },
          }
        );
      }
    }, destViewEl);

    ScrollTrigger.refresh();
  }

  animateModalOpen(sheetEl) {
    if (!sheetEl || prefersReducedMotion()) return;
    gsap.fromTo(
      sheetEl,
      { opacity: 0, scale: 0.96, y: 18 },
      { opacity: 1, scale: 1, y: 0, duration: 0.38, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }

  refresh(target = 'both') {
    if (prefersReducedMotion()) return;
    if (target === 'panel' || target === 'both') this.panelLenis?.resize();
    if (target === 'dest' || target === 'both') this.destLenis?.resize();
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  dispose() {
    this.panelEnterTl?.kill();
    this.panelCtx?.revert();
    this.destCtx?.revert();
    if (this.tickerFn) gsap.ticker.remove(this.tickerFn);
    this.panelLenis?.destroy();
    this.destLenis?.destroy();
  }
}

export const motionEngine = new ZoloMotionEngine();
