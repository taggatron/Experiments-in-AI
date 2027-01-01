import { boards, surfers, ratings } from './gear.js';
import { thumbnails } from './thumbnails.js';

const css = `
body.selecting #ui, body.selecting #surfHUD {display:none!important}
body.selecting canvas{cursor:default}
#lineup{
 --panel:clamp(307px,31vw,415px);--gap:clamp(11px,2.7vh,28px);
 --mint:#a3f8dd;--edge:max(5.5vw,calc(18px + var(--safe-left)));
 position:fixed;inset:0;z-index:5;display:flex;align-items:center;
 background:linear-gradient(90deg,#031d29f5 0%,#031d29e3 18%,#031d29ae 34%,#05253322 57%,transparent 78%);
 font-variant-numeric:tabular-nums;letter-spacing:-.01em;
}
#kit{
 margin-left:var(--edge);width:var(--panel);display:grid;gap:var(--gap);
 max-height:calc(100dvh - var(--safe-top) - var(--safe-bottom));overflow-y:auto;
 padding:16px 4px;scrollbar-width:none;
}
#wordmark{display:flex;align-items:center;gap:12px;font-size:clamp(27px,3.05vw,43px);font-weight:950;text-transform:uppercase;letter-spacing:-.065em;line-height:1;transform:skew(-9deg)}
#wordmark svg{width:1.21em;height:1.1em;color:var(--mint);stroke-width:2.5}
#lineup h2{margin:0 0 9px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#c9e2e7;text-shadow:0 1px 4px #012634;line-height:1}
.line-head{display:flex;justify-content:space-between}
.line-head output{font-size:12px;color:#cbefe9;text-shadow:0 1px 4px #012634;line-height:1}
.kit-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#kit .kit-item{
 position:relative;display:flex;flex-direction:column;justify-content:flex-end;
 border-radius:15px;border:1px solid #d1f7f636;background:#092c3bc9;min-width:0;
 gap:0;overflow:hidden;height:auto;padding:0;font-weight:650;font-size:15px;
 transition:background .15s,box-shadow .15s;
}
#kit .kit-item:hover{background:#244957}
#kit .kit-item[aria-pressed=true]{border-color:var(--mint);background:#165255;box-shadow:0 0 0 1px var(--mint)}
#kit .kit-item[aria-pressed=true]::after{content:'';position:absolute;right:7px;top:7px;background:var(--mint);height:8px;width:8px;box-shadow:0 0 0 3px #0835396b;border-radius:50%}
.kit-item img{display:block;object-fit:contain;object-position:50% 100%;height:clamp(68px,10.8vh,98px);width:100%;background:radial-gradient(ellipse at 49% 90%,#64999d88,transparent 85%)}
#boardSet img{height:clamp(42px,6.65vh,60px);padding:10px 7px 6px;object-position:center}
.kit-item span{display:block;width:100%;padding:7px 0 8px;background:#061c2988}
.kit-item[aria-pressed=true] span{color:#042933;background:var(--mint)}
.line-totals{display:grid;gap:8px}
.line-totals>div{display:grid;grid-template-columns:84px 1fr 48px;align-items:center;gap:10px}
.line-totals b{font-size:14px;font-weight:600}
.line-totals output{font-size:13px;color:#e1f6fa;text-align:right;white-space:nowrap}
.scale{display:grid;grid-template-columns:repeat(10,1fr);gap:3px}
.scale span{height:8px;background:#b5dae633;border-radius:1px;transform:skew(-11deg)}
.scale .filled{background:var(--mint)}
#airScale .filled{background:#ffca75}
#kit .breaks{background:#061f2bd4;border:1px solid #bcf5f340;border-radius:13px;display:flex;gap:4px;padding:4px}
#kit .breaks button{width:50%;height:38px;font-weight:600;border-radius:9px}
#kit .breaks button[aria-pressed=true]{background:#b3faee26;color:var(--mint);box-shadow:inset 0 0 0 1px #8df2de6b}
#launch{background:var(--mint);color:#072c36;font-size:18px;font-weight:750;height:54px;border-radius:15px;gap:12px}
#launch:hover{background:#d6fff4}#launch svg{stroke-width:2.3}
#watchOnly{position:absolute;right:max(20px,var(--safe-right));top:max(18px,var(--safe-top));padding:0 19px;border:1px solid #d4f9ff55;background:#032431ba;backdrop-filter:blur(14px);font-weight:620}
#watchOnly:hover{background:#052432f2}
#watchOnly svg{height:16px;width:16px;fill:currentColor}
#lineupMap{position:absolute;right:calc(max(20px,var(--safe-right)) + 112px);top:max(18px,var(--safe-top));padding:0 15px;border:1px solid #a3f8dd55;background:#032431d4;backdrop-filter:blur(14px);font-weight:640;color:#dffbf4;gap:7px}
#lineupMap:hover{background:#083848f2;border-color:var(--mint)}
#lineupMap svg{height:17px;width:17px;color:var(--mint)}
#reselect{display:flex;gap:7px;border-radius:28px;height:44px;font-size:14px;letter-spacing:0}
@media(max-aspect-ratio: 1/1){
 #lineup{justify-content:center;align-items:flex-end;background:linear-gradient(180deg,#011d3077,transparent 14%),linear-gradient(0deg,#031a26 0%,#032332fa 32%,#032332bb 48%,transparent 64%)}
 #lineup #kit{margin:0;padding:0 4px max(15px,var(--safe-bottom));width:min(94%,440px);gap:clamp(9px,1.56dvh,18px)}
 #wordmark{position:absolute;top:max(20px,var(--safe-top));left:16px;font-size:clamp(19px,5.2vw,29px);gap:5px;text-shadow:0 1px 9px #00212f9a}
 #watchOnly{right:12px;top:max(12px,calc(var(--safe-top) - 8px));height:39px;font-size:13px;padding:0 12px}
 #lineupMap{right:12px;top:max(58px,calc(var(--safe-top) + 38px));height:36px;font-size:12.5px;padding:0 11px}
 #lineup h2{margin-bottom:7px;font-size:10px}
 #kit .kit-item{font-size:14px;border-radius:12px}
 .kit-item img{height:clamp(49px,8.6dvh,81px)}
 #boardSet img{height:clamp(33px,5dvh,46px);padding:7px 8px 3px}
 .kit-item span{padding:6px 0}
 #launch{height:49px}
}
@media(max-height:680px){
 #lineup{--gap:11px}
 #lineup h2{margin-bottom:6px}
 #kit .kit-item{font-size:13px;border-radius:11px}
 #kit .kit-item span{padding:4px 0}
 #kit .kit-item img{height:clamp(42px,8vh,58px)}
 #kit #boardSet img{height:32px;padding:5px 9px 3px}
 #kit .breaks button{height:32px}
 #kit #launch{height:42px;font-size:16px}
 .line-head output{font-size:11px}.line-totals b{font-size:12px}
 .line-totals{gap:5px}
}
@media(max-height:500px) and (orientation:landscape){
 #lineup{--edge:max(12px,var(--safe-left));--gap:7px;--panel:clamp(258px,42vw,352px)}
 #kit{padding:5px 4px;margin-bottom:var(--safe-bottom);margin-top:var(--safe-top)}
 #kit #wordmark{display:none}
 #lineup h2{font-size:10px;margin-bottom:4px}
 #kit .kit-item img{height:clamp(34px,11dvh,51px)}
 #kit #boardSet img{height:27px;padding:4px 12px 1px}
 #kit #launch{height:38px}
 #kit .breaks{padding:2px}
 #kit .breaks button{height:29px;font-size:13px}
 #watchOnly{height:36px;top:10px}
 #lineupMap{height:36px;top:10px;right:calc(max(20px,var(--safe-right)) + 104px);padding:0 12px;font-size:13px}
 #lineup #waveSet h2{display:none}
}
@media(max-height:340px) and (orientation:landscape){#lineup{--gap:5px}#kit .kit-item span{padding:2px 0}#kit #launch{height:32px}}
`;

export function createLineup(state,game,{render,openWatch,openMap,getSpot,start,apply}){
  const params=new URLSearchParams(location.search);
  const root=document.createElement('section');
  root.id='lineup';
  root.hidden=true;
  root.setAttribute('aria-label','Choose your surfer, board and wave');
  const choices=(id,title,options,offset)=>`
    <div id="${id}Set">
      <div class="line-head"><h2>${title}</h2><output id="${id}Value"></output></div>
      <div class="kit-options" role="group" aria-label="${title}">
      ${options.map((o,i)=>`<button type="button" class="kit-item" data-${id}="${i}" aria-label="${o.name}, ${o.style}, handling ${o.handling}, air ${o.air}"><img src="${thumbnails[i+offset]}" alt="" draggable="false"><span>${o.name}</span></button>`).join('')}
      </div>
    </div>`;
  const meter=(title,id)=>`<div><b>${title}</b><div id="${id}Scale" class="scale" aria-hidden="true">${'<span></span>'.repeat(10)}</div><output aria-label="Combined ${title}" id="${id}Total"></output></div>`;
  root.innerHTML=`<style>${css}</style>
    <div id="kit">
      <div id="wordmark"><svg viewBox="0 0 44 36"><path d="M2 27C11 26 11 5 26 5Q37 5 41 16C31 9 23 15 25 21Q26 25 33 25H42M3 32H39M7 27Q16 25 21 13"/></svg>Breakwater</div>
      ${choices('rider','Surfer',surfers,0)}
      ${choices('board','Board',boards,3)}
      <div class="line-totals" aria-live="polite">${meter('Handling','handling')}${meter('Air height','air')}</div>
      <div id="waveSet"><h2>Wave</h2><div class="breaks" role="group" aria-label="Wave">
        <button id="pickStandard"><svg viewBox="0 0 24 24"><path d="M2 19h20M2 14c3 1 5 1 8-2l4-4c3-3 5-3 8-2M14 15l2-2c2-2 4-3 6-2"/></svg>Standard</button>
        <button id="pickBarrel"><svg viewBox="0 0 24 24"><path d="M2 19h20M2 16C7 16 6 5 15 5c4 0 6 2 7 5-3-2-7-2-7 2 0 2 2 4 5 4h2"/></svg>Barrel</button></div></div>
      <button id="launch">Start ride<svg viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg></button>
    </div>
    <button id="lineupMap" type="button" aria-label="Open world tour globe"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg><span id="lineupSpot">World</span></button>
    <button id="watchOnly"><svg viewBox="0 0 24 24"><path d="M6 4v16l14-8Z"/></svg>Watch</button>`;
  document.body.append(root);
  const get=id=>root.querySelector('#'+id);
  function refresh(){
    const {riderId:r,boardId:b}=state;
    const stats=ratings(r,b);
    for(const [id,idx,options] of [['rider',r,surfers],['board',b,boards]]){
      const o=options[idx];
      get(id+'Value').textContent=o.style+'  ·  '+o.handling+' handling  ·  '+o.air+' air';
      root.querySelectorAll('[data-'+id+']').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===idx)));
    }
    for(const key of ['handling','air']){
      Array.from(get(key+'Scale').children).forEach((bar,i)=>bar.classList.toggle('filled',i<stats[key]));
      get(key+'Total').textContent=stats[key]+' / 10';
    }
    get('pickStandard').setAttribute('aria-pressed',String(state.standard));
    get('pickBarrel').setAttribute('aria-pressed',String(!state.standard));
    const spot=getSpot?.();
    if(spot)get('lineupSpot').textContent=spot.name;
    apply(r,b);
  }
  function open(){
    state.selecting=true;
    document.body.classList.add('selecting');root.hidden=false;
    refresh();
  }
  function close(){
    state.selecting=false;
    document.body.classList.remove('selecting');root.hidden=true;
  }
  root.querySelectorAll('[data-rider]').forEach((b,i)=>b.onclick=()=>{state.riderId=i;refresh();render()});
  root.querySelectorAll('[data-board]').forEach((b,i)=>b.onclick=()=>{state.boardId=i;refresh();render()});
  get('pickStandard').onclick=()=>{game.setWave(true);refresh();render()};
  get('pickBarrel').onclick=()=>{game.setWave(false);refresh();render()};
  get('launch').onclick=()=>{close();start()};
  get('lineupMap').onclick=()=>{close();openMap?.()};
  get('watchOnly').onclick=()=>{close();openWatch();render()};
  window.addEventListener('keydown',e=>{
    if(!state.selecting||e.repeat)return;
    if(e.code==='Escape'||(e.code==='Enter'&&!e.target.closest?.('button'))){
      e.stopImmediatePropagation();e.preventDefault();
      get(e.code==='Escape'?'watchOnly':'launch').click();
    }
  },true);
  if(!params.has('clean')&&!params.has('watch')&&!params.has('view')&&!params.has('map')&&(!params.has('pause')||params.has('lineup')))open();
  return {open,close,refresh};
}
