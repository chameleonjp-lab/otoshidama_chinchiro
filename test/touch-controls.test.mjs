import assert from 'node:assert/strict';
import test from 'node:test';
import { installTouchControls } from '../src/ui/touch-controls.js';

function controls() {
  const listeners = new Map();
  const doc = { addEventListener: (type, handler) => listeners.set(type, handler) };
  installTouchControls(doc, { ...doc, innerWidth: 402 });
  return (type, properties = {}) => {
    const event = {
      cancelable: true, pointerType: 'touch', pointerId: 1, clientX: 180, clientY: 320,
      target: { closest: () => null }, timeStamp: 0, detail: 1,
      preventDefault() { this.prevented = true; },
      stopPropagation() { this.stopped = true; },
      ...properties
    };
    listeners.get(type)(event);
    return event;
  };
}

test('long holds and multi-finger lifts cannot activate buttons; single taps recover immediately', () => {
  const send = controls();
  send('pointerdown');
  assert.ok(send('pointerup', { timeStamp: 600 }).stopped);
  assert.ok(send('click').stopped);
  send('pointerdown');
  send('pointerdown', { pointerId: 2 });
  assert.ok(send('pointerup').stopped);
  assert.ok(send('pointerup', { pointerId: 2 }).stopped);
  assert.ok(send('click').stopped);
  assert.ok(!send('click', { detail: 0, pointerType: '' }).stopped, 'keyboard activation');
  for (let i = 0; i < 3; i++) {
    send('pointerdown', { timeStamp: i * 100 });
    assert.ok(!send('pointerup', { timeStamp: i * 100 + 45 }).stopped);
    assert.ok(!send('click').stopped);
  }
});

test('both screen edges reject horizontal swipes and a pinch stays cancelled until the last lift', () => {
  const send = controls();
  const finger = x => ({ clientX: x, clientY: 100 });
  for (const [start, end] of [[2, 80], [400, 320]]) {
    assert.ok(send('touchstart', { touches: [finger(start)] }).prevented);
    assert.ok(send('touchmove', { touches: [finger(end)] }).prevented);
    send('touchend', { touches: [] });
    const button = { closest: () => ({}) };
    assert.ok(!send('touchstart', { touches: [finger(start)], target: button }).prevented);
    assert.ok(send('touchmove', { touches: [finger(end)], target: button }).prevented);
    send('touchend', { touches: [] });
  }
  assert.ok(send('touchstart', { touches: [finger(150), finger(200)] }).prevented);
  assert.ok(send('touchend', { touches: [finger(150)] }).prevented);
  assert.ok(send('touchmove', { touches: [finger(160)] }).prevented);
  send('touchend', { touches: [] });
  assert.ok(!send('touchstart', { touches: [finger(160)] }).prevented);
  assert.ok(!send('touchmove', { touches: [{clientX:160,clientY:130}] }).prevented);
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu']) {
    assert.ok(send(type).prevented);
  }
});
