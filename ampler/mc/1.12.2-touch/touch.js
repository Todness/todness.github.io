/* Qiye 1.12.2 touch adapter, touch8. Buttons, layout and gesture rules follow the
 * 1.8.8 u53 client source (EnumTouchControl, TouchControls, PointerInputAbstraction,
 * GuiIngame, Minecraft.processTouchMine): touch_gui.png sprites, positions in GUI units.
 * DOM input feeds the client's existing queues. The version-checked build patch
 * replaces pointer capture only for touch: iPad does not require Pointer Lock.
 */
(() => {
 'use strict';
 const enabled=navigator.maxTouchPoints>0 || new URLSearchParams(location.search).has('touch');
 let grabbed=false, screen='', canvas=null, ui=null, panel=null, editor=null, chat=null;
 const holds=new Map(), pointers=new Map(), generated=new WeakSet();
 let sending=false, generation=0, flying=false, canFly=false, sneakLatched=false, flightRequested=false, slotTouch=null, cameraId=null, interact=null;
 let guiMetrics=null, chatComposing=false, chatPumping=false, slotInfo=null;
 const chatQueue=[], chatPad=' ';
 const sneakOwner=Symbol('sneak toggle');
 const english=(()=>{try{return localStorage.getItem('qiye-language')==='en';}catch{return false;}})();
 const label=(zh,en)=>english?en:zh;
 const keys={forward:['KeyW','w',87],back:['KeyS','s',83],left:['KeyA','a',65],right:['KeyD','d',68],jump:['Space',' ',32],sneak:['ShiftLeft','Shift',16],sprint:['ControlLeft','Control',17],inventory:['KeyE','e',69],pause:['Escape','Escape',27],chat:['KeyT','t',84],perspective:['F5','F5',116],debug:['F3','F3',114],enter:['Enter','Enter',13],erase:['Backspace','Backspace',8],drop:['KeyQ','q',81]};
 // [u, v, width, height = width] in touch_gui.png, as drawn by the 1.8.8 client.
 const sprites={pause:[0,0,18],chat:[0,18,18],close:[0,36,18],keyboard:[0,72,18],'up-left':[18,0,18],'up-right':[18,18,18],'fly-up':[18,36,18],'fly-down':[18,54,18],flight:[18,72,18],jump:[18,90,18],sneak:[18,108,18],'sneak-on':[18,126,18],interact:[0,236,118,20],'interact-on':[0,216,118,20],pick:[36,20,20],up:[56,0,22],left:[56,22,22],down:[56,44,22],right:[56,66,22],perspective:[218,184,18],debug:[218,220,18],dots:[234,0,22]};
 const sheet=new Image();
 const TAP_MS=350, HOTBAR_DROP_MS=1200, DRAG_PX=6, MENU_DRAG_PX=10;
 // 1.8.8 feeds touch movement in canvas pixels to the camera (CSS px × device pixel ratio).
 const LOOK=window.devicePixelRatio||1;
 // Compatibility MouseEvents do not reliably expose sourceCapabilities in
 // Safari. Remember the real pointer source, including overlay touches, across
 // screen changes and releaseAll(). A genuine mouse pointer restores mouse use.
 // As in 1.8.8, touch mode (last input was touch) also selects the larger GUI sizes.
 let pointerSource='mouse';
 // 1.8.8 sizes in touch mode: hotbar region 1.5× (bottom centre), containers 1.25× (centre).
 const HOTBAR_SCALE=1.5, CONTAINER_SCALE=1.25;
 // container: set by the client on every screen frame (screen is a GuiContainer).
 const bridge=window.Qiye112Touch={enabled,container:false,setGrabbed(value){grabbed=value;releaseAll();if(!value)mouse('mousemove',-100,-100);render();},consumeFlightToggle(){const requested=flightRequested&&grabbed;flightRequested=false;return requested;},setGuiMetrics(width,height,scale){if(guiMetrics?.width===width&&guiMetrics?.height===height&&guiMetrics?.scale===scale)return;guiMetrics={width,height,scale};positionSlots();},get grabbed(){return grabbed;},get screen(){return screen;},get touchMode(){return pointerSource==='touch';}};
 if(!enabled)return;
 for(const type of ['pointerdown','pointermove'])window.addEventListener(type,e=>{
  const before=pointerSource;
  if(e.pointerType==='touch'||e.pointerType==='pen')pointerSource='touch';
  else if(e.pointerType==='mouse')pointerSource='mouse';
  if(before!==pointerSource)positionSlots();
 },true);
 // A long press must never reach iOS text selection or its callout. Real text
 // fields stay exempt so the system keyboard, IME and caret keep working.
 const isField=target=>target instanceof Element&&target.matches('input,textarea');
 for(const type of ['selectstart','contextmenu'])document.addEventListener(type,e=>{if(!isField(e.target))e.preventDefault();},true);
 document.addEventListener('selectionchange',()=>{if(isField(document.activeElement))return;const selection=getSelection();if(selection&&!selection.isCollapsed)selection.removeAllRanges();});
 // The canvas and hold controls cancel their own touches; this covers the page around them.
 document.addEventListener('touchstart',e=>{const t=e.target;if(e.cancelable&&(t===document.documentElement||t===document.body||t.id==='game_frame'||t.id==='qiye112-touch'))e.preventDefault();},{capture:true,passive:false});
 function key(type,code,keyName,keyCode){
  const e=new KeyboardEvent(type,{bubbles:true,cancelable:true,code,key:keyName,keyCode,which:keyCode,location:code==='ShiftLeft'||code==='ControlLeft'?1:0});
  generated.add(e);window.dispatchEvent(e);
 }
 function keyAction(type,name){key(type,...(keys[name]||['Digit'+name,name,48+Number(name)]));}
 function mouse(type,x,y,button=0,dx=0,dy=0){
  if(!canvas)return;const r=canvas.getBoundingClientRect();
  const e=new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x??r.x+r.width/2,clientY:y??r.y+r.height/2,button,buttons:type==='mouseup'?0:button===2?2:button===1?4:1});
  Object.defineProperties(e,{movementX:{value:dx},movementY:{value:dy}});generated.add(e);canvas.dispatchEvent(e);
 }
 // Container screens are drawn 1.25× about the canvas centre in touch mode: map the
 // touch back to the client's unscaled GUI space, as 1.8.8 applyEaglerScale does.
 function menuMouse(type,x,y){
  if(bridge.container&&bridge.touchMode&&canvas){const r=canvas.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;x=cx+(x-cx)/CONTAINER_SCALE;y=cy+(y-cy)/CONTAINER_SCALE;}
  mouse(type,x,y);
 }
 function action(name,down){
  if(name.startsWith('mouse'))mouse(down?'mousedown':'mouseup',null,null,Number(name.slice(5)));
  else keyAction(down?'keydown':'keyup',name);
 }
 function hold(name,id){let owners=holds.get(name);if(!owners)holds.set(name,owners=new Set());if(owners.has(id))return;owners.add(id);if(owners.size===1)action(name,true);if(name==='forward')renderWalk();}
 function release(name,id){const owners=holds.get(name);if(!owners?.delete(id))return;if(!owners.size){holds.delete(name);action(name,false);if(name==='forward')renderWalk();}}
 function releaseAll(){
  endSlotTouch();
  for(const [id,p] of pointers){clearTimeout(p.timer);if(p.menu&&p.pressed)menuMouse('mouseup',p.x,p.y);}
  pointers.clear();cameraId=null;holding.clear();for(const name of holds.keys())action(name,false);holds.clear();renderWalk();
  sneakLatched=false;flightRequested=false;setSneakArt();
  ui?.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'));
 }
 function pulse(name){const id=Symbol();hold(name,id);setTimeout(()=>release(name,id),70);}
 const isTitle=()=>screen==='net.minecraft.client.gui.GuiMainMenu'||screen==='GuiMainMenu';
 const isChat=()=>/(^|\.)GuiChat$/.test(screen);
 // In chat the system keyboard types straight into the game's own input bar.
 // chatPad keeps the hidden field non-empty so Backspace always fires an event.
 function resetChat(){chat.value=chatPad;chat.setSelectionRange(1,1);}
 async function pumpChat(){
  if(chatPumping)return;chatPumping=true;
  try{while(chatQueue.length){const item=chatQueue.shift();
   if(item==='erase'||item==='enter'){pulse(item);await new Promise(r=>setTimeout(r,100));}
   else{key('keydown','Unidentified',item,0);await new Promise(r=>setTimeout(r,30));key('keyup','Unidentified','',0);await new Promise(r=>setTimeout(r,30));}
  }}finally{chatPumping=false;}
 }
 // Only committed text is sent: Pinyin stays in the IME until a candidate is chosen.
 function flushChat(){
  if(chatComposing)return;const value=chat.value;if(value===chatPad)return;
  if(!value)chatQueue.push('erase');else chatQueue.push(...(value.startsWith(chatPad)?value.slice(1):value).split(''));
  resetChat();void pumpChat();
 }
 function stopChat(){chatQueue.length=0;chatComposing=false;if(chat){resetChat();chat.blur();}}
 function render(){
  if(!ui)return;ui.hidden=!canvas || (!screen && !grabbed);
  ui.querySelector('#qiye112-world').hidden=!grabbed;
  ui.querySelector('#qiye112-slots').hidden=!grabbed;
  ui.querySelector('#qiye112-menu-top').hidden=grabbed;
  ui.querySelector('#qiye112-game-top').hidden=!grabbed;
  const closeTitle=isTitle()?label('返回栖页','Return to Qiye'):isChat()?label('退出聊天','Close chat'):label('返回／暂停','Back / pause');
  ui.querySelector('#qiye112-close').title=closeTitle;ui.querySelector('#qiye112-close').setAttribute('aria-label',closeTitle);
  ui.dataset.screen=screen;ui.dataset.mode=grabbed?'world':'menu';
  if(grabbed && panel){panel.hidden=true;editor.blur();}
  renderFlight();positionSlots();
 }
 function renderWalk(){if(ui)ui.querySelectorAll('[data-walk-only]').forEach(b=>b.hidden=!holds.has('forward'));}
 function drawArt(el){
  const [u,v,w,h=w]=sprites[el.dataset.art];el.width=w;el.height=h;
  if(sheet.complete&&sheet.naturalWidth)el.getContext('2d').drawImage(sheet,u,v,w,h,0,0,w,h);
 }
 function setSneakArt(){const b=ui?.querySelector('[data-sneak]');if(!b)return;b.setAttribute('aria-pressed',String(sneakLatched));const art=b.querySelector('.art');art.dataset.art=sneakLatched?'sneak-on':'sneak';drawArt(art);}
 function renderFlight(){
  if(!ui)return;ui.dataset.flying=String(flying);
  ui.querySelector('[data-ground-jump]').hidden=flying;
  ui.querySelector('[data-flight]').hidden=!canFly;
  ui.querySelector('[data-flight]').setAttribute('aria-pressed',String(flying));
  ui.querySelector('[data-flight]').title=flying?label('停止飞行','Stop flying'):label('开始飞行','Start flying');
  ui.querySelectorAll('[data-fly-only]').forEach(b=>b.hidden=!flying);
 }
 function readFlight(){
  const state=grabbed?bridge.readState?.():null;
  const next=!!state?.flying;
  if(next!==flying){
   // Release controls whose roles/visibility change, without dropping movement.
   for(const name of ['jump','sneak'])for(const id of [...(holds.get(name)||[])])release(name,id);
   sneakLatched=false;setSneakArt();
   ui?.querySelectorAll('[data-hold=jump],[data-hold=sneak]').forEach(b=>b.classList.remove('pressed'));
  }
  const changed=next!==flying||canFly!==!!state?.canFly;
  flying=next;canFly=!!state?.canFly;
  if(changed)renderFlight();
  // 1.8.8 GuiIngame: an "Interact" button while the crosshair is on an entity.
  if(interact)interact.hidden=!state?.entity;
 }
 function positionSlots(){
  if(!ui||!canvas)return;const r=canvas.getBoundingClientRect();
  const factor=guiMetrics?.scale||Math.max(1,Math.floor(Math.min(canvas.width/320,canvas.height/240)));
  const unit=factor*r.width/canvas.width,width=guiMetrics?.width||Math.ceil(canvas.width/factor);
  // Hotbar region in GUI units: x' = s·x − (s−1)·width/2, bottom gap s·1.
  const s=bridge.touchMode?HOTBAR_SCALE:1;
  const slots=ui.querySelector('#qiye112-slots');
  slots.style.left=(r.left+(s*(Math.floor(width/2)-90)-(s-1)*width/2)*unit)+'px';
  slots.style.bottom=(innerHeight-r.bottom+s*unit)+'px';
  slots.style.setProperty('--slot',20*s*unit+'px');
  ui.style.setProperty('--u',unit);ui.style.setProperty('--hu',s*unit);
 }
 function toggleFlight(){
  if(grabbed&&canFly)flightRequested=true;
  // The client consumes this request on its own tick, using its existing
  // permitted-flight toggle and ability packet. No timer-dependent double tap.
 }
 function screenChanged(name){const next=String(name||'');if(next!==screen){screen=next;bridge.container=false;slotInfo=null;releaseAll();generation++;if(panel){panel.hidden=true;editor.blur();stopChat();}}render();}
 function hook(){const opts=window.eaglercraftXOpts;if(!opts||opts.__qiyeTouchHook)return;opts.__qiyeTouchHook=true;opts.hooks||={};const previous=opts.hooks.screenChanged;opts.hooks.screenChanged=function(name,...args){screenChanged(name);return previous?.call(this,name,...args);};}
 // 1.8.8 TouchControls.update: a finger that slides off its button onto another visible
 // hold button (d-pad, diagonals, jump, ascend/descend) switches to it; off every
 // button it keeps the last one.
 const holding=new Map();
 const holdAt=(x,y)=>document.elementsFromPoint(x,y).map(el=>el.closest?.('#qiye112-touch [data-hold]')).find(b=>b&&!b.hidden)||null;
 function moveHold(id,next){
  const prev=holding.get(id);if(prev===next)return;
  const before=prev?prev.dataset.hold.split(' '):[],after=next.dataset.hold.split(' ');
  for(const n of after)if(!before.includes(n))hold(n,id);
  for(const n of before)if(!after.includes(n))release(n,id);
  prev?.classList.remove('pressed');next.classList.add('pressed');holding.set(id,next);
  // 1.8.8 JUMP: pressing jump ends a toggled sneak.
  if(next.matches('[data-ground-jump]')&&sneakLatched){sneakLatched=false;release('sneak',sneakOwner);setSneakArt();}
 }
 function endHold(id){const b=holding.get(id);if(!b)return;holding.delete(id);for(const n of b.dataset.hold.split(' '))release(n,id);b.classList.remove('pressed');}
 function bindHold(button){
  button.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();button.setPointerCapture(e.pointerId);moveHold(e.pointerId,button);});
  button.addEventListener('pointermove',e=>{if(!holding.has(e.pointerId))return;e.preventDefault();const b=holdAt(e.clientX,e.clientY);if(b)moveHold(e.pointerId,b);});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{e.preventDefault();endHold(e.pointerId);});
  button.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  button.addEventListener('contextmenu',e=>e.preventDefault());
 }
 // 1.8.8 hotbar: touching a slot selects it and sliding follows the finger. A quick
 // tap on the already selected slot drops one item; holding drops the whole stack.
 // Item info: in a container, a tap on a slot with nothing held does not click; the cursor stays
 // on the slot, so the game draws its hover tooltip (name, enchantments, durability). Tapping the
 // same slot again hides it. The client reports the slot under the cursor (bridge.slotTap).
 function tapInfo(){
  if(!bridge.container||!bridge.touchMode||!bridge.slotTap?.())return false;
  const slot=bridge.gui.xN;
  if(slot===slotInfo){slotInfo=null;mouse('mousemove',-100,-100);}else slotInfo=slot;
  return true;
 }
 // 1.12.2 keeps a picked-up item on the cursor when the button is released; 1.8.8 touch puts it in
 // the slot under the finger. Once the game has handled the release (and the hover is up to date),
 // click that slot if the item is still held and it is not the slot it came from.
 function dropOnSlot(p){
  const gen=generation;
  setTimeout(()=>{
   if(gen===generation&&bridge.container&&!bridge.cursorEmpty()){const slot=bridge.gui.xN;if(slot!==null&&slot!==p.from){menuMouse('mousedown',p.x,p.y);menuMouse('mouseup',p.x,p.y);}}
   if(gen===generation)mouse('mousemove',-100,-100);
  },120);
 }
 function endSlotTouch(){if(slotTouch){clearInterval(slotTouch.timer);slotTouch=null;}}
 function dropStack(){const id=Symbol();hold('sprint',id);pulse('drop');setTimeout(()=>release('sprint',id),200);}
 function bindSlots(box){
  const slotAt=x=>{const r=box.getBoundingClientRect();return Math.max(0,Math.min(9,Math.floor((x-r.left)/(r.width/10))));};
  box.addEventListener('pointerdown',e=>{
   if(e.pointerType==='mouse'||slotTouch)return;e.preventDefault();e.stopPropagation();box.setPointerCapture(e.pointerId);
   const slot=slotAt(e.clientX);
   if(slot===9){pulse('inventory');return;}
   const touch=slotTouch={id:e.pointerId,slot,time:performance.now(),same:bridge.readState?.()?.slot===slot};pulse(String(slot+1));
   touch.timer=setInterval(()=>{if(performance.now()-touch.time>=HOTBAR_DROP_MS){touch.time=performance.now();touch.same=false;dropStack();}},100);
  });
  box.addEventListener('pointermove',e=>{
   const touch=slotTouch;if(touch?.id!==e.pointerId)return;e.preventDefault();const slot=slotAt(e.clientX);
   if(slot!==touch.slot){touch.slot=slot;touch.same=false;touch.time=performance.now();if(slot<9)pulse(String(slot+1));}
  });
  const end=e=>{
   const touch=slotTouch;if(touch?.id!==e.pointerId)return;e.preventDefault();const tap=e.type==='pointerup'&&touch.same&&performance.now()-touch.time<TAP_MS;endSlotTouch();if(tap)pulse('drop');
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])box.addEventListener(type,end);
  box.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  box.addEventListener('contextmenu',e=>e.preventDefault());
 }
 function bindCanvas(){
  canvas.style.touchAction='none';
  // Cancel Safari's legacy touch-to-mouse default at the canvas only. Native
  // clicks/focus on the keyboard panel and action buttons must keep working.
  for(const type of ['touchstart','touchmove','touchend','touchcancel'])canvas.addEventListener(type,e=>{
   pointerSource='touch';if(e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
  canvas.addEventListener('pointerdown',e=>{
   if(e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();
   if(!panel.hidden){panel.hidden=true;editor.blur();}
   canvas.setPointerCapture(e.pointerId);mouse('mouseenter',e.clientX,e.clientY);
   const p={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,menu:!grabbed,moved:false,pressed:false,long:false};
   pointers.set(e.pointerId,p);
   // 1.8.8 PointerInputAbstraction: the first finger down on the world turns the camera;
   // when it lifts, the next finger that moves takes over.
   if(!p.menu&&cameraId===null)cameraId=e.pointerId;
   // Menus act on release, as in 1.8.8: a touch only hovers until it is a tap or a drag
   // (a drag presses where it started, so items are picked up and moved by dragging).
   if(p.menu)menuMouse('mousemove',p.x,p.y);
   else p.timer=setTimeout(()=>{
    if(!pointers.has(e.pointerId)||!grabbed||p.moved)return;p.long=true;
    // Hold: use on an entity, keep using food/bows/shields, otherwise mine.
    if(bridge.readState?.()?.entity)pulse('mouse2');else hold(bridge.heldUse?'mouse2':'mouse0',e.pointerId);
   },TAP_MS);
  });
  canvas.addEventListener('pointermove',e=>{
   const p=pointers.get(e.pointerId);if(!p)return;e.preventDefault();
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
   const far=Math.hypot(p.x-p.startX,p.y-p.startY);
   if(!p.menu&&far>DRAG_PX){p.moved=true;clearTimeout(p.timer);}
   if(p.menu&&!p.pressed&&far>MENU_DRAG_PX){
    p.pressed=true;slotInfo=null;
    // A drag that picks an item up (nothing held yet) puts it down where it ends (dropOnSlot).
    if(bridge.container&&bridge.touchMode&&bridge.cursorEmpty?.())p.from=bridge.gui.xN;
    menuMouse('mousemove',p.startX,p.startY);menuMouse('mousedown',p.startX,p.startY);
   }
   if(p.menu){menuMouse('mousemove',p.x,p.y);return;}
   if(cameraId===null)cameraId=e.pointerId;
   if(grabbed&&cameraId===e.pointerId)mouse('mousemove',null,null,0,dx*LOOK,dy*LOOK);
  });
  const end=e=>{
   const p=pointers.get(e.pointerId);if(!p)return;e.preventDefault();clearTimeout(p.timer);pointers.delete(e.pointerId);if(cameraId===e.pointerId)cameraId=null;
   if(p.menu){
    if(p.pressed){menuMouse('mouseup',p.x,p.y);if(p.from&&e.type==='pointerup'){dropOnSlot(p);return;}}
    else if(e.type==='pointerup'&&tapInfo())return;
    else if(e.type==='pointerup'){menuMouse('mousedown',p.x,p.y);menuMouse('mouseup',p.x,p.y);}
    slotInfo=null;mouse('mousemove',-100,-100);
   }else{
    release('mouse0',e.pointerId);release('mouse2',e.pointerId);
    // Quick tap: attack the entity under the crosshair, otherwise use.
    if(e.type==='pointerup'&&!p.long&&!p.moved&&grabbed)pulse(bridge.readState?.()?.entity?'mouse0':'mouse2');
   }
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end);
  // Our mouseup still reaches the game to end dragging/mining. Only the extra
  // browser-generated mouse sequence is discarded, even after menu navigation.
  for(const type of ['mousedown','mouseup','mousemove','click','dblclick','contextmenu'])canvas.addEventListener(type,e=>{
   if(!generated.has(e)&&(pointerSource==='touch'||e.sourceCapabilities?.firesTouchEvents)){
    e.preventDefault();e.stopImmediatePropagation();
   }
  },true);
 }
 function mount(){
  hook();const next=document.querySelector('canvas._eaglercraftX_canvas_element')||document.querySelector('#game_frame canvas');
  if(!next||next===canvas)return;releaseAll();canvas=next;
  if(!ui){
   ui=document.createElement('div');ui.id='qiye112-touch';ui.hidden=true;
   const button=(id,text,attr='')=>`<button type="button" ${id?`id="${id}"`:''} ${attr}>${text}</button>`;
   const art=name=>`<canvas class="art" data-art="${name}" aria-hidden="true"></canvas>`;
   // place: origin (bl/br/tc), x, y and size in GUI units, from the 1.8.8 control table.
   const icon=(name,zh,en,attrs,[origin,x,y,size])=>button('',art(name),`class="icon" data-o="${origin}" style="--x:${x};--y:${y};--n:${size}" aria-label="${label(zh,en)}" title="${label(zh,en)}" ${attrs}`);
   ui.innerHTML=`<div id="qiye112-top"><div id="qiye112-menu-top">${icon('close','关闭','Close','id="qiye112-close"',['tc',-18,0,36])}${icon('keyboard','系统键盘','Keyboard','id="qiye112-keyboard"',['tc',18,0,36])}</div><div id="qiye112-game-top" hidden>${icon('pause','暂停','Pause','data-pulse="pause"',['tc',-18,0,36])}${icon('chat','聊天','Chat','data-chat',['tc',18,0,36])}${icon('perspective','切换视角 F5','Perspective F5','data-pulse="perspective"',['tc',90,0,36])}${icon('debug','调试信息 F3','Debug F3','data-pulse="debug"',['tc',144,0,36])}</div></div>
    <div id="qiye112-world">${icon('up','前进','Forward','data-hold="forward"',['bl',60,109,44])}${icon('left','向左','Left','data-hold="left"',['bl',11,60,44])}${icon('right','向右','Right','data-hold="right"',['bl',109,60,44])}${icon('down','后退','Back','data-hold="back"',['bl',60,11,44])}
    ${icon('up-left','左前','Forward left','data-hold="forward left" data-walk-only hidden',['bl',16,112,36])}
    ${icon('up-right','右前','Forward right','data-hold="forward right" data-walk-only hidden',['bl',112,112,36])}
    ${icon('sneak','切换潜行','Toggle sneak','data-sneak aria-pressed="false"',['bl',64,64,36])}
    ${icon('flight','切换飞行','Toggle flight','data-flight aria-pressed="false" hidden',['bl',16,16,36])}
    ${icon('pick','选取所看方块','Pick block','data-pulse="mouse1" data-pick',['br',62,125,40])}
    ${icon('jump','跳跃','Jump','data-hold="jump" data-ground-jump',['br',64,64,36])}
    ${button('qiye112-interact',art('interact')+'<span>'+label('交互','Interact')+'</span>',`aria-label="${label('与生物交互','Interact with the entity')}" hidden`)}
    ${icon('fly-up','上升','Ascend','data-hold="jump" data-fly-only data-ascend hidden',['br',12,120,36])}
    ${icon('fly-down','下降','Descend','data-hold="sneak" data-fly-only data-descend hidden',['br',12,75,36])}</div>
    <div id="qiye112-slots">${Array.from({length:9},(_,i)=>button('','',`data-slot="${i+1}" aria-label="${label('物品格','Slot')} ${i+1}"`)).join('')}${button('',art('dots'),`data-inventory aria-label="${label('物品栏','Inventory')}"`)}</div>
    <form id="qiye112-editor" hidden><input type="text" inputmode="text" maxlength="150" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="${label('输入游戏文字','Game text')}" placeholder="${label('先点游戏输入框，再输入文字','Select a game text field, then type')}">${button('',label('输入','Type'),'data-send')}${button('',label('退格','Backspace'),'data-erase')}${button('',label('回车','Enter'),'data-enter')}${button('',label('收起','Hide'),'data-hide')}</form>
    <form id="qiye112-chat-form"><input type="text" inputmode="text" enterkeyhint="send" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="${label('聊天输入','Chat input')}"></form>`;
   document.body.append(ui);panel=ui.querySelector('#qiye112-editor');editor=panel.querySelector('input');chat=ui.querySelector('#qiye112-chat-form input');resetChat();
   const style=document.createElement('link');style.rel='stylesheet';style.href='./touch.css?v=20261115-touch8';document.head.append(style);
   const drawAll=()=>ui.querySelectorAll('.art').forEach(drawArt);sheet.onload=drawAll;sheet.src='./controls/touch_gui.png?v=20261115-touch8';drawAll();
   bindSlots(ui.querySelector('#qiye112-slots'));
   ui.querySelectorAll('[data-hold]').forEach(bindHold);
   ui.querySelectorAll('[data-pulse]').forEach(b=>b.onclick=()=>pulse(b.dataset.pulse));
   ui.querySelector('#qiye112-close').onclick=()=>{releaseAll();stopChat();if(isTitle())location.replace('/?homeapp=1');else pulse('pause');};
   const openKeyboard=()=>{panel.hidden=false;editor.focus();};
   ui.querySelector('#qiye112-keyboard').onclick=()=>{releaseAll();if(!isChat()){openKeyboard();return;}if(document.activeElement===chat)chat.blur();else{chat.focus();resetChat();}};
   ui.querySelector('[data-flight]').onclick=toggleFlight;
   interact=ui.querySelector('#qiye112-interact');
   const interactArt=on=>{const a=interact.querySelector('.art');a.dataset.art=on?'interact-on':'interact';drawArt(a);interact.classList.toggle('pressed',on);};
   interact.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();interactArt(true);pulse('mouse2');});
   for(const type of ['pointerup','pointercancel','pointerleave'])interact.addEventListener(type,()=>interactArt(false));
   interact.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
   ui.querySelector('[data-sneak]').onclick=()=>{sneakLatched=!sneakLatched;if(sneakLatched)hold('sneak',sneakOwner);else release('sneak',sneakOwner);setSneakArt();};
   ui.querySelector('[data-chat]').onclick=()=>pulse('chat');
   ui.querySelector('[data-erase]').onclick=()=>pulse('erase');
   ui.querySelector('[data-hide]').onclick=()=>{panel.hidden=true;editor.blur();};
   ui.querySelector('[data-enter]').onclick=async()=>{if(await typeText()){pulse('enter');panel.hidden=true;editor.blur();}};
   ui.querySelector('[data-send]').onclick=typeText;
   panel.onsubmit=e=>{e.preventDefault();void typeText();};
   chat.addEventListener('compositionstart',()=>{chatComposing=true;});
   // Safari may deliver the final input event on either side of compositionend.
   chat.addEventListener('compositionend',()=>{chatComposing=false;setTimeout(flushChat,0);});
   chat.addEventListener('input',flushChat);
   chat.form.onsubmit=e=>{e.preventDefault();flushChat();chatQueue.push('enter');void pumpChat();};
   // Game key handlers live on window and prevent default; allow native IME
   // editing inside our input, and only deliver committed text on explicit Send.
   for(const t of ['keydown','keyup','keypress'])window.addEventListener(t,e=>{if((e.target===editor||e.target===chat)&&!generated.has(e))e.stopImmediatePropagation();},true);
  }
  bindCanvas();render();
 }
 async function typeText(){
  if(sending)return false;sending=true;const text=editor.value;editor.value='';const version=generation;
  // Unidentified releases must not carry a printable key: the native client's
  // text queue otherwise accepts it a second time on keyup (e.g. //llooggiinn).
  try{for(let i=0;i<text.length;i++){if(generation!==version)break;key('keydown','Unidentified',text[i],0);await new Promise(r=>setTimeout(r,30));key('keyup','Unidentified','',0);await new Promise(r=>setTimeout(r,30));}}
  finally{sending=false;}return generation===version;
 }
 window.addEventListener('resize',positionSlots);
 setInterval(()=>{if(!document.hidden)readFlight();},100);
 window.addEventListener('blur',releaseAll);window.addEventListener('pagehide',()=>{generation++;releaseAll();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){generation++;chatQueue.length=0;releaseAll();}});
 document.addEventListener('DOMContentLoaded',mount,{once:true});
 new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});hook();
})();
