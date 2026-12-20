import gsap from 'gsap';

export const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function attachTilt(el, maxDeg = 10) {
  if (!el || el.dataset.tiltBound === '1') return;
  if (prefersReducedMotion()) return;
  el.dataset.tiltBound = '1';

  const rotXTo = gsap.quickTo(el, 'rotationX', { duration: 0.35, ease: 'power3.out' });
  const rotYTo = gsap.quickTo(el, 'rotationY', { duration: 0.35, ease: 'power3.out' });
  const zTo = gsap.quickTo(el, 'z', { duration: 0.35, ease: 'power3.out' });

  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    gsap.set(el, { transformPerspective: 950 });
  });

  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * (maxDeg * 1.6);
    const rotX = (0.5 - py) * (maxDeg * 1.6);

    rotXTo(rotX);
    rotYTo(rotY);
    zTo(8);
    el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
  });

  el.addEventListener('pointerleave', () => {
    rotXTo(0);
    rotYTo(0);
    zTo(0);
    el.style.setProperty('--gx', '50%');
    el.style.setProperty('--gy', '25%');
  });
}

export function bindTiltCards(root = document, portalCard = null) {
  if (prefersReducedMotion()) return;
  root.querySelectorAll('.tilt-3d').forEach((el) => {
    attachTilt(el, Number(el.dataset.tilt) || 10);
  });
  if (portalCard) attachTilt(portalCard, 15);
}

export function initOrbitalCursor(cursorEl, cursorLabel) {
  const supportsFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!supportsFinePointer || !cursorEl || prefersReducedMotion()) return;

  document.body.classList.add('has-custom-cursor');
  const xTo = gsap.quickTo(cursorEl, 'x', { duration: 0.16, ease: 'power3.out' });
  const yTo = gsap.quickTo(cursorEl, 'y', { duration: 0.16, ease: 'power3.out' });

  window.addEventListener('pointermove', (e) => {
    xTo(e.clientX);
    yTo(e.clientY);
    cursorEl.classList.add('is-visible');
    const interactive = e.target.closest?.('[data-cursor]');
    if (interactive) {
      cursorLabel.textContent = interactive.dataset.cursor;
      cursorEl.classList.add('is-active');
    } else {
      cursorEl.classList.remove('is-active');
    }
  });

  document.addEventListener('mouseleave', () => cursorEl.classList.remove('is-visible'));
}

let toastTimer = null;
export function showToast(message) {
  let toast = document.getElementById('zolo-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'zolo-toast';
    toast.className = 'zolo-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

export function loadWishlist() {
  try {
    const raw = localStorage.getItem('zolo_wishlist_v1');
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveWishlist(items) {
  try {
    localStorage.setItem('zolo_wishlist_v1', JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}
