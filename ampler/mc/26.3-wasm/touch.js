/* 栖页 26.3 touch controls. The 1.8.8 u53 touch layout and gestures (as in 1.12.2 Touch's touch.js),
 * except ATK, USE, JMP and SNK, which keep Eaglercraft 26.3's own look, place and behaviour (held: attack,
 * use, jump, sneak); USE also gives right clicks on screens opened from a world. 26.3 is WebAssembly, so
 * this works through DOM events only:
 * - 26.3's own in-world touch buttons are off: its "Touch Controls" option is set to false in
 *   its options before the game reads them. Its touch handling in menus (and its own text input) stays.
 * - In a world 26.3 asks for Pointer Lock. The lock is answered here without a real one (touch has
 *   none on iPad), which tells this script whether a world or a menu is showing, and lets 26.3
 *   turn the camera from mousemove movementX/Y.
 * - Keys are KeyboardEvents, attack/use/pick block mouse buttons, at the crosshair.
 */
(() => {
 'use strict';
 const enabled = navigator.maxTouchPoints > 0 || new URLSearchParams(location.search).has('touch');
 const state = window.Qiye263Touch = { enabled, grabbed: false };
 if (!enabled) return;

 // 26.3 keeps its options as gzip + base64 in localStorage ("<namespace>.g"). Touch Controls is set off
 // there before the game starts: WebAssembly.instantiate waits for it (a first start gets only that line,
 // the game adds the rest).
 const OPTIONS = '_ampler_26_3.g', OFF = 'eaglerTouchControls:false';
 let guiScaleSetting = 0;
 const readGuiScale = text => { const m = /^guiScale:(\d+)/m.exec(text); if (m) { guiScaleSetting = Number(m[1]); positionAll(); } };
 const touchOff = text => /^eaglerTouchControls:/m.test(text) ? text.replace(/^eaglerTouchControls:.*$/m, OFF) : text.replace(/\n*$/, '\n' + OFF + '\n');
 const gzip = (data, mode) => new Response(new Blob([data]).stream().pipeThrough(mode)).arrayBuffer();
 const unpack = async value => new TextDecoder().decode(await gzip(Uint8Array.from(atob(value), c => c.charCodeAt(0)), new DecompressionStream('gzip')));
 const pack = async text => { let s = ''; for (const b of new Uint8Array(await gzip(new TextEncoder().encode(text), new CompressionStream('gzip')))) s += String.fromCharCode(b); return btoa(s); };
 const ready = (async () => {
  const value = localStorage.getItem(OPTIONS), text = value ? await unpack(value) : 'version:5023\n';
  const next = touchOff(text);
  if (!value || next !== text) localStorage.setItem(OPTIONS, await pack(next));
  return text;
 })().catch(() => '');
 ready.then(readGuiScale);
 const instantiate = WebAssembly.instantiate;
 WebAssembly.instantiate = function () { return ready.then(() => instantiate.apply(this, arguments)); };
 // The GUI Scale option, at start and whenever the game saves its options.
 const setItem = Storage.prototype.setItem;
 Storage.prototype.setItem = function (key, value) {
  if (key === OPTIONS && this === localStorage) unpack(value).then(readGuiScale, () => {});
  return setItem.apply(this, arguments);
 };

 // Pointer Lock without a real lock: 26.3 asks for it when a world takes the input, and leaves it for menus.
 let lockElement = null;
 Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => lockElement });
 const lockChanged = () => setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0);
 Element.prototype.requestPointerLock = function () { if (lockElement !== this) { lockElement = this; lockChanged(); setGrabbed(true); } return Promise.resolve(); };
 Document.prototype.exitPointerLock = function () { if (lockElement) { lockElement = null; lockChanged(); setGrabbed(false); } };

 let grabbed = false, fromWorld = false, canvas = null, ui = null, slotTouch = null, cameraId = null, selectedSlot = -1;
 const holds = new Map(), pointers = new Map(), holding = new Map(), generated = new WeakSet();
 const english = (() => { try { return localStorage.getItem('qiye-language') === 'en'; } catch { return false; } })();
 const label = (zh, en) => english ? en : zh;
 const keys = { forward: ['KeyW', 'w', 87], back: ['KeyS', 's', 83], left: ['KeyA', 'a', 65], right: ['KeyD', 'd', 68], jump: ['Space', ' ', 32], sneak: ['ShiftLeft', 'Shift', 16], sprint: ['ControlLeft', 'Control', 17], inventory: ['KeyE', 'e', 69], pause: ['Escape', 'Escape', 27], chat: ['KeyT', 't', 84], perspective: ['F5', 'F5', 116], debug: ['F3', 'F3', 114], drop: ['KeyQ', 'q', 81] };
 // [u, v, width, height = width] in touch_gui.png, as drawn by the 1.8.8 client.
 const sprites = { pause: [0, 0, 18], chat: [0, 18, 18], close: [0, 36, 18], paste: [218, 148, 18], copy: [218, 166, 18], 'up-left': [18, 0, 18], 'up-right': [18, 18, 18], pick: [36, 20, 20], up: [56, 0, 22], left: [56, 22, 22], down: [56, 44, 22], right: [56, 66, 22], perspective: [218, 184, 18], debug: [218, 220, 18], dots: [234, 0, 22] };
 const sheet = new Image();
 const TAP_MS = 350, HOTBAR_DROP_MS = 1200;
 // 1.8.8 feeds touch movement in canvas pixels to the camera (CSS px × device pixel ratio).
 const LOOK = window.devicePixelRatio || 1;
 let cursorX = 0, cursorY = 0;

 function setGrabbed(value) { if (value === grabbed) return; grabbed = state.grabbed = value; if (value) { fromWorld = true; noShrink = false; } releaseAll(); render(); }
 function key(type, code, keyName, keyCode) {
  const e = new KeyboardEvent(type, { bubbles: true, cancelable: true, code, key: keyName, keyCode, which: keyCode, location: code === 'ShiftLeft' || code === 'ControlLeft' ? 1 : 0 });
  generated.add(e); window.dispatchEvent(e);
 }
 const keyAction = (type, name) => key(type, ...(keys[name] || ['Digit' + name, name, 48 + Number(name)]));
 // 26.3 reads movementX/Y while locked, and only takes events whose position changes: the cursor
 // position moves with the camera, wrapped inside the canvas.
 function mouse(type, button = 0, dx = 0, dy = 0) {
  if (!canvas) return; const r = canvas.getBoundingClientRect();
  cursorX = ((cursorX + dx) % r.width + r.width) % r.width; cursorY = ((cursorY + dy) % r.height + r.height) % r.height;
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: r.left + cursorX, clientY: r.top + cursorY, button, buttons: type === 'mouseup' ? 0 : button === 2 ? 2 : button === 1 ? 4 : 1, movementX: dx, movementY: dy });
  Object.defineProperties(e, { movementX: { value: dx }, movementY: { value: dy } }); generated.add(e); canvas.dispatchEvent(e);
 }
 function action(name, down) {
  if (name.startsWith('mouse')) mouse(down ? 'mousedown' : 'mouseup', Number(name.slice(5)));
  else keyAction(down ? 'keydown' : 'keyup', name);
 }
 function hold(name, id) { let owners = holds.get(name); if (!owners) holds.set(name, owners = new Set()); if (owners.has(id)) return; owners.add(id); if (owners.size === 1) action(name, true); if (name === 'forward') renderWalk(); }
 function release(name, id) { const owners = holds.get(name); if (!owners?.delete(id)) return; if (!owners.size) { holds.delete(name); action(name, false); if (name === 'forward') renderWalk(); } }
 function releaseAll() {
  endSlotTouch(); pointers.clear(); cameraId = null; holding.clear();
  for (const name of holds.keys()) action(name, false); holds.clear(); renderWalk();
  useHeld = useOnce = false; rightTouches.clear();
  ui?.querySelectorAll('.pressed').forEach(e => { e.classList.remove('pressed'); redraw(e); });
 }
 function pulse(name) { const id = Symbol(); hold(name, id); setTimeout(() => release(name, id), 70); }
 // Ctrl + a letter, as a keyboard sends it (copy, paste).
 function ctrlKey(letter) {
  const code = 'Key' + letter.toUpperCase(), keyCode = letter.toUpperCase().charCodeAt(0);
  keyAction('keydown', 'sprint');
  for (const type of ['keydown', 'keyup']) { const e = new KeyboardEvent(type, { bubbles: true, cancelable: true, code, key: letter, keyCode, which: keyCode, ctrlKey: true }); generated.add(e); window.dispatchEvent(e); }
  keyAction('keyup', 'sprint');
 }

 // Typing, as in 1.8.8: tapping a text field opens the keyboard. While a text field has the input, 26.3
 // lays a touch zone (a div) over it, and types through its own hidden text box, which it focuses (by
 // script) when the zone is touched. iPad opens the keyboard reliably only for a field the finger lands
 // on, so a see-through text field lies over the zone: its touches go on to the zone, the finger's own
 // focus brings the keyboard up, and the focus moves on to the game's text box. X closes the keyboard
 // first, then the menu.
 let keyboardOpen = false, lastTouch = 0, zone = null, zoneAtStart = false;
 const gameInput = () => [...document.querySelectorAll('input,textarea')].find(el => el.isConnected && !ours(el)) || null;
 const isKeyboardField = t => t instanceof Element && t.matches('#qiye263-touch [data-keyboard]');
 document.addEventListener('focusin', e => {
  if (!isKeyboardField(e.target)) return;
  setTimeout(() => {
   const input = gameInput(); if (input) input.focus({ preventScroll: true }); else e.target.blur();
   keyboardOpen = !!input && document.activeElement === input; render();
  }, 50);
 }, true);
 document.addEventListener('focusout', e => {
  if (e.target !== gameInput()) return;
  // Chat takes the input back right away after its new layout; the profile does not.
  if (shrunk && performance.now() - shrunkAt < 600) setTimeout(() => { if (document.activeElement !== gameInput()) noShrink = true; }, 300);
  keyboardOpen = false; setTimeout(render, 0);
 }, true);
 // The zone: the div next to the game's canvas; shown, and placed over the text field, while one has the input.
 const placeField = () => {
  if (!ui) return; const field = ui.querySelector('[data-keyboard]'), r = zone?.style.display !== 'none' && zone?.getBoundingClientRect();
  field.hidden = grabbed || !r?.width;
  if (field.hidden) { if (document.activeElement === field) field.blur(); return; }
  Object.assign(field.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
 };
 const zoneObserver = new MutationObserver(placeField);
 function watchZone() {
  const next = canvas && [...canvas.parentElement.children].find(el => el.tagName === 'DIV') || null; if (next === zone) return;
  zone = next; zoneObserver.disconnect(); if (zone) zoneObserver.observe(zone, { attributes: true, attributeFilter: ['style'] });
 }
 // 1.8.8 draws the game in the part of the screen the keyboard leaves free (the visual viewport). Here the
 // page shrinks to that part and 26.3 lays its screen out again, but only when the keyboard covers the
 // text field: some screens (the profile) build themselves anew on a resize and their field loses the
 // input, which closes the keyboard. If that happens anyway, menus stop shrinking until the next world.
 // The game's text box moves to the top, so iPad has no reason to scroll the page (which would also move
 // where the buttons take taps).
 let shrunk = false, shrunkAt = 0, noShrink = false;
 function fitKeyboard() {
  const v = window.visualViewport, input = gameInput();
  if (input) for (const el of [input, input.form]) if (el && el.style.bottom !== 'auto') { el.style.top = '0'; el.style.bottom = 'auto'; }
  const typing = !!input && (document.activeElement === input || isKeyboardField(document.activeElement));
  const r = zone?.style.display !== 'none' && zone?.getBoundingClientRect();
  const shrink = !!v && typing && !noShrink && innerHeight - v.height > 80 && (shrunk || r?.bottom > v.height);
  if (shrink && !shrunk) shrunkAt = performance.now();
  shrunk = shrink; const height = shrink ? Math.round(v.height) + 'px' : '100%';
  for (const el of [document.documentElement, document.body]) if (el.style.height !== height) el.style.height = height;
  if (scrollX || scrollY) scrollTo(0, 0);
 }
 for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, () => setTimeout(fitKeyboard, 50));
 function closeMenu() {
  const input = gameInput();
  if (keyboardOpen && input && document.activeElement === input) { input.blur(); keyboardOpen = false; render(); return; }
  pulse('pause');
 }
 // Paste reads the clipboard during the tap (Safari asks first) and types it into the game's text box;
 // without clipboard access the game gets Ctrl+V and reads the clipboard itself.
 function paste() {
  const input = gameInput(); if (!input) return;
  if (!navigator.clipboard?.readText) { ctrlKey('v'); return; }
  navigator.clipboard.readText().then(text => {
   text = text.replace(/\r?\n/g, ' '); if (!text) return;
   if (document.activeElement !== input) input.focus({ preventScroll: true });
   if (!document.execCommand('insertText', false, text)) ctrlKey('v');
  }, () => ctrlKey('v'));
 }
 // Copy: the game writes the clipboard a frame later, after the tap, which Safari refuses. So the tap
 // starts the write with text still to come, and the game's own write supplies it.
 let pendingCopy = null;
 const clipboard = navigator.clipboard, writeText = clipboard?.writeText?.bind(clipboard);
 if (writeText) clipboard.writeText = text => { const p = pendingCopy; if (!p) return writeText(text); pendingCopy = null; clearTimeout(p.timer); p.resolve(new Blob([String(text)], { type: 'text/plain' })); return Promise.resolve(); };
 function copy() {
  if (window.ClipboardItem && clipboard?.write) {
   pendingCopy?.reject(); const blob = new Promise((resolve, reject) => { pendingCopy = { resolve, reject }; });
   // Nothing selected: the game writes nothing, and the clipboard keeps what it had.
   const p = pendingCopy; p.timer = setTimeout(() => { if (pendingCopy === p) { pendingCopy = null; p.reject(); } }, 1500);
   clipboard.write([new ClipboardItem({ 'text/plain': blob })]).catch(() => {});
  }
  ctrlKey('c');
 }
 for (const type of ['focusin', 'focusout']) document.addEventListener(type, () => setTimeout(fitKeyboard, 0), true);
 // ?kbdebug: a readout of taps, focus and scrolling, for checking the keyboard on a real iPad.
 if (/[?&]kbdebug/.test(location.search)) {
  const out = document.createElement('pre'), lines = [];
  out.style.cssText = 'position:fixed;left:4px;top:120px;z-index:2147483647;margin:0;padding:4px;font:11px monospace;color:#ff0;background:#000b;pointer-events:none;white-space:pre-wrap;max-width:60vw';
  const name = el => !el ? '-' : el === gameInput() ? 'GAME' : isKeyboardField(el) ? 'FIELD' : el.tagName + (el.id ? '#' + el.id : '');
  const show = what => { const v = window.visualViewport; lines.push(`${Math.round(performance.now() / 100) / 10}s ${what}`); lines.splice(0, lines.length - 14);
   out.textContent = lines.join('\n') + `\nactive=${name(document.activeElement)} scroll=${scrollX},${scrollY} vv=${v ? `${Math.round(v.offsetTop)}/${Math.round(v.height)}/${innerHeight}` : '-'}`; if (!out.isConnected) document.body?.append(out); };
  for (const type of ['touchstart', 'touchend']) window.addEventListener(type, e => show(`${type} ${name(e.target)}`), true);
  for (const type of ['focusin', 'focusout']) document.addEventListener(type, e => show(`${type} ${name(e.target)}`), true);
  window.visualViewport?.addEventListener('resize', () => show('viewport resize'));
 }

 // ATK, USE, JMP (38 GUI units square) and SNK (32) as 26.3 draws them: a 1-unit light border, a dark fill, the
 // label in Minecraft's font with its shadow. Glyphs: 5 × 7, one unit apart.
 const GLYPHS = { A: ['.###.', '#...#', '#####', '#...#', '#...#', '#...#', '#...#'], T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'], K: ['#...#', '#..#.', '###..', '#..#.', '#...#', '#...#', '#...#'], U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], S: ['.####', '#....', '.###.', '....#', '....#', '#...#', '.###.'], E: ['#####', '#....', '###..', '#....', '#....', '#....', '#####'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'], J: ['....#', '....#', '....#', '....#', '....#', '#...#', '.###.'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'], P: ['####.', '#...#', '####.', '#....', '#....', '#....', '#....'] };
 function drawNative(el) {
  const size = Number(el.dataset.size), g = el.getContext('2d'), text = el.dataset.native, pressed = el.parentElement.classList.contains('pressed');
  el.width = el.height = size; g.clearRect(0, 0, size, size);
  g.fillStyle = pressed ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.33)'; g.fillRect(1, 1, size - 2, size - 2);
  g.fillStyle = 'rgba(213,213,213,0.78)'; g.fillRect(0, 0, size, 1); g.fillRect(0, size - 1, size, 1); g.fillRect(0, 1, 1, size - 2); g.fillRect(size - 1, 1, 1, size - 2);
  const x0 = Math.floor((size - (text.length * 6 - 1)) / 2), y0 = Math.floor((size - 7) / 2);
  for (const [color, off] of [['#3f3f3f', 1], ['#ffffff', 0]]) {
   g.fillStyle = color;
   [...text].forEach((c, i) => GLYPHS[c].forEach((row, y) => [...row].forEach((p, x) => { if (p === '#') g.fillRect(x0 + i * 6 + x + off, y0 + y + off, 1, 1); })));
  }
 }

 const isNative = b => !!b?.querySelector?.('.native');
 function redraw(b) { const c = b?.querySelector?.('.native'); if (c) drawNative(c); }

 function render() {
  if (!ui) return;
  ui.hidden = !canvas || window.__eaglerMenuReady !== true;
  ui.querySelector('#qiye263-world').hidden = !grabbed;
  ui.querySelector('#qiye263-slots').hidden = !grabbed;
  ui.querySelector('#qiye263-menu-top').hidden = grabbed;
  ui.querySelector('#qiye263-game-top').hidden = !grabbed;
  // 1.8.8: copy and paste while typing.
  const typing = !!gameInput(); ui.querySelectorAll('[data-typing]').forEach(b => b.hidden = !typing);
  watchZone(); placeField(); fitKeyboard();
  // USE also on the screens opened from a world (inventory, chests), for right clicks.
  const use = ui.querySelector('[data-use]'); use.hidden = !grabbed && !fromWorld;
  if (!grabbed) { use.classList.toggle('pressed', useHeld || useOnce); redraw(use); }
  ui.dataset.mode = grabbed ? 'world' : 'menu';
  positionAll();
 }
 function renderWalk() { if (ui) ui.querySelectorAll('[data-walk-only]').forEach(b => b.hidden = !holds.has('forward')); }
 function drawArt(el) {
  const [u, v, w, h = w] = sprites[el.dataset.art]; el.width = w; el.height = h;
  if (sheet.complete && sheet.naturalWidth) el.getContext('2d').drawImage(sheet, u, v, w, h, 0, 0, w, h);
 }
 // GUI scale as Minecraft picks it (the largest that keeps 320 × 240 units, capped by the GUI Scale
 // option), on the canvas' own pixels; one GUI unit in CSS px drives every size and place.
 function positionAll() {
  if (!ui || !canvas || !canvas.width) return; const r = canvas.getBoundingClientRect();
  let factor = 1; while (factor !== guiScaleSetting && canvas.width / (factor + 1) >= 320 && canvas.height / (factor + 1) >= 240) factor++;
  const unit = factor * r.width / canvas.width, width = Math.ceil(canvas.width / factor);
  const slots = ui.querySelector('#qiye263-slots');
  slots.style.left = (r.left + (Math.floor(width / 2) - 90) * unit) + 'px';
  slots.style.bottom = (innerHeight - r.bottom + unit) + 'px';
  slots.style.setProperty('--slot', 20 * unit + 'px');
  ui.style.setProperty('--u', unit);
 }
 // 1.8.8 TouchControls.update: a finger that slides off its button onto another visible hold button
 // switches to it; off every button it keeps the last one.
 const holdAt = (x, y) => document.elementsFromPoint(x, y).map(el => el.closest?.('#qiye263-touch [data-hold]')).find(b => b && !b.hidden) || null;
 function moveHold(id, next) {
  const prev = holding.get(id); if (prev === next) return;
  const before = prev ? prev.dataset.hold.split(' ') : [], after = next.dataset.hold.split(' ');
  for (const n of after) if (!before.includes(n)) hold(n, id);
  for (const n of before) if (!after.includes(n)) release(n, id);
  prev?.classList.remove('pressed'); next.classList.add('pressed'); holding.set(id, next);
  redraw(prev); redraw(next);
 }
 function endHold(id) { const b = holding.get(id); if (!b) return; holding.delete(id); for (const n of b.dataset.hold.split(' ')) release(n, id); b.classList.remove('pressed'); redraw(b); }
 function bindHold(button) {
  button.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !grabbed) return; e.preventDefault(); e.stopPropagation(); button.setPointerCapture(e.pointerId); moveHold(e.pointerId, button); });
  // ATK, USE, JMP and SNK stay on the button they were pressed on, as in 26.3.
  button.addEventListener('pointermove', e => { if (!holding.has(e.pointerId) || isNative(button)) return; e.preventDefault(); const b = holdAt(e.clientX, e.clientY); if (b && !isNative(b)) moveHold(e.pointerId, b); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, e => { e.preventDefault(); endHold(e.pointerId); });
 }
 // 1.8.8 hotbar: touching a slot selects it and sliding follows the finger. A quick tap on the already
 // selected slot drops one item; holding drops the whole stack. "⋯" opens the inventory.
 function endSlotTouch() { if (slotTouch) { clearInterval(slotTouch.timer); slotTouch = null; } }
 function dropStack() { const id = Symbol(); hold('sprint', id); pulse('drop'); setTimeout(() => release('sprint', id), 200); }
 function selectSlot(slot) { selectedSlot = slot; pulse(String(slot + 1)); }
 function bindSlots(box) {
  const slotAt = x => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(9, Math.floor((x - r.left) / (r.width / 10)))); };
  box.addEventListener('pointerdown', e => {
   if (e.pointerType === 'mouse' || slotTouch) return; e.preventDefault(); e.stopPropagation(); box.setPointerCapture(e.pointerId);
   const slot = slotAt(e.clientX);
   if (slot === 9) { pulse('inventory'); return; }
   const touch = slotTouch = { id: e.pointerId, slot, time: performance.now(), same: selectedSlot === slot }; selectSlot(slot);
   touch.timer = setInterval(() => { if (performance.now() - touch.time >= HOTBAR_DROP_MS) { touch.time = performance.now(); touch.same = false; dropStack(); } }, 100);
  });
  box.addEventListener('pointermove', e => {
   const touch = slotTouch; if (touch?.id !== e.pointerId) return; e.preventDefault(); const slot = slotAt(e.clientX);
   if (slot !== touch.slot) { touch.slot = slot; touch.same = false; touch.time = performance.now(); if (slot < 9) selectSlot(slot); }
  });
  const end = e => { const touch = slotTouch; if (touch?.id !== e.pointerId) return; e.preventDefault(); const tap = e.type === 'pointerup' && touch.same && performance.now() - touch.time < TAP_MS; endSlotTouch(); if (tap) pulse('drop'); };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(type, end);
 }
 // In a world a finger on the screen only turns the camera (attack and use are ATK and USE, as in
 // 26.3): the first finger down turns it; when it lifts, the next finger that moves takes over (1.8.8).
 function bindCanvas() {
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
   if (!grabbed || e.pointerType === 'mouse') return; e.preventDefault(); canvas.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (cameraId === null) cameraId = e.pointerId;
  });
  canvas.addEventListener('pointermove', e => {
   const p = pointers.get(e.pointerId); if (!p) return; e.preventDefault();
   const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
   if (cameraId === null) cameraId = e.pointerId;
   if (grabbed && cameraId === e.pointerId && (dx || dy)) mouse('mousemove', 0, dx * LOOK, dy * LOOK);
  });
  const end = e => { if (!pointers.delete(e.pointerId)) return; if (cameraId === e.pointerId) cameraId = null; };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, end);
 }
 // 26.3's own touch and mouse handling never sees touches on these controls, nor touches in a world
 // (the browser's mouse events made from touches included); in menus it gets the screen as before.
 const ours = t => t instanceof Element && !!t.closest('#qiye263-touch');
 // USE on screens opened from a world: while it is held, a touch on the screen is a right click there
 // (taking items out of a bundle, placing one item); tapped on its own, it makes the next touch one.
 let useHeld = false, useOnce = false, useUsed = false, useDownAt = 0;
 const rightTouches = new Set();
 function bindUse(button) {
  button.addEventListener('pointerdown', e => { if (grabbed || e.pointerType === 'mouse') return; e.preventDefault(); button.setPointerCapture(e.pointerId); useHeld = true; useUsed = false; useDownAt = performance.now(); render(); });
  for (const type of ['pointerup', 'pointercancel']) button.addEventListener(type, e => {
   if (grabbed || !useHeld) return; useHeld = false;
   if (type === 'pointerup' && !useUsed && performance.now() - useDownAt < TAP_MS) useOnce = !useOnce; render();
  });
 }
 function guiMouse(type, t, button, buttons) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY, button, buttons });
  generated.add(e); canvas.dispatchEvent(e);
 }
 // The see-through field's touches, sent on to the zone under it (as plain objects: iPad has no Touch constructor).
 function forwardTouch(e) {
  const list = touches => Object.assign([...touches].map(t => ({ identifier: t.identifier, target: zone, clientX: t.clientX, clientY: t.clientY, pageX: t.pageX, pageY: t.pageY, screenX: t.screenX, screenY: t.screenY, radiusX: t.radiusX, radiusY: t.radiusY, rotationAngle: t.rotationAngle, force: t.force })), { item(i) { return this[i] ?? null; } });
  const f = new Event(e.type, { bubbles: true, cancelable: true });
  for (const k of ['touches', 'targetTouches', 'changedTouches']) Object.defineProperty(f, k, { value: list(e[k]) });
  generated.add(f); zone.dispatchEvent(f);
 }
 // A touch on a menu screen with USE held (or tapped just before): a right click there.
 function rightClick(e) {
  const start = e.type === 'touchstart', end = e.type === 'touchend' || e.type === 'touchcancel', changed = [...e.changedTouches];
  if (start && (useHeld || useOnce) && fromWorld) { changed.forEach(t => rightTouches.add(t.identifier)); useUsed = true; useOnce = false; render(); }
  const right = changed.filter(t => rightTouches.has(t.identifier)); if (!right.length) return false;
  e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault();
  for (const t of right) {
   if (start) { guiMouse('mousemove', t, 0, 0); guiMouse('mousedown', t, 2, 2); }
   else if (end) { guiMouse('mouseup', t, 2, 0); rightTouches.delete(t.identifier); }
   else guiMouse('mousemove', t, 0, 2);
  }
  return true;
 }
 // Copy and paste must run inside the touch itself (iPad opens the clipboard only then): on touchend for
 // fingers, pointerup for a mouse.
 const gestures = { paste, copy };
 const gestureOf = t => t instanceof Element && t.closest('#qiye263-touch [data-gesture]');
 for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, e => {
  if (generated.has(e)) return;
  const field = isKeyboardField(e.target);
  if (field) lastTouch = performance.now();
  if (!grabbed && (field || e.target === canvas) && rightClick(e)) return;
  // On the see-through field, only a lifted touch keeps its default (the focus that brings the keyboard up).
  if (field) { e.stopImmediatePropagation(); if (zone) forwardTouch(e); if (type === 'touchmove' && e.cancelable) e.preventDefault(); }
  else if (ours(e.target) || (grabbed && e.target === canvas)) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }
  // A tap on a text field that did not have the input: the zone comes only now, so the field is focused during the tap.
  else if (!grabbed && e.target === canvas && ui) {
   const f = ui.querySelector('[data-keyboard]');
   if (type === 'touchstart') zoneAtStart = !f.hidden;
   else if (type === 'touchend' && !e.touches.length) { placeField(); if (!zoneAtStart && !f.hidden) f.focus({ preventScroll: true }); }
  }
  const g = type === 'touchend' && gestureOf(e.target); if (g && !g.hidden) gestures[g.dataset.gesture]();
 }, { capture: true, passive: false });
 window.addEventListener('pointerup', e => { const g = e.pointerType === 'mouse' && gestureOf(e.target); if (g && !g.hidden) gestures[g.dataset.gesture](); }, true);
 // Touches on the controls are cancelled, so they send no mouse events or clicks: taps are pointerup.
 // A mouse on the see-through field works the game as before; the mouse events a touch makes there are
 // left alone (they focus the field).
 for (const type of ['mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'contextmenu']) window.addEventListener(type, e => {
  if (!ours(e.target)) return; e.stopImmediatePropagation();
  if (!isKeyboardField(e.target)) { e.preventDefault(); return; }
  if (performance.now() - lastTouch < 1000) return;
  e.preventDefault(); const f = new MouseEvent(type, e); generated.add(f); canvas.dispatchEvent(f);
 }, true);
 window.addEventListener('wheel', e => { if (!isKeyboardField(e.target)) return; e.stopImmediatePropagation(); e.preventDefault(); const f = new WheelEvent('wheel', e); generated.add(f); canvas.dispatchEvent(f); }, { capture: true, passive: false });
 for (const type of ['selectstart', 'contextmenu']) document.addEventListener(type, e => { if (ours(e.target) || e.target === canvas) e.preventDefault(); }, true);
 const onTap = (el, run) => el.addEventListener('pointerup', e => { e.preventDefault(); run(); });

 function mount() {
  const next = document.querySelector('canvas._eaglercraftX_canvas_element') || document.querySelector('canvas');
  if (!next || next === canvas || !document.body) return; releaseAll(); canvas = next;
  if (!ui) {
   ui = document.createElement('div'); ui.id = 'qiye263-touch'; ui.hidden = true;
   const button = (text, attr = '') => `<button type="button" ${attr}>${text}</button>`;
   const art = name => `<canvas class="art" data-art="${name}" aria-hidden="true"></canvas>`;
   // place: origin (bl/br/tc), x, y and size in GUI units, from the 1.8.8 control table.
   const icon = (name, zh, en, attrs, [origin, x, y, size]) => button(art(name), `class="icon" data-o="${origin}" style="--x:${x};--y:${y};--n:${size}" aria-label="${label(zh, en)}" title="${label(zh, en)}" ${attrs}`);
   // 26.3's own: right and bottom distance and size in GUI units, as it draws them.
   const native = (text, zh, en, attrs, [x, y, size = 38]) => button(`<canvas class="native" data-native="${text}" data-size="${size}" aria-hidden="true"></canvas>`, `class="icon" data-o="br" ${attrs} style="--x:${x};--y:${y};--n:${size}" aria-label="${label(zh, en)}" title="${label(zh, en)}"`);
   ui.innerHTML = `<input data-keyboard hidden aria-label="${label('输入框', 'Text field')}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">
    <div id="qiye263-menu-top">${icon('close', '关闭', 'Close', 'data-close', ['tc', -18, 0, 36])}${icon('copy', '复制', 'Copy', 'data-gesture="copy" data-typing hidden', ['tc', 90, 0, 36])}${icon('paste', '粘贴', 'Paste', 'data-gesture="paste" data-typing hidden', ['tc', 144, 0, 36])}</div>
    <div id="qiye263-game-top" hidden>${icon('pause', '暂停', 'Pause', 'data-pulse="pause"', ['tc', -18, 0, 36])}${icon('chat', '聊天', 'Chat', 'data-pulse="chat"', ['tc', 18, 0, 36])}${icon('perspective', '切换视角 F5', 'Perspective F5', 'data-pulse="perspective"', ['tc', 90, 0, 36])}${icon('debug', '调试信息 F3', 'Debug F3', 'data-pulse="debug"', ['tc', 144, 0, 36])}</div>
    <div id="qiye263-world" hidden>${icon('up', '前进', 'Forward', 'data-hold="forward"', ['bl', 60, 109, 44])}${icon('left', '向左', 'Left', 'data-hold="left"', ['bl', 11, 60, 44])}${icon('right', '向右', 'Right', 'data-hold="right"', ['bl', 109, 60, 44])}${icon('down', '后退', 'Back', 'data-hold="back"', ['bl', 60, 11, 44])}
    ${icon('up-left', '左前', 'Forward left', 'data-hold="forward left" data-walk-only hidden', ['bl', 16, 112, 36])}
    ${icon('up-right', '右前', 'Forward right', 'data-hold="forward right" data-walk-only hidden', ['bl', 112, 112, 36])}
    ${icon('pick', '选取所看方块', 'Pick block', 'data-pulse="mouse1"', ['br', 62, 125, 40])}
    ${native('ATK', '攻击／挖掘', 'Attack', 'data-hold="mouse0"', [13, 77])}${native('JMP', '跳跃', 'Jump', 'data-hold="jump"', [13, 27])}${native('SNK', '潜行', 'Sneak', 'data-hold="sneak"', [65, 9, 32])}</div>
    ${native('USE', '使用／放置', 'Use', 'data-hold="mouse2" data-use hidden', [64, 57])}
    <div id="qiye263-slots" hidden>${Array.from({ length: 9 }, (_, i) => button('', `data-slot="${i + 1}" aria-label="${label('物品格', 'Slot')} ${i + 1}"`)).join('')}${button(art('dots'), `aria-label="${label('物品栏', 'Inventory')}"`)}</div>`;
   document.body.append(ui);
   const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = './touch.css?v=20261123-t263f'; document.head.append(style);
   const drawAll = () => ui.querySelectorAll('.art').forEach(drawArt); sheet.onload = drawAll; sheet.src = './controls/touch_gui.png?v=20261123-t263f'; drawAll();
   ui.querySelectorAll('.native').forEach(drawNative);
   bindSlots(ui.querySelector('#qiye263-slots'));
   ui.querySelectorAll('[data-hold]').forEach(bindHold);
   ui.querySelectorAll('[data-pulse]').forEach(b => onTap(b, () => pulse(b.dataset.pulse)));
   bindUse(ui.querySelector('[data-use]'));
   onTap(ui.querySelector('[data-close]'), closeMenu);
  }
  new ResizeObserver(positionAll).observe(canvas); bindCanvas(); render();
 }
 window.addEventListener('resize', positionAll);
 window.addEventListener('blur', releaseAll); window.addEventListener('pagehide', releaseAll);
 document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
 // The canvas is created by the game, and its size follows the window and the device profile.
 // It also adds and removes its text box (typing buttons follow it).
 new MutationObserver(() => { mount(); render(); }).observe(document.documentElement, { childList: true, subtree: true });
 setInterval(() => { mount(); render(); }, 1000);
})();
