// Persist the expanded desktop width while preserving mobile and collapsed navigation.
export const SIDEBAR_MIN = 220;
export const SIDEBAR_MAX = 420;
export function clampSidebarWidth(value, viewportWidth) {
  const max = Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, viewportWidth - 400));
  return Math.round(Math.max(SIDEBAR_MIN, Math.min(max, Number(value) || 242)));
}
export function initializeSidebarResize(root, {storage = localStorage, viewport = window} = {}) {
  let stored;
  try { stored = storage.getItem('clinic-sidebar-width'); } catch {}
  let width = clampSidebarWidth(stored, viewport.innerWidth > 800 ? viewport.innerWidth : 1280);
  let dragging = null;
  function apply(save = false) {
    const shell = root.querySelector('.admin-shell');
    if (viewport.innerWidth > 800) width = clampSidebarWidth(width, viewport.innerWidth);
    shell?.style.setProperty('--sidebar', `${width}px`);
    const handle = root.querySelector('[data-sidebar-resize]');
    handle?.setAttribute('aria-valuenow', String(width));
    handle?.setAttribute('aria-valuemax', String(clampSidebarWidth(SIDEBAR_MAX, viewport.innerWidth)));
    if (save) { try { storage.setItem('clinic-sidebar-width', String(width)); } catch {} }
  }
  const enabled = () => viewport.innerWidth > 800 && !root.querySelector('.admin-shell')?.classList.contains('is-collapsed');
  const finish = event => {
    if (!dragging || (event && event.pointerId !== dragging.pointerId)) return;
    const previous = dragging;
    dragging = null;
    if (previous.handle.hasPointerCapture?.(previous.pointerId)) previous.handle.releasePointerCapture(previous.pointerId);
    root.querySelector('.admin-shell')?.classList.remove('is-resizing');
    apply(true);
  };
  root.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-sidebar-resize]');
    if (!handle || !enabled() || event.button !== 0) return;
    event.preventDefault();
    dragging = {handle, pointerId:event.pointerId};
    handle.setPointerCapture(event.pointerId);
    root.querySelector('.admin-shell')?.classList.add('is-resizing');
  });
  root.addEventListener('pointermove', event => {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    width = event.clientX;
    apply();
  });
  root.addEventListener('pointerup', finish);
  root.addEventListener('pointercancel', finish);
  root.addEventListener('lostpointercapture', () => finish());
  root.addEventListener('keydown', event => {
    if (!event.target.matches('[data-sidebar-resize]') || !enabled()) return;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();event.stopPropagation();
    width = event.key === 'Home' ? SIDEBAR_MIN : event.key === 'End' ? SIDEBAR_MAX : width + (event.key === 'ArrowRight' ? 10 : -10);
    apply(true);
  });
  viewport.addEventListener('resize', () => apply());
  return () => { if (dragging) finish(); apply(); };
}
