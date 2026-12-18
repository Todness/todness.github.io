/* Qiye Eaglercraft u53 touch input / main-menu-only exit, 20261012-input2.
 * The signed game bundle and browser worlds are deliberately left intact.
 */
(() => {
  'use strict';
  if (window.__qiyeGameInput) return;
  window.__qiyeGameInput = '20261012-input2';
  const inputClass = '_eaglercraftX_text_input_element';
  const zoneClass = '_eaglercraftX_keyboard_open_zone';
  const states = new WeakMap();
  const bridged = new WeakSet();
  const isGameInput = node => node instanceof HTMLInputElement && node.classList.contains(inputClass);
  function prepare(input) {
    if (!isGameInput(input)) return null;
    if (!states.has(input)) {
      states.set(input, { composing: false, pending: null, trailing: null });
      input.type = 'text';
      input.inputMode = 'text';
      input.autocomplete = 'off';
      input.autocapitalize = 'off';
      input.spellcheck = false;
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('aria-label', '游戏文字输入');
      input.style.fontSize = '16px';
    }
    return states.get(input);
  }
  // u53 creates and focuses its password input in the same task. A MutationObserver
  // alone runs too late for iOS to select a non-password keyboard on that first tap.
  const nativeFocus = HTMLInputElement.prototype.focus;
  HTMLInputElement.prototype.focus = function (...args) {
    prepare(this);
    return nativeFocus.apply(this, args);
  };
  const stop = event => event.stopImmediatePropagation();
  function reset(input) {
    input.value = ' ';
    input.setSelectionRange(1, 1);
  }
  function commit(input, state, pending) {
    if (state.pending !== pending) return;
    state.pending = null;
    if (!input.isConnected) return;
    reset(input);
    if (pending.text) {
      // Let the game's own beforeinput handler put committed Unicode text into
      // its input queue. Never send the intermediate Pinyin or synthetic key codes.
      const event = new InputEvent('beforeinput', {
        bubbles: true, cancelable: true, inputType: 'insertText', data: pending.text,
      });
      bridged.add(event);
      input.dispatchEvent(event);
    }
    reset(input);
  }
  for (const type of ['compositionstart', 'compositionupdate', 'compositionend',
    'beforeinput', 'input', 'keydown', 'keyup', 'keypress', 'select']) {
    window.addEventListener(type, event => {
      const input = event.target, state = prepare(input);
      if (!state || bridged.has(event)) return;
      if (type === 'compositionstart') {
        if (state.pending) commit(input, state, state.pending);
        state.composing = true; state.trailing = null; stop(event); return;
      }
      if (type === 'compositionupdate') { stop(event); return; }
      if (type === 'compositionend') {
        state.composing = false;
        const pending = { text: event.data || '' };
        state.pending = pending; state.trailing = pending.text;
        stop(event);
        // Safari can deliver the final input event after compositionend.
        // Give that event time to finish before resetting the hidden input.
        setTimeout(() => commit(input, state, pending), 0);
        return;
      }
      if (state.composing || state.pending || event.isComposing || event.keyCode === 229) {
        // Do not preventDefault: the OS must be allowed to update its IME buffer.
        stop(event); return;
      }
      if (type === 'beforeinput' && event.inputType === 'insertFromComposition') {
        event.preventDefault(); stop(event); return;
      }
      if (type === 'input' && state.trailing !== null &&
          (event.data === state.trailing || /Composition/.test(event.inputType || ''))) {
        state.trailing = null; stop(event); reset(input); return;
      }
      if (type === 'keydown' || type === 'beforeinput') state.trailing = null;
      // Ordinary typing, paste, backspace and Enter continue through u53's handlers.
    }, true);
  }

  let zone = null, button = null, zoneObserver = null, leaving = false, mainMenu = false;
  const hookedOptions = new WeakSet();
  function installScreenHook() {
    for (const options of [window.eaglercraftXOptsHints, window.eaglercraftXOpts]) {
      if (!options || typeof options !== 'object' || hookedOptions.has(options)) continue;
      const hooks = { ...options.hooks }, previous = hooks.screenChanged;
      // u53 exposes the actual GUI class through its supported screenChanged hook.
      // Keyboard visibility alone cannot distinguish the title menu from inventory.
      hooks.screenChanged = function (screen, ...args) {
        mainMenu = screen === 'net.minecraft.client.gui.GuiMainMenu' || screen === 'GuiMainMenu';
        positionExit();
        if (typeof previous === 'function') return previous.call(this, screen, ...args);
      };
      options.hooks = hooks;
      hookedOptions.add(options);
    }
  }
  function exitGame(event) {
    if (!mainMenu) { positionExit(); return; }
    event.preventDefault(); stop(event);
    if (leaving) return;
    leaving = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    // Same-origin, same browsing context; no window.open, target=_blank or custom
    // protocol, so a Home Screen app remains inside its existing / manifest scope.
    window.location.replace('/?homeapp=1');
  }
  function positionExit() {
    if (!zone?.isConnected || !button) return;
    const width = zone.offsetWidth, height = zone.offsetHeight;
    const visible = mainMenu && getComputedStyle(zone).display !== 'none' && width > 0 && height > 0;
    button.hidden = !visible;
    if (!visible) return;
    // In u53, the X and keyboard are adjacent equal-sized squares, anchored to
    // the same top-center point. Read the game's actual CSS size (GUI scaling).
    Object.assign(button.style, {
      left: (zone.offsetLeft - width) + 'px', top: zone.offsetTop + 'px',
      width: width + 'px', height: height + 'px',
    });
  }
  function attach() {
    document.querySelectorAll('input.' + inputClass).forEach(prepare);
    const next = document.querySelector('.' + zoneClass);
    if (!next || next === zone) return;
    zoneObserver?.disconnect(); button?.remove(); zone = next;
    button = document.createElement('button');
    button.id = 'qiye-game-exit'; button.type = 'button'; button.hidden = true;
    button.title = '关闭游戏，返回栖页'; button.setAttribute('aria-label', button.title);
    button.style.cssText = 'position:absolute;z-index:102;border:0;padding:0;margin:0;background:transparent;cursor:pointer;touch-action:manipulation;';
    // Block the underlying canvas close/pause action and any emulated mouse input.
    for (const type of ['touchstart', 'touchmove', 'pointerdown', 'pointerup', 'mousedown', 'mouseup']) {
      button.addEventListener(type, event => { event.preventDefault(); stop(event); }, { passive: false });
    }
    button.addEventListener('touchend', exitGame, { passive: false });
    button.addEventListener('click', exitGame);
    zone.parentNode.appendChild(button);
    zoneObserver = new MutationObserver(positionExit);
    zoneObserver.observe(zone, { attributes: true, attributeFilter: ['style', 'class'] });
    positionExit();
  }
  new MutationObserver(attach).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', positionExit);
  window.visualViewport?.addEventListener('resize', positionExit);
  // The signed HTML defines hints later in <head>; its runtime starts after load.
  // Install before launch without changing the signed bundle. Unknown screens
  // and a missing hook keep the original X entirely under the game's control.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installScreenHook, { once: true });
  installScreenHook();
  attach();
})();
