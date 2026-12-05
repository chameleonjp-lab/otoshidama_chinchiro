// Keep native single taps (including rapid wager changes), text entry and vertical scrolling.
export function installTouchControls(doc, win) {
  const active = new Map();
  const capture = { capture: true, passive: false };
  const cancel = event => { if (event.cancelable) event.preventDefault(); };
  let rejectTap = false;
  let multipleFingers = false;
  let edgeStart = null;

  doc.addEventListener('pointerdown', event => {
    if (active.size === 0) rejectTap = false;
    if (event.pointerType !== 'touch') return;
    if (active.size > 0) rejectTap = true;
    active.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp });
  }, true);

  function moved(event, start) {
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10;
  }
  doc.addEventListener('pointermove', event => {
    const start = active.get(event.pointerId);
    if (start && moved(event, start)) rejectTap = true;
  }, true);
  doc.addEventListener('pointercancel', event => {
    if (active.delete(event.pointerId)) rejectTap = true;
  }, true);
  doc.addEventListener('pointerup', event => {
    const start = active.get(event.pointerId);
    if (!start) return;
    active.delete(event.pointerId);
    if (event.timeStamp - start.time >= 500 || moved(event, start)) rejectTap = true;
    if (rejectTap) {
      cancel(event);
      event.stopPropagation(); // Wager buttons act on pointerup.
    }
  }, capture);
  doc.addEventListener('click', event => {
    if (rejectTap && (event.pointerType === 'touch' || event.detail > 0)) {
      cancel(event);
      event.stopPropagation();
    }
  }, capture);

  doc.addEventListener('touchstart', event => {
    multipleFingers = event.touches.length > 1;
    if (multipleFingers) {
      rejectTap = true;
      cancel(event);
      return;
    }
    const { clientX: x, clientY: y } = event.touches[0];
    edgeStart = x <= 20 || x >= win.innerWidth - 20 ? { x, y } : null;
    // Safari can claim a history swipe at touchdown. Keep native taps on
    // buttons and inputs at the edge; cancel their horizontal drag below.
    if (edgeStart && !event.target.closest?.('a,button,input')) cancel(event);
  }, capture);
  doc.addEventListener('touchmove', event => {
    if (multipleFingers || event.touches.length > 1) {
      cancel(event);
    } else if (edgeStart && event.touches.length === 1) {
      const touch = event.touches[0];
      const dx = Math.abs(touch.clientX - edgeStart.x);
      if (dx >= 4 && dx > Math.abs(touch.clientY - edgeStart.y)) {
        rejectTap = true;
        cancel(event);
      }
    }
  }, capture);
  function finishTouch(event) {
    if (multipleFingers) cancel(event);
    if (event.touches.length === 0) {
      multipleFingers = false;
      edgeStart = null;
    }
  }
  doc.addEventListener('touchend', finishTouch, capture);
  doc.addEventListener('touchcancel', finishTouch, capture);
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) {
    doc.addEventListener(type, cancel, capture);
  }
  doc.addEventListener('contextmenu', event => {
    if (active.size || event.pointerType === 'touch' || !event.target.closest?.('input')) cancel(event);
  }, capture);

  function reset() {
    active.clear();
    multipleFingers = false;
    edgeStart = null;
    rejectTap = false;
  }
  win.addEventListener('pagehide', reset);
  win.addEventListener('blur', reset);
}
