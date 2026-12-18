/* Qiye 1.8.8 PWA network experiment — 20261027-pwa1 */
(() => {
  'use strict';
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!standalone && new URLSearchParams(location.search).get('rtcdebug') !== '1') return;
  if (window.qiyeGameNetwork) return;
  const NativeRTC = window.RTCPeerConnection;
  const records = [], tracked = new WeakMap();
  const report = { version: '20261027-pwa1', standalone, secure: isSecureContext, webrtcAvailable: !!NativeRTC, resumes: 0,
    permissionAttempt: 'not-requested', peers: records };
  let sequence = 0, render = () => {}, permissionPending = false, cancelled = 0;
  const safeError = error => ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'SecurityError',
    'InvalidStateError', 'OperationError', 'AbortError', 'TypeError'].includes(error?.name) ? error.name : 'OtherError';
  function observe(pc) {
    if (tracked.has(pc)) return pc;
    const item = { id: ++sequence, role: 'game', ice: pc.iceConnectionState, connection: pc.connectionState,
      gathering: pc.iceGatheringState, signaling: pc.signalingState, localDescription: null,
      remoteDescription: null, candidates: { host: 0, srflx: 0, relay: 0, prflx: 0, other: 0 }, iceErrors: [] };
    tracked.set(pc, item); records.push(item); if (records.length > 12) records.shift();
    const update = () => {
      item.ice = pc.iceConnectionState; item.connection = pc.connectionState;
      item.gathering = pc.iceGatheringState; item.signaling = pc.signalingState;
      item.localDescription = pc.localDescription?.type || null;
      item.remoteDescription = pc.remoteDescription?.type || null;
      render();
    };
    for (const name of ['iceconnectionstatechange', 'connectionstatechange', 'icegatheringstatechange', 'signalingstatechange']) pc.addEventListener(name, update);
    pc.addEventListener('icecandidate', event => {
      if (event.candidate) {
        const type = event.candidate.type || /\btyp (host|srflx|relay|prflx)\b/.exec(event.candidate.candidate || '')?.[1];
        item.candidates[Object.hasOwn(item.candidates, type) ? type : 'other']++;
      }
      update();
    });
    pc.addEventListener('icecandidateerror', event => {
      if (item.iceErrors.length < 8 && Number.isInteger(event.errorCode)) item.iceErrors.push(event.errorCode);
      update();
    });
    return pc;
  }
  // Pass original constructor arguments, methods, SDP and ICE through unchanged.
  // Retain counts/states only, never addresses, candidate strings or SDP contents.
  if (NativeRTC) {
    try {
      window.RTCPeerConnection = new Proxy(NativeRTC, {
        construct(target, args, newTarget) { return observe(Reflect.construct(target, args, newTarget)); },
      });
    } catch { report.observer = 'unavailable'; }
  }
  window.qiyeGameNetwork = { snapshot: () => JSON.parse(JSON.stringify(report)) };
  let wasHidden = document.hidden;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasHidden = true; cancelled++; }
    else if (wasHidden) { wasHidden = false; report.resumes++; render(); }
  });
  window.addEventListener('pagehide', () => { cancelled++; });
  function mount() {
    let english = false;
    try { english = localStorage.getItem('qiye-language') === 'en'; } catch {}
    const tr = (zh, en) => english ? en : zh;
    const root = document.createElement('aside'); root.id = 'qiye-game-network';
    root.style.cssText = 'position:fixed;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));z-index:2147483646;font:14px/1.5 system-ui;color:#293b34;max-width:calc(100vw - 24px)';
    const button = (zh, en, handler) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(zh, en);
      b.style.cssText = 'font:inherit;padding:9px 12px;margin:3px;border:1px solid #89a768;border-radius:8px;background:#f4f6f3;color:#293b34;touch-action:manipulation';
      b.onclick = handler; return b;
    };
    const panel = document.createElement('section'); panel.hidden = true;
    panel.style.cssText = 'background:#f4f6f3;padding:12px;border:1px solid #89a768;border-radius:10px;width:min(420px,calc(100vw - 60px));max-height:70vh;overflow:auto';
    const toggle = button('联机帮助', 'Multiplayer help', () => { panel.hidden = !panel.hidden; render(); });
    const intro = document.createElement('p');
    intro.textContent = tr('网页 App 联机测试：两台设备都保持前台。若房间可见但加入超时，可尝试下方授权，再由房主重新开启 Invite，另一台重新加入。',
      'Home Screen multiplayer test: keep both devices in the foreground. If a visible room times out, try the permission step below on both devices, then start a new Invite and join again.');
    const notice = document.createElement('p');
    notice.textContent = tr('可选兼容尝试：请求麦克风权限后立即关闭麦克风，不录音或传送声音。此方法尚未在你的 iPad 上验证；拒绝授权仍可继续玩。',
      'Optional compatibility experiment: request microphone permission and immediately stop the microphone. No audio is recorded or transmitted. This is unverified on your iPad; declining still lets you play.');
    const status = document.createElement('p'); status.setAttribute('role', 'status');
    const allow = button('尝试麦克风授权', 'Try microphone permission', async () => {
      if (permissionPending) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        status.textContent = tr('当前环境无法请求麦克风权限。', 'Microphone permission is unavailable here.'); return;
      }
      permissionPending = true; allow.disabled = true; const ticket = cancelled;
      report.permissionAttempt = 'pending';
      status.textContent = tr('请在系统提示中选择允许或拒绝。', 'Choose Allow or Deny in the system prompt.');
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        // No attachment to any peer, audio element or recorder; release even if the
        // permission prompt resolves after the panel is closed / app backgrounds.
        for (const track of stream.getTracks()) track.stop();
        report.permissionAttempt = ticket !== cancelled ? 'granted-after-cancel' : 'granted-and-stopped';
        status.textContent = tr('麦克风已关闭。请两端重新开启/加入 Invite；这不代表联机已成功。', 'Microphone stopped. Restart/join Invite on both devices; this does not confirm connectivity.');
      } catch (error) {
        report.permissionAttempt = safeError(error);
        status.textContent = tr('未完成授权，可继续游戏或使用 Safari 标签页联机。', 'Permission was not completed. Continue playing or use Safari tabs for multiplayer.');
      } finally {
        stream?.getTracks().forEach(track => track.stop());
        permissionPending = false; allow.disabled = false; render();
      }
    });
    const details = document.createElement('details'), summary = document.createElement('summary');
    summary.textContent = tr('连接报告（失败后复制）', 'Connection report (copy after failure)');
    const output = document.createElement('textarea'); output.readOnly = true;
    output.setAttribute('aria-label', summary.textContent);
    output.style.cssText = 'box-sizing:border-box;width:100%;height:180px;font:12px monospace;user-select:text;-webkit-user-select:text';
    const select = button('选中报告', 'Select report', () => { output.focus(); output.select(); output.setSelectionRange(0, output.value.length); });
    details.append(summary, output, select);
    render = () => { if (!panel.hidden && document.activeElement !== output) output.value = JSON.stringify(report, null, 2); };
    panel.append(intro, notice, allow, status, details, button('关闭帮助', 'Close help', () => { panel.hidden = true; cancelled++; }));
    // Do not deliver UI taps/typing to the game's bubbling input handlers.
    for (const event of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'click', 'keydown', 'keyup']) {
      root.addEventListener(event, e => e.stopPropagation());
    }
    root.append(toggle, panel); document.body.append(root);
    // The signed loader clears game_frame (the body) while starting its runtime.
    // Reattach the same UI; do not create duplicate observers or permission state.
    new MutationObserver(() => {
      if (!root.isConnected && document.body) document.body.append(root);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
