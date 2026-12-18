// 栖页 1.8.8 (/game.html) in the Home Screen app: after returning from the background, offer a reload
// only once the player says the world is saved.
export function isHomeApp() {
  return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
}
export function watchHomeResume(resume, { document: doc = document, window: win = window, standalone = isHomeApp() } = {}) {
  if (!standalone) return () => {};
  let hidden = doc.hidden, queued = false;
  const notify = () => {
    if (queued || doc.hidden) return;
    queued = true;
    // pageshow and visibilitychange can describe the same return to foreground.
    win.setTimeout(() => { queued = false; if (!doc.hidden) resume(); }, 100);
  };
  const visibility = () => { if (doc.hidden) hidden = true; else if (hidden) { hidden = false; notify(); } };
  const pageshow = event => { if (event.persisted) { hidden = false; notify(); } };
  doc.addEventListener('visibilitychange', visibility);win.addEventListener('pageshow', pageshow);
  return () => { doc.removeEventListener('visibilitychange', visibility);win.removeEventListener('pageshow', pageshow); };
}
// Never automatically reload a game/world on resume: it may not be saved yet.
if (typeof location !== 'undefined' && /\/game\.html$/.test(location.pathname)) {
  watchHomeResume(() => {
    if (document.getElementById('qiye-home-resume')) return;
    const box=document.createElement('section');box.id='qiye-home-resume';
    box.style.cssText='position:fixed;top:12px;left:12px;right:12px;z-index:2147483647;padding:16px;background:#f4f6f3;color:#293b34;border:1px solid #89a768;border-radius:12px;font:16px/1.5 system-ui';
    const text=document.createElement('p');text.textContent='已从后台返回。如果联机失效，请先在游戏中保存并退出世界，再重新载入。';
    const dismiss=document.createElement('button');dismiss.textContent='继续游戏';dismiss.onclick=()=>box.remove();
    const reload=document.createElement('button');reload.textContent='已保存退出，重新载入';reload.onclick=()=>{
      if(confirm('请确认已保存并退出世界。重新载入会断开当前联机。'))location.reload();
    };
    for(const button of [dismiss,reload])button.style.cssText='font:inherit;padding:10px 14px;margin:4px;border-radius:8px;border:1px solid #89a768;background:white;color:#293b34';
    box.append(text,dismiss,reload);document.body.append(box);
  });
}
