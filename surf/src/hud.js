// The HUD owns input edges, not simulation time. As a result a held paddle
// cannot accidentally catch the wave or pop the rider up on the same press.
const glyph = (path,body='')=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/>${body}</svg>`;
const arrow=glyph('M4 12h16m-7-7 7 7-7 7');
const curl=glyph('M2 19h20M2 16C7 16 6 5 15 5c4 0 6 2 7 5-3-2-7-2-7 2 0 2 2 4 5 4h2');
const slope=glyph('M2 19h20M2 14c3 1 5 1 8-2l4-4c3-3 5-3 8-2M14 15l2-2c2-2 4-3 6-2');
const restart=glyph('M4 4v6h6M4.5 10a8 8 0 1 1 .5 6');
const icons={
  paddle:glyph('M3 15c3-3 5 3 9 0s6 3 9 0M3 20c3-3 5 3 9 0s6 3 9 0M5 10h13M8 10l4-6 4 2','<circle cx="19" cy="7" r="1.6"/>'),
  catch:curl,glide:glyph('M12 16V3m-6 6 6-6 6 6M3 19q9 4 18 0'),
  pop:glyph('M4 12l5 5 11-11'),miss:restart
};
const style=`
#surfHUD{--ink:#052e34;--glass:#041e29db;--accent:var(--sea,#a2f8e4);--gap:clamp(14px,2.6vmin,30px);--pad-l:max(var(--gap),env(safe-area-inset-left));--pad-r:max(var(--gap),env(safe-area-inset-right));--pad-b:max(var(--gap),env(safe-area-inset-bottom));position:fixed;inset:0;pointer-events:none;z-index:2;color:#fff;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-variant-numeric:tabular-nums}
#surfHUD .glass{background:var(--glass);border:1px solid #e2fff833;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 3px 22px #03233028}
#surfHUD .hudTop{display:flex;align-items:center;justify-content:space-between;position:absolute;top:max(var(--gap),env(safe-area-inset-top));left:var(--pad-l);right:var(--pad-r)}
#surfHUD button{pointer-events:auto;touch-action:none;padding:0 16px;min-height:44px;gap:8px;line-height:1;font-weight:610;letter-spacing:-.01em}
#surfHUD button:focus-visible{outline:3px solid white;outline-offset:3px}
#surfHUD .cta{background:var(--accent);color:var(--ink);box-shadow:0 3px 19px #05263240;border:1px solid #f5fffc5e}
#surfHUD .cta:hover{background:#cefef4}
#surfHUD #ride{padding:0 21px 0 17px;height:48px;font-size:15px;font-weight:700}
#ride svg{width:17px;height:17px;fill:currentColor}
#surfHUD .waveModes{display:flex;gap:2px;align-items:center;border-radius:40px;padding:4px}
#surfHUD .waveModes button{height:39px;min-height:39px;padding:0 15px;color:#e7f3f4}
#surfHUD .waveModes svg{width:19px;height:19px}
#surfHUD .waveModes button[aria-pressed=true]{background:#a5f4df24;color:var(--accent);box-shadow:inset 0 0 0 1px #a5f4df33}
#surfHUD .mirror svg,#left svg{transform:scaleX(-1)}
#surfHUD .telemetry{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:13px;padding:0 19px;border-radius:27px;height:44px;white-space:nowrap;line-height:1}
#surfHUD .telemetry b{font-size:17px;letter-spacing:-.03em;font-weight:660}
#surfHUD .telemetry span{font-size:12px;color:#c2dce1}
#surfHUD .telemetry em{display:inline-block;width:1px;height:15px;background:#d0eff135}
#surfHUD .telemetry svg{color:var(--accent);margin-right:-5px}
#ridePrompt{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--pad-b);padding:11px 9px 9px;border-radius:27px;text-align:center;width:min(276px,100vw - 2 * var(--gap))}
#ridePrompt .cue{padding:0 7px 10px;display:grid;gap:9px}
#rideHint,#steerHint{font-size:13px;font-weight:520;line-height:1.33;letter-spacing:.005em}
#rideHint{overflow-wrap:anywhere}
#ridePrompt .track{position:relative;background:#9ed6de38;border-radius:9px;height:5px;margin:0 4px}
#ridePrompt .track.paddle:after{content:'';position:absolute;background:white;top:-2px;bottom:-2px;width:2px;left:65%;border-radius:3px}
#ridePrompt .fill{height:100%;background:var(--accent);transform-origin:left;border-radius:inherit}
#ridePrompt .urgent{background:#ffb888}
#surfHUD #action{width:100%;font-size:17px;font-weight:710;height:52px;border-radius:37px;box-shadow:none}
#surfHUD #action.isHeld{background:#ddfff8;box-shadow:inset 0 2px 8px #005a6340}
#surfHUD #action:disabled{cursor:default;opacity:.78}
#surfHUD .steer{position:absolute;bottom:var(--pad-b);width:clamp(74px,10vw,120px);height:clamp(62px,9vmin,90px);border-radius:29px;touch-action:none}
#surfHUD .steer svg{width:31px;height:31px;stroke-width:2}
#surfHUD .steer[aria-pressed=true]{background:var(--accent);color:var(--ink)}
#surfHUD #left{left:var(--pad-l)}
#surfHUD #right{right:var(--pad-r)}
#steerHint{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--pad-b) + 12px);border-radius:27px;text-align:center;max-width:calc(100vw - 198px);width:max-content;padding:10px 16px;transition:opacity .35s}
#surfHUD #restart{padding:0;width:45px}
#surfHUD #exitRide{padding-left:12px}
@media(max-width:520px){
 #surfHUD{--gap:12px}
 #surfHUD #ride{height:46px;padding:0 15px 0 12px;font-size:14px;gap:6px}
 #surfHUD .waveModes button{font-size:13px;padding:0 11px;gap:6px}
 #surfHUD .waveModes svg{width:17px;height:17px}
 #surfHUD .telemetry{gap:10px;padding:0 14px;height:41px}
 #surfHUD .telemetry b{font-size:16px}
 #surfHUD .telemetry svg{display:none}
 #surfHUD #exitRide{gap:4px;padding:0 13px 0 10px}
 #steerHint{font-size:12px;bottom:calc(var(--pad-b) + 4px);padding:8px 10px;max-width:calc(100vw - 185px)}
}
@media(max-width:365px){
 #surfHUD{--gap:8px}
 #surfHUD .waveModes svg,#surfHUD #exitRide svg{display:none}
 #surfHUD .waveModes button{padding:0 10px}
 #surfHUD .telemetry{gap:8px;padding:0 10px}
}
@media(max-height:520px) and (orientation:landscape){
 #surfHUD{--gap:10px}
 #ridePrompt{width:min(450px,100vw - 2 * var(--gap));display:flex;align-items:center;border-radius:31px;padding:6px 6px 6px 11px;gap:6px}
 #ridePrompt .cue{padding:0 8px;flex:1;gap:6px}
 #surfHUD #action{width:163px;height:46px;font-size:16px}
 #surfHUD .steer{height:58px}
}
`;

export function mountHUD(state,game,render){
  const byId=id=>document.getElementById(id);
  const preview=byId('ui'),clean=new URLSearchParams(location.search).has('clean');
  const hud=document.createElement('div');
  hud.id='surfHUD';hud.hidden=clean;
  hud.innerHTML=`
  <style>${style}</style>
  <div id="wavePicker" class="hudTop">
    <div class="glass waveModes" role="group" aria-label="Wave type">
      <button id="barrel">${curl}Barrel</button>
      <button id="standard">${slope}Standard</button>
    </div>
    <button id="ride" class="cta" aria-keyshortcuts="Enter">${glyph('M6 4v16l14-8Z')}Ride wave</button>
  </div>
  <div id="inWater" hidden>
    <div class="hudTop">
      <button class="glass mirror" id="exitRide" aria-keyshortcuts="Escape">${arrow}Exit</button>
      <div class="glass telemetry">
        ${glyph('M3 18a10 10 0 1 1 18 0M12 14l5-6','<circle cx="12" cy="14" r="1.3"/>')}
        <div><b id="rideSpeed">0.0</b> <span>km/h</span></div>
        <em></em>
        <div><b id="rideDistance">0</b> <span>m</span></div>
      </div>
      <button class="glass" id="restart" aria-keyshortcuts="R" title="Restart ride" aria-label="Restart ride">${restart}</button>
    </div>
    <div id="ridePrompt" class="glass">
      <div class="cue">
        <div id="rideHint" role="status" aria-live="polite"></div>
        <div id="rideTrack" class="track" role="meter" aria-valuemin="0" aria-valuemax="100"><div class="fill" id="rideFill"></div></div>
      </div>
      <button id="action" class="cta" aria-describedby="rideHint" aria-keyshortcuts="Space"></button>
    </div>
    <div id="carve" hidden>
      <button class="glass steer" id="left" aria-label="Steer left, down the wave face" aria-keyshortcuts="A ArrowLeft">${arrow}</button>
      <div id="steerHint" class="glass" role="status"></div>
      <button class="glass steer" id="right" aria-label="Steer right, up the wave face" aria-keyshortcuts="D ArrowRight">${arrow}</button>
    </div>
  </div>`;
  document.body.append(hud);
  const refs={};
  hud.querySelectorAll('[id]').forEach(el=>refs[el.id]=el);
  const {barrel,standard,ride,exitRide,restart:retry,action,left,right,rideTrack,rideFill}=refs;
  let previousPhase,previousStandard,progress=-1,direction=0,fade=false;
  const coarse=matchMedia('(pointer:coarse)');
  const presses=new Set(),turns=new Map();
  const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text};
  function hint(phase,held){
    const touch=coarse.matches;
    switch(phase){
      case 'paddle':return held?'Keep holding until the cue':touch?'Hold Paddle to build speed':'Hold Paddle or Space to build speed';
      case 'catch':return held?'Release, then tap to catch!':touch?'Tap Catch wave now!':'Click or press Space to catch!';
      case 'glide':return held?'Release, then tap to stand!':touch?'Tap Pop up to stand':'Click or press Space to stand';
      case 'pop':return 'Get ready to steer';
      case 'miss':return game.reason||'The wave got away';
      default:return '';
    }
  }
  function refreshHUD(){
    const phase=game.phase,watch=phase==='watch',standing=phase==='surf';
    const changed=phase!==previousPhase;
    if(changed){
      previousPhase=phase;
      refs.wavePicker.hidden=!watch;
      refs.inWater.hidden=watch;
      preview.hidden=clean||!watch;
      refs.carve.hidden=!standing;
      refs.ridePrompt.hidden=standing;
      if(!watch&&!standing){
        const label={paddle:'Paddle',catch:'Catch wave',glide:'Pop up',pop:'Standing up',miss:'Try again'}[phase];
        action.innerHTML=(icons[phase]||'')+label;
        action.disabled=phase==='pop';
        rideTrack.hidden=phase==='pop'||phase==='miss';
        rideTrack.classList.toggle('paddle',phase==='paddle');
        rideTrack.setAttribute('aria-label',phase==='paddle'?'Paddling power':'Time remaining');
        progress=-1;
      }
      if(standing)setText(refs.steerHint,coarse.matches?'Hold to steer · Left down the face, right up':'Steer with ← → or A / D · Left down the face, right up');
    }
    if(watch){
      if(previousStandard!==state.standard){
        previousStandard=state.standard;
        barrel.setAttribute('aria-pressed',String(!state.standard));
        standard.setAttribute('aria-pressed',String(!!state.standard));
      }
      return;
    }
    setText(refs.rideSpeed,(game.speed*3.6).toFixed(1));
    setText(refs.rideDistance,String(Math.floor(game.distance)));
    if(standing){
      const f=game.distance>34;
      if(f!==fade){refs.steerHint.style.opacity=f?'0':'1';fade=f}
      if(changed){
        left.setAttribute('aria-pressed',String(direction===-1));
        right.setAttribute('aria-pressed',String(direction===1));
      }
      return;
    }
    setText(refs.rideHint,hint(phase,presses.size>0));
    if(!rideTrack.hidden){
      const p=Math.round(100*Math.min(1,Math.max(0,phase==='paddle'?game.power:game.window)));
      if(p!==progress){
        progress=p;
        rideFill.style.transform='scaleX('+p*.01+')';
        rideTrack.setAttribute('aria-valuenow',String(p));
        rideFill.classList.toggle('urgent',phase!=='paddle'&&p<33);
      }
    }
  }
  const drive=()=>{
    const d=[...turns.values()].pop()||0;
    if(d===direction)return;
    direction=d;
    left.setAttribute('aria-pressed',String(d===-1));
    right.setAttribute('aria-pressed',String(d===1));
    game.steer(d);
  };
  const push=(token,d=0)=>{
    if(game.phase==='watch')return;
    if(d){
      if(game.phase==='surf'){turns.set(token,d);drive()}
    }else if(!presses.has(token)&&!['pop','surf'].includes(game.phase)){
      presses.add(token);
      if(presses.size===1)game.action(true);
      action.classList.add('isHeld');
      refreshHUD();
    }
  };
  const release=token=>{
    if(turns.delete(token))drive();
    if(presses.delete(token)&&!presses.size){
      game.action(false);
      action.classList.remove('isHeld');
      refreshHUD();
    }
  };
  const releaseAll=()=>{
    for(const token of presses)release(token);
    turns.clear();drive();
  };
  function hold(button,d){
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();button.setPointerCapture(e.pointerId);
      push(e.pointerId,d);
    };
    const up=e=>release(e.pointerId);
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=up;
    button.oncontextmenu=e=>e.preventDefault();
    // Keyboard and accessibility switches may dispatch click alone.
    button.onclick=e=>{if(!e.detail&&!presses.size){push('assist',d);release('assist')}};
  }
  hold(action,0);hold(left,-1);hold(right,1);
  const change=fn=>{releaseAll();fn();refreshHUD();render()};
  for(const mode of [barrel,standard]){
    mode.onclick=e=>{
      if(e.detail)mode.blur();
      change(()=>game.setWave(mode===standard));
    };
  }
  ride.onclick=retry.onclick=()=>change(()=>game.start());
  exitRide.onclick=()=>change(()=>game.exit());
  const turnKeys={KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1};
  const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    const code=e.code;
    if(game.phase==='watch'){
      if(code==='Enter'&&!e.repeat&&!e.target.closest?.('input,select,button')){stop(e);ride.click()}
      return;
    }
    if(!['Space','KeyR','Escape'].includes(code)&&!turnKeys[code])return;
    stop(e);
    if(e.repeat)return;
    if(code==='KeyR')retry.click();
    else if(code==='Escape')exitRide.click();
    else push(code,turnKeys[code]||0);
  },true);
  addEventListener('keyup',e=>{if(presses.has(e.code)||turns.has(e.code)){stop(e);release(e.code)}},true);
  addEventListener('blur',releaseAll);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAll()});
  refreshHUD();
  return refreshHUD;
}
