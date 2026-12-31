import { isNativeApp } from './native.js';

const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
export function controls(canvas,state,render,isWatch=()=>true){
  const get=id=>document.getElementById(id);
  const names=['Barrel','In the tube','Shoreline','Aerial','Surfer'];
  const views=get('views'),settings=get('settings'),ui=get('ui');
  const label=get('camera').querySelector('span');
  let timer;
  function wake(){
    if(!isWatch())return;
    ui.classList.remove('sleep');
    clearTimeout(timer);
    if(settings.hidden&&views.hidden&&!state.paused)timer=setTimeout(()=>ui.classList.add('sleep'),3200);
  }
  function menu(el=null){
    for(const [container,id] of [[views,'camera'],[settings,'tune']]){
      container.hidden=container!==el;
      get(id).setAttribute('aria-expanded',String(!container.hidden));
    }
    wake();
  }
  function hasOpenMenu(){
    return !views.hidden || !settings.hidden;
  }
  function refresh(){
    get('play').setAttribute('aria-label',state.paused?'Play':'Pause');
    get('play').innerHTML='<svg viewBox="0 0 24 24"><path style="fill:currentColor" d="'+(state.paused?'M7 4l12 8-12 8z':'M6 5h3v14H6zM15 5h3v14h-3z')+'"/></svg>';
    label.textContent=names[state.view];
    Array.from(views.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.view)));
    get('speed').textContent=state.speed+'×';
    wake();
  }
  function select(i){state.view=i;state.orbit=0;state.pitch=0;state.zoom=1;menu();refresh();render()}
  names.forEach((name,i)=>{
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>select(i);views.append(b);
  });
  get('camera').onclick=()=>menu(views.hidden?views:null);
  get('tune').onclick=()=>menu(settings.hidden?settings:null);
  get('play').onclick=()=>{state.paused=!state.paused;menu();refresh()};
  get('speed').onclick=()=>{
    const rates=[1,.5,.25,1.5];
    state.speed=rates[(rates.indexOf(state.speed)+1)%rates.length];menu();refresh();
  };
  get('size').oninput=e=>{
    const h=+e.target.value;get('metres').textContent=h.toFixed(1)+' m';state.size=h/3.9;render();
  };
  get('mist').oninput=e=>{
    state.spray=+e.target.value/100;get('amount').textContent=e.target.value+'%';render();
  };
  get('visible').onchange=e=>{state.surfer=e.target.checked;render()};
  const fs=get('full');
  if(isNativeApp()||(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled))fs.hidden=true;
  fs.onclick=async()=>{
    menu();
    try{
      if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
      else await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen)?.call(document.documentElement);
    }catch{}
  };
  addEventListener('keydown',e=>{
    if(!isWatch())return;
    if(e.code==='Escape'){menu();return}
    if(e.target.tagName==='INPUT')return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();get('play').click()}
    if(e.code==='KeyF'&&!fs.hidden)fs.click();
    if(e.code==='ArrowRight'||e.code==='ArrowLeft')select((state.view+(e.code==='ArrowLeft'?4:1))%5);
    if(e.code==='KeyR')select(state.view);
    if(e.code==='KeyH')ui.classList.toggle('sleep');
  });
  const pointers=new Map();
  const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  let lastTap=0,start=null;
  function clearPointers(){
    for(const id of pointers.keys()){
      try{canvas.releasePointerCapture(id);}catch{}
    }
    pointers.clear();
    start=null;
    lastTap=0;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!isWatch())return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    menu();
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    const pt={x:e.clientX,y:e.clientY};
    start=pointers.size===0?pt:null;
    pointers.set(e.pointerId,pt);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!isWatch()){clearPointers();return}
    const old=pointers.get(e.pointerId);
    if(!old)return;
    const pinch=pointers.size===2, before=pinch?distance():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch)state.zoom=clamp(state.zoom*before/Math.max(1,distance()),.57,1.53);
    else if(pointers.size===1){
      state.orbit=clamp(state.orbit-(e.clientX-old.x)*.0044,-1.75,1.75);
      state.pitch=clamp(state.pitch+(e.clientY-old.y)*.003,-.47,1.13);
    }else return;
    render();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    const tapStart=start;
    if(!pointers.size)start=null;
    if(!isWatch())return;
    if(!pointers.size&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5){
      const now=performance.now();if(now-lastTap<335)select(state.view);lastTap=now;
    }
  });
  const dropPointer=e=>{
    if(pointers.delete(e.pointerId)&&!pointers.size)start=null;
  };
  canvas.addEventListener('pointercancel',dropPointer);
  canvas.addEventListener('lostpointercapture',dropPointer);
  addEventListener('blur',clearPointers);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPointers()});
  canvas.addEventListener('wheel',e=>{
    if(!isWatch())return;
    e.preventDefault();state.zoom=clamp(state.zoom*Math.exp(e.deltaY*.0013),.57,1.53);render();
  },{passive:false});
  addEventListener('pointermove',wake,{passive:true});
  addEventListener('pointerdown',wake,{passive:true});
  ui.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'||e.pointerType==='touch')setTimeout(()=>document.activeElement?.blur(),10)});
  refresh();
  if(new URLSearchParams(location.search).has('clean'))ui.hidden=true;
  return {refresh,select,menu,hasOpenMenu,clearPointers};
}
