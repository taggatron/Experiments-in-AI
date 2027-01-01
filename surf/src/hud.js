// The HUD owns input edges, not simulation time. As a result a held paddle
// cannot accidentally catch the wave or pop the rider up on the same press.
import { APP_VERSION, APP_BUILD } from './version.js';

const glyph = (path, body = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/>${body}</svg>`;
const arrow = glyph('M4 12h16m-7-7 7 7-7 7');
const curl = glyph('M2 19h20M2 16C7 16 6 5 15 5c4 0 6 2 7 5-3-2-7-2-7 2 0 2 2 4 5 4h2');
const slope = glyph('M2 19h20M2 14c3 1 5 1 8-2l4-4c3-3 5-3 8-2M14 15l2-2c2-2 4-3 6-2');
const restart = glyph('M4 4v6h6M4.5 10a8 8 0 1 1 .5 6');
const soundOn = glyph('M11 5 6 9H2v6h4l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12');
const soundOff = glyph('M11 5 6 9H2v6h4l5 4V5Zm5 4 6 6m0-6-6 6');
const infoIcon = glyph('M12 16v-4m0-4h.01','<circle cx="12" cy="12" r="9"/>');
const camIcon = glyph('M3 6.5h3l2-3h8l2 3h3q1.5 0 1.5 1.5v11q0 1.5-1.5 1.5H3q-1.5 0-1.5-1.5V8q0-1.5 1.5-1.5Z','<circle cx="12" cy="13" r="4"/>');
const closeIcon = glyph('M6 6l12 12M18 6 6 18');
const globeIcon = glyph('M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20','<circle cx="12" cy="12" r="10"/>');

const icons = {
  paddle: glyph('M3 15c3-3 5 3 9 0s6 3 9 0M3 20c3-3 5 3 9 0s6 3 9 0M5 10h13M8 10l4-6 4 2', '<circle cx="19" cy="7" r="1.6"/>'),
  catch: curl,
  glide: glyph('M12 16V3m-6 6 6-6 6 6M3 19q9 4 18 0'),
  pop: glyph('M4 12l5 5 11-11'),
  miss: restart,
};

const style = `
#surfHUD{--ink:#052e34;--glass:#041e29db;--accent:var(--sea,#a2f8e4);--gap:clamp(12px,2.4vmin,28px);--pad-t:max(var(--gap),calc(var(--safe-top,0px) + 6px));--pad-l:max(var(--gap),var(--safe-left,0px));--pad-r:max(var(--gap),var(--safe-right,0px));--pad-b:max(var(--gap),var(--safe-bottom,0px));--steer-w:clamp(80px,11vw,122px);position:fixed;inset:0;pointer-events:none;z-index:3;color:#fff;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-variant-numeric:tabular-nums}
#surfHUD .glass{background:var(--glass);border:1px solid #e2fff833;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 3px 22px #03233028}
#surfHUD .hudTop{display:flex;align-items:center;justify-content:space-between;gap:8px;position:absolute;top:var(--pad-t);left:var(--pad-l);right:var(--pad-r)}
#surfHUD .hudGroup{display:flex;align-items:center;gap:8px}
#surfHUD button{pointer-events:auto;touch-action:none;padding:0 16px;min-height:44px;gap:8px;line-height:1;font-weight:610;letter-spacing:-.01em}
#surfHUD button:focus-visible{outline:3px solid white;outline-offset:3px}
#surfHUD .iconBtn{padding:0;width:44px;min-width:44px;border-radius:50%}
#surfHUD .cta{background:var(--accent);color:var(--ink);box-shadow:0 3px 19px #05263240;border:1px solid #f5fffc5e}
#surfHUD .cta:hover{background:#cefef4}
#surfHUD #ride{padding:0 21px 0 17px;height:48px;font-size:15px;font-weight:700}
#ride svg{width:17px;height:17px;fill:currentColor}
#surfHUD .waveModes{display:flex;gap:2px;align-items:center;border-radius:40px;padding:4px}
#surfHUD .waveModes button{height:39px;min-height:39px;padding:0 15px;color:#e7f3f4}
#surfHUD .waveModes svg{width:19px;height:19px}
#surfHUD .waveModes button[aria-pressed=true]{background:#a5f4df24;color:var(--accent);box-shadow:inset 0 0 0 1px #a5f4df33}
#surfHUD .mirror svg,#left svg{transform:scaleX(-1)}
#watchSub{position:absolute;top:calc(var(--pad-t) + 56px);left:var(--pad-l);right:var(--pad-r);display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:none}
#bestPill{padding:7px 14px;border-radius:20px;font-size:12px;color:#d8f7f1;display:flex;align-items:center;gap:8px}
#bestPill b{color:var(--accent);font-weight:700}
#surfHUD .telemetry{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:0 17px;border-radius:27px;height:44px;white-space:nowrap;line-height:1}
#surfHUD .telemetry b{font-size:16px;letter-spacing:-.03em;font-weight:660}
#surfHUD .telemetry span{font-size:11px;color:#c2dce1}
#surfHUD .telemetry em{display:inline-block;width:1px;height:15px;background:#d0eff135}
#surfHUD .telemetry svg{color:var(--accent);margin-right:-4px;width:18px;height:18px}
#tubeBadge{position:absolute;top:calc(var(--pad-t) + 54px);left:50%;transform:translateX(-50%);padding:6px 15px;border-radius:22px;background:linear-gradient(120deg,#083d46e8,#0b616be8);border:1px solid #9efce68c;box-shadow:0 0 22px #6ef7d844;font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--accent);white-space:nowrap}
#ridePrompt{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--pad-b);padding:12px 10px 10px;border-radius:27px;text-align:center;width:min(312px,calc(100vw - 2 * max(var(--pad-l),var(--pad-r))))}
#ridePrompt .cue{padding:0 7px 10px;display:grid;gap:9px}
#rideHint,#steerHint{font-size:13px;font-weight:520;line-height:1.35;letter-spacing:.005em}
#rideHint{overflow-wrap:anywhere}
#rideSummary{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:8px 6px 2px;border-top:1px solid #defffa24}
#rideSummary .stat{display:flex;flex-direction:column;gap:2px}
#rideSummary .stat b{font-size:16px;color:var(--accent)}
#rideSummary .stat span{font-size:11px;color:#b8d7dc}
#newBestTag{display:inline-block;margin:0 auto 2px;padding:3px 10px;border-radius:99px;background:#a2f8e428;border:1px solid #a2f8e466;color:var(--accent);font-size:11px;font-weight:700;letter-spacing:.08em}
#ridePrompt .track{position:relative;background:#9ed6de38;border-radius:9px;height:6px;margin:0 4px}
#ridePrompt .track.paddle:after{content:'';position:absolute;background:white;top:-2px;bottom:-2px;width:2px;left:65%;border-radius:3px}
#ridePrompt .fill{height:100%;background:var(--accent);transform-origin:left;border-radius:inherit}
#ridePrompt .urgent{background:#ffb888}
#surfHUD #action{width:100%;font-size:17px;font-weight:710;height:52px;border-radius:37px;box-shadow:none}
#surfHUD #action.isHeld{background:#ddfff8;box-shadow:inset 0 2px 8px #005a6340}
#surfHUD #action:disabled{cursor:default;opacity:.78}
#surfHUD .steer{position:absolute;bottom:var(--pad-b);width:var(--steer-w);height:clamp(66px,9.5vmin,92px);border-radius:29px;touch-action:none}
#surfHUD .steer svg{width:31px;height:31px;stroke-width:2}
#surfHUD .steer[aria-pressed=true]{background:var(--accent);color:var(--ink)}
#surfHUD #left{left:var(--pad-l)}
#surfHUD #right{right:var(--pad-r)}
#steerHint{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--pad-b) + 12px);border-radius:27px;text-align:center;max-width:max(0px,calc(100vw - 2 * (max(var(--pad-l),var(--pad-r)) + var(--steer-w) + 12px)));width:max-content;padding:10px 16px;transition:opacity .35s}
#surfHUD #restart,#surfHUD #rideCam,#surfHUD #rideSound{padding:0;width:44px;min-width:44px;border-radius:50%}
#surfHUD #exitRide{padding-left:12px}
#aboutBackdrop{position:fixed;inset:0;background:#02131ca6;display:grid;place-items:center;padding:max(20px,var(--safe-top)) max(16px,var(--safe-right)) max(20px,var(--safe-bottom)) max(16px,var(--safe-left));pointer-events:auto;z-index:6}
#aboutCard{width:min(420px,100%);max-height:min(82dvh,640px);overflow:auto;border-radius:24px;padding:18px 20px 20px;display:grid;gap:14px;pointer-events:auto}
#aboutCard header{display:flex;align-items:center;justify-content:space-between;gap:12px}
#aboutCard h2{margin:0;font-size:19px;letter-spacing:-.02em}
#aboutCard h3{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--accent)}
#aboutCard p,#aboutCard li{margin:0;font-size:13px;line-height:1.5;color:#d6ecee}
#aboutCard ol{margin:0;padding-left:18px;display:grid;gap:6px}
#aboutCard .recGrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#aboutCard .recBox{background:#09314099;border:1px solid #defffa22;border-radius:14px;padding:10px 12px;display:grid;gap:4px}
#aboutCard .recBox b{font-size:15px;color:#fff}
#aboutCard .recBox span{font-size:12px;color:#b8d7dc}
#aboutCard footer{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#9fc2c8;border-top:1px solid #defffa22;padding-top:12px}
@media(max-width:600px){
 #surfHUD{--gap:10px}
 #surfHUD #ride{height:44px;padding:0 14px 0 12px;font-size:14px;gap:6px}
 #surfHUD .waveModes button{font-size:13px;padding:0 11px;gap:5px}
 #surfHUD .waveModes svg{width:16px;height:16px}
 #surfHUD .telemetry{top:52px;gap:10px;padding:0 14px;height:40px}
 #surfHUD .telemetry b{font-size:15px}
 #surfHUD .telemetry svg{display:none}
 #tubeBadge{top:calc(var(--pad-t) + 100px)}
 #surfHUD #exitRide{gap:4px;padding:0 12px 0 9px;font-size:13px}
 #steerHint{font-size:12px;bottom:calc(var(--pad-b) + 6px);padding:8px 10px}
 #watchSub{top:calc(var(--pad-t) + 52px)}
}
@media(max-width:380px){
 #surfHUD{--gap:8px;--steer-w:68px}
 #surfHUD .waveModes svg,#surfHUD #exitRide svg{display:none}
 #surfHUD .waveModes button{padding:0 9px;font-size:12px}
 #surfHUD .telemetry{gap:8px;padding:0 11px}
 #surfHUD .iconBtn,#surfHUD #restart,#surfHUD #rideCam,#surfHUD #rideSound{width:40px;min-width:40px;min-height:40px;height:40px}
 #surfHUD .hudGroup{gap:6px}
 #surfHUD #ride{padding:0 12px 0 10px;font-size:13px}
}
@media(min-width:601px) and (max-width:820px){
 #surfHUD .telemetry{position:static;transform:none;flex-shrink:0}
}
@media(min-width:601px) and (max-width:720px){
 #surfHUD .telemetry{gap:8px;padding:0 11px}
 #surfHUD .telemetry b{font-size:14px}
 #surfHUD .telemetry svg{display:none}
}
@media(max-height:520px) and (orientation:landscape){
 #surfHUD{--gap:10px}
 #ridePrompt{width:min(480px,calc(100vw - 2 * max(var(--pad-l),var(--pad-r))));display:flex;align-items:center;border-radius:31px;padding:6px 6px 6px 12px;gap:8px}
 #ridePrompt .cue{padding:0 6px;flex:1;min-width:0;gap:5px}
 #rideSummary{padding:5px 4px 0}
 #rideSummary .stat b{font-size:14px}
 #surfHUD #action{width:clamp(132px,26vw,160px);flex-shrink:0;height:46px;font-size:15px}
 #surfHUD .steer{height:58px}
}
@media(min-width:601px) and (max-height:520px) and (orientation:landscape){
 #surfHUD .telemetry{height:40px;gap:10px;padding:0 14px}
 #tubeBadge{top:calc(var(--pad-t) + 48px)}
}
@media(min-width:601px) and (max-width:720px) and (max-height:520px) and (orientation:landscape){
 #surfHUD .telemetry{gap:8px;padding:0 11px}
}

#surfHUD #reselect,#surfHUD #worldBtn{padding:0 13px}
#surfHUD #worldBtn{display:flex;gap:7px;border-radius:28px;height:44px;font-size:14px;letter-spacing:0}
#surfHUD #worldBtn span{max-width:130px;overflow:hidden;text-overflow:ellipsis}
#unlockToast{position:absolute;top:calc(var(--pad-t) + 90px);left:50%;transform:translateX(-50%);padding:7px 16px;border-radius:22px;background:linear-gradient(120deg,#083d46f0,#0d5e6cf0);border:1px solid #ffd18480;box-shadow:0 4px 22px #021a2466;font-size:12.5px;font-weight:700;color:#ffe4a8;white-space:nowrap;max-width:calc(100vw - var(--pad-l) - var(--pad-r));overflow:hidden;text-overflow:ellipsis;z-index:4}
@media(max-width:600px){
 #unlockToast{top:calc(var(--pad-t) + 136px);font-size:11.5px;padding:6px 13px}
}
@media(min-width:601px) and (max-height:520px) and (orientation:landscape){
 #unlockToast{top:calc(var(--pad-t) + 84px);font-size:11.5px;padding:5px 13px}
}
#surfHUD #trickButtons{position:absolute;left:50%;bottom:var(--pad-b);transform:translateX(-50%);padding:5px 0}
#trickButtons>button{border-radius:20px;height:clamp(51px,7.4vmin,70px);font-weight:680}
#surfHUD #jump{background:var(--accent);color:#052d35}
#surfHUD #jump.ready{background:#ffda8a;color:#302715}
#surfHUD #trickButtons button:disabled{opacity:.6}
#surfHUD #trickButtons button:active{transform:scale(.95)}
#surfHUD #steerHint{bottom:calc(var(--pad-b) + clamp(80px,10.7vmin,103px));font-weight:630;max-width:calc(100vw - var(--pad-l) - var(--pad-r));padding:7px 15px;transition:opacity .2s}
#steerHint.earned{color:#ffdb8d}
@media(max-width:530px){
 #surfHUD{--steer-w:clamp(60px,17vw,77px)}
 #surfHUD #trickButtons{gap:6px}
 #surfHUD #trickButtons button{padding:0 13px;gap:5px;font-size:14px}
 #surfHUD #trickButtons svg{width:15px}
 #surfHUD #reselect span,#surfHUD #worldBtn span{display:none}
 #surfHUD #reselect,#surfHUD #worldBtn{padding:0;width:44px}
}
@media(max-width:380px){
 #surfHUD #reselect,#surfHUD #worldBtn{width:40px;min-width:40px;min-height:40px;height:40px}
}
@media(max-width:375px){
 #surfHUD #trickButtons button{padding:0 10px;font-size:13px}
 #surfHUD #trickButtons #cutback svg{display:none}
}
@media(max-height:500px){
 #surfHUD #steerHint{bottom:calc(var(--pad-b) + 64px);font-size:11px;padding:4px 12px}
 #trickButtons>button{height:46px}
}
`;

export function mountHUD(state, game, render, { audio, canvas, getTime, getSpot, onStartControl, onExitControl, onChoose, onMap, onOpenModal } = {}) {
  const byId = id => document.getElementById(id);
  const preview = byId('ui');
  const clean = new URLSearchParams(location.search).has('clean');
  const hud = document.createElement('div');
  hud.id = 'surfHUD';
  hud.hidden = clean;
  hud.innerHTML = `
  <style>${style}</style>
  <div id="wavePicker" class="hudTop">
    <div class="glass waveModes" role="group" aria-label="Wave type">
      <button id="barrel">${curl}Barrel</button>
      <button id="standard">${slope}Standard</button>
    </div>
    <button id="ride" class="cta" aria-keyshortcuts="Enter">${glyph('M6 4v16l14-8Z')}Ride wave</button>
  </div>
  <div id="watchSub">
    <div id="bestPill" class="glass" hidden></div>
    <div class="hudGroup" style="margin-left:auto">
      <button class="glass" id="worldBtn" title="Open world tour globe" aria-label="Open world tour globe">${globeIcon}<span id="worldSpot">World</span></button>
      <button class="glass" id="reselect" title="Choose surfer and board" aria-label="Choose surfer and board">${glyph('M13 4c4-2 8-1 8-1s1 5-2 9C16 17 8 21 4 21l-1-2C3 15 8 7 13 4ZM8 13l4 4')}<span>Lineup</span></button>
      <button id="soundToggle" class="glass iconBtn" aria-label="Toggle sound" title="Toggle sound">${soundOn}</button>
      <button id="aboutBtn" class="glass iconBtn" aria-label="Guide and records" title="Guide and records">${infoIcon}</button>
    </div>
  </div>
  <div id="unlockToast" hidden role="status" aria-live="polite"></div>
  <div id="inWater" hidden>
    <div class="hudTop">
      <button class="glass mirror" id="exitRide" aria-keyshortcuts="Escape">${arrow}Exit</button>
      <div class="glass telemetry" aria-label="Ride telemetry">
        ${glyph('M3 18a10 10 0 1 1 18 0M12 14l5-6', '<circle cx="12" cy="14" r="1.3"/>')}
        <div><b id="rideSpeed">0.0</b> <span>km/h</span></div>
        <em></em>
        <div><b id="rideDistance">0</b> <span>m</span></div>
        <em></em>
        <div><b id="rideScore">0</b> <span>pts</span></div>
      </div>
      <div class="hudGroup">
        <button class="glass" id="rideSound" title="Toggle sound" aria-label="Toggle sound">${soundOn}</button>
        <button class="glass" id="rideCam" title="Switch camera angle" aria-label="Switch camera angle">${camIcon}</button>
        <button class="glass" id="restart" aria-keyshortcuts="R" title="Restart ride" aria-label="Restart ride">${restart}</button>
      </div>
    </div>
    <div id="tubeBadge" hidden role="status">IN THE TUBE</div>
    <div id="ridePrompt" class="glass">
      <div class="cue">
        <div id="newBestTag" hidden>NEW PERSONAL BEST</div>
        <div id="rideHint" role="status" aria-live="polite"></div>
        <div id="rideSummary" hidden>
          <div class="stat"><b id="sumScore">0</b><span>Score</span></div>
          <div class="stat"><b id="sumDist">0 m</b><span>Distance</span></div>
          <div class="stat"><b id="sumExtra">0.0 s</b><span id="sumExtraLabel">Tube</span></div>
        </div>
        <div id="rideTrack" class="track" role="meter" aria-valuemin="0" aria-valuemax="100"><div class="fill" id="rideFill"></div></div>
      </div>
      <button id="action" class="cta" aria-describedby="rideHint" aria-keyshortcuts="Space"></button>
    </div>
    <div id="carve" hidden>
      <button class="glass steer" id="left" aria-label="Steer left, down the wave face" aria-keyshortcuts="A ArrowLeft">${arrow}</button>
      <div id="trickButtons" class="hudGroup">
        <button id="jump" class="glass" aria-keyshortcuts="Space" title="Drive up and jump (Space). Press again in the air to spin.">${glyph('m3 16 9-9 9 9M12 7v13')}<span>Air</span></button>
        <button id="cutback" class="glass" aria-keyshortcuts="X" title="Roundhouse cutback (X)">${glyph('m8 5-5 5 5 5M3 10h12a5 5 0 0 1 0 10h-4')}Cutback</button>
      </div>
      <div id="steerHint" class="glass" role="status"></div>
      <button class="glass steer" id="right" aria-label="Steer right, up the wave face" aria-keyshortcuts="D ArrowRight">${arrow}</button>
    </div>
  </div>
  <div id="aboutBackdrop" hidden>
    <div id="aboutCard" class="glass" role="dialog" aria-modal="true" aria-labelledby="aboutTitle">
      <header>
        <h2 id="aboutTitle">Breakwater</h2>
        <button id="closeAbout" class="glass iconBtn" aria-label="Close guide">${closeIcon}</button>
      </header>
      <section>
        <h3>How to Ride</h3>
        <ol>
          <li><b>Paddle in:</b> Hold <b>Paddle</b> (or Space) until the meter crosses the white marker.</li>
          <li><b>Catch &amp; Pop up:</b> Release, then tap <b>Catch wave</b> and tap <b>Pop up</b> before the timer runs out.</li>
          <li><b>Carve &amp; Tube:</b> Hold <b>Left</b> (or A / ←) to drop down the face for speed, and <b>Right</b> (or D / →) to climb high into the barrel for 3× tube points.</li>
          <li>Press <b>Air</b> or Space to drive up the face and jump. Press it again during the first half of the jump for a <b>360</b>. Land to earn points.</li>
          <li>Press <b>Cutback</b> or X to carve back towards the foam and return to the open face. Handling affects how quickly the board responds. Air height and takeoff speed set the height of your jump.</li>
        </ol>
      </section>
      <section>
        <h3>Personal Best Records</h3>
        <div class="recGrid">
          <div class="recBox"><span>Barrel</span><b id="recBarrelScore">0 pts</b><span id="recBarrelMeta">0 m · 0.0 s tube</span></div>
          <div class="recBox"><span>Standard</span><b id="recStdScore">0 pts</b><span id="recStdMeta">0 m · 0 km/h top</span></div>
        </div>
      </section>
      <section>
        <h3>Offline &amp; Privacy</h3>
        <p>Breakwater runs completely offline on your device. No account is required, no personal data is collected or transmitted, and personal records are stored locally on your device.</p>
      </section>
      <section>
        <h3>Globe Imagery Credit</h3>
        <p>World globe texture uses Blue Marble Next Generation (August 2004) imagery from NASA Earth Observatory. Breakwater is independent and not endorsed by NASA.</p>
      </section>
      <footer>
        <span>Version ${APP_VERSION} (Build ${APP_BUILD})</span>
        <span>Real-time WebGL 2</span>
      </footer>
    </div>
  </div>`;
  document.body.append(hud);

  const refs = {};
  hud.querySelectorAll('[id]').forEach(el => { refs[el.id] = el; });
  const {
    barrel, standard, ride, exitRide, restart: retry, rideCam, rideSound,
    action, left, right, rideTrack, rideFill, soundToggle, aboutBtn,
    aboutBackdrop, closeAbout, bestPill, tubeBadge, rideSummary, newBestTag,
  } = refs;

  let previousPhase;
  let previousStandard;
  let progress = -1;
  let direction = 0;
  let fade = false;
  const canvasPointers = new Set();

  const coarse = matchMedia('(pointer:coarse)');
  const presses = new Set();
  const turns = new Map();
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  function syncAudioIcon() {
    if (!audio) return;
    const html = audio.muted ? soundOff : soundOn;
    const pressed = String(!audio.muted);
    const label = audio.muted ? 'Unmute sound' : 'Mute sound';
    for (const btn of [soundToggle, rideSound]) {
      btn.innerHTML = html;
      btn.setAttribute('aria-pressed', pressed);
      btn.setAttribute('aria-label', label);
    }
  }
  syncAudioIcon();

  function syncBestUI() {
    const rec = game.best;
    if (game.phase === 'watch' && rec && rec.score > 0 && !clean) {
      bestPill.hidden = false;
      bestPill.innerHTML = `Best <b>${rec.score.toLocaleString()}</b> pts · ${rec.distance} m`;
    } else {
      bestPill.hidden = true;
    }
    const all = game.allBest;
    if (all) {
      setText(refs.recBarrelScore, `${all.barrel.score.toLocaleString()} pts`);
      setText(refs.recBarrelMeta, `${all.barrel.distance} m · ${all.barrel.tubeTime.toFixed(1)} s tube`);
      setText(refs.recStdScore, `${all.standard.score.toLocaleString()} pts`);
      setText(refs.recStdMeta, `${all.standard.distance} m · ${(all.standard.topSpeed * 3.6).toFixed(0)} km/h top`);
    }
  }

  function openAbout(open) {
    aboutBackdrop.hidden = !open;
    if (open) {
      onOpenModal?.();
      syncBestUI();
    }
  }

  function hint(phase, held) {
    const touch = coarse.matches;
    switch (phase) {
      case 'paddle': return held ? 'Keep holding until the cue' : touch ? 'Hold Paddle to build speed' : 'Hold Paddle or Space to build speed';
      case 'catch': return held ? 'Release, then tap to catch!' : touch ? 'Tap Catch wave now!' : 'Click or press Space to catch!';
      case 'glide': return held ? 'Release, then tap to stand!' : touch ? 'Tap Pop up to stand' : 'Click or press Space to stand';
      case 'pop': return 'Get ready to steer';
      case 'miss': return game.reason || 'The wave got away';
      default: return '';
    }
  }

  function refreshHUD() {
    const phase = game.phase;
    const watch = phase === 'watch';
    const standing = phase === 'surf';
    const changed = phase !== previousPhase;
    document.body.classList.toggle('playing', !watch);

    if (changed) {
      previousPhase = phase;
      refs.wavePicker.hidden = !watch;
      refs.watchSub.hidden = !watch;
      refs.inWater.hidden = watch;
      preview.hidden = clean || !watch;
      refs.carve.hidden = !standing;
      refs.ridePrompt.hidden = standing;
      if (!watch) aboutBackdrop.hidden = true;

      // Clear stale action presses when entering pop/surf (prevents lost pointerup
      // when #action becomes disabled or hidden on iOS WebKit).
      if (phase === 'pop' || phase === 'surf' || watch) {
        if (presses.size) {
          presses.clear();
          game.action(false);
          action.classList.remove('isHeld');
        }
      }
      // Clear stale steering inputs whenever leaving active surf/pop phases.
      if (!standing && phase !== 'pop') {
        turns.clear();
        canvasPointers.clear();
        if (direction !== 0) {
          direction = 0;
          game.steer(0);
        }
        left.setAttribute('aria-pressed', 'false');
        right.setAttribute('aria-pressed', 'false');
      }

      if (!watch && !standing) {
        const label = { paddle: 'Paddle', catch: 'Catch wave', glide: 'Pop up', pop: 'Standing up', miss: 'Try again' }[phase];
        action.innerHTML = (icons[phase] || '') + label;
        action.disabled = phase === 'pop';
        rideTrack.hidden = phase === 'pop' || phase === 'miss';
        rideTrack.classList.toggle('paddle', phase === 'paddle');
        rideTrack.setAttribute('aria-label', phase === 'paddle' ? 'Paddling power' : 'Time remaining');
        progress = -1;
      }

      const showSummary = phase === 'miss' && game.distance >= 3;
      rideSummary.hidden = !showSummary;
      newBestTag.hidden = !(phase === 'miss' && game.isNewBest);
      if (showSummary) {
        setText(refs.sumScore, game.score.toLocaleString());
        setText(refs.sumDist, `${Math.floor(game.distance)} m`);
        if (state.standard) {
          setText(refs.sumExtra, `${(game.topSpeed * 3.6).toFixed(0)} km/h`);
          setText(refs.sumExtraLabel, 'Top speed');
        } else {
          setText(refs.sumExtra, `${game.tubeTime.toFixed(1)} s`);
          setText(refs.sumExtraLabel, 'Tube');
        }
      }

      if (standing) {
        fade = false;
        refs.steerHint.style.opacity = '1';
        const upLabel = state.standard ? 'Right up the face' : 'Right up into the tube';
        setText(refs.steerHint, coarse.matches
          ? `Hold Left down the face · ${upLabel}`
          : `Steer with ← → or A / D · Left down, ${upLabel.toLowerCase()}`);
      }
      syncBestUI();
    }

    if (watch) {
      tubeBadge.hidden = true;
      const spot = getSpot?.();
      if (spot) {
        setText(refs.worldSpot, spot.name);
        refs.worldBtn.setAttribute('aria-label', `World map, current break ${spot.name}`);
      }
      if (previousStandard !== state.standard) {
        previousStandard = state.standard;
        barrel.setAttribute('aria-pressed', String(!state.standard));
        standard.setAttribute('aria-pressed', String(!!state.standard));
        syncBestUI();
      }
      return;
    }

    setText(refs.rideSpeed, (game.speed * 3.6).toFixed(1));
    setText(refs.rideDistance, String(Math.floor(game.distance)));
    setText(refs.rideScore, game.score.toLocaleString());

    if (standing && game.inTube) {
      tubeBadge.hidden = false;
      setText(tubeBadge, `IN THE TUBE · ${game.currentTubeStreak.toFixed(1)}s · ×${game.combo}`);
    } else {
      tubeBadge.hidden = true;
    }

    if (standing) {
      const trick=game.trickLabel;
      const spin=game.canSpin;
      const pending=game.move==='approach';
      const label=spin?'360°':pending?'Launch':'Air';
      setText(refs.jump.querySelector('span'),label);
      refs.jump.classList.toggle('ready',spin);
      refs.jump.disabled=game.recovering||(Boolean(game.move)&&!spin);
      refs.cutback.disabled=game.recovering||Boolean(game.move);
      refs.steerHint.classList.toggle('earned',trick.includes('+'));
      const spinHint = coarse.matches ? 'Tap again for a 360' : 'Press Space again for a 360';
      setText(refs.steerHint,spin?spinHint:trick||(coarse.matches?'Left to drop · Right to climb':'← Drop   → Climb   ·   Space Air   ·   X Cutback'));
      const f = !trick && game.distance > 42;
      if (f !== fade) {
        refs.steerHint.style.opacity = f ? '0' : '1';
        fade = f;
      }
      if (changed) {
        left.setAttribute('aria-pressed', String(direction === -1));
        right.setAttribute('aria-pressed', String(direction === 1));
      }
      return;
    }

    setText(refs.rideHint, hint(phase, presses.size > 0));
    if (!rideTrack.hidden) {
      const p = Math.round(100 * Math.min(1, Math.max(0, phase === 'paddle' ? game.power : game.window)));
      if (p !== progress) {
        progress = p;
        rideFill.style.transform = `scaleX(${p * 0.01})`;
        rideTrack.setAttribute('aria-valuenow', String(p));
        rideFill.classList.toggle('urgent', phase !== 'paddle' && p < 33);
      }
    }
  }

  const drive = () => {
    const d = [...turns.values()].pop() || 0;
    if (d === direction) return;
    direction = d;
    left.setAttribute('aria-pressed', String(d === -1));
    right.setAttribute('aria-pressed', String(d === 1));
    game.steer(d);
  };

  const push = (token, d = 0) => {
    audio?.unlock();
    if (game.phase === 'watch') return;
    if (d) {
      if (game.phase === 'surf' || game.phase === 'pop') {
        turns.set(token, d);
        drive();
      }
    } else if (!presses.has(token) && !['pop', 'surf'].includes(game.phase)) {
      presses.add(token);
      if (presses.size === 1) game.action(true);
      action.classList.add('isHeld');
      refreshHUD();
    }
  };

  const release = token => {
    if (turns.delete(token)) drive();
    if (presses.delete(token) && !presses.size) {
      game.action(false);
      action.classList.remove('isHeld');
      refreshHUD();
    }
  };

  const releaseAll = () => {
    for (const token of [...presses]) release(token);
    turns.clear();
    canvasPointers.clear();
    drive();
  };

  function hold(button, d) {
    button.onpointerdown = e => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { button.setPointerCapture(e.pointerId); } catch {}
      push(e.pointerId, d);
    };
    const up = e => release(e.pointerId);
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = up;
    button.oncontextmenu = e => e.preventDefault();
    button.onclick = e => {
      if (!e.detail && !presses.size) {
        push('assist', d);
        release('assist');
      }
    };
  }
  hold(action, 0);
  hold(left, -1);
  hold(right, 1);

  // Allow direct touch-steering on left/right screen halves during active surfing.
  if (canvas) {
    canvas.addEventListener('pointerdown', e => {
      if (game.phase !== 'surf' && game.phase !== 'pop') return;
      if (e.button !== 0) return;
      audio?.unlock();
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      canvasPointers.add(e.pointerId);
      const d = e.clientX < window.innerWidth * 0.5 ? -1 : 1;
      push(`canvas-${e.pointerId}`, d);
    });
    canvas.addEventListener('pointermove', e => {
      if (!canvasPointers.has(e.pointerId)) return;
      if (game.phase !== 'surf' && game.phase !== 'pop') return;
      const d = e.clientX < window.innerWidth * 0.5 ? -1 : 1;
      turns.set(`canvas-${e.pointerId}`, d);
      drive();
    });
    const endCanvas = e => {
      if (!canvasPointers.delete(e.pointerId)) return;
      release(`canvas-${e.pointerId}`);
    };
    canvas.addEventListener('pointerup', endCanvas);
    canvas.addEventListener('pointercancel', endCanvas);
    canvas.addEventListener('lostpointercapture', endCanvas);
  }

  const change = fn => {
    audio?.unlock();
    releaseAll();
    fn();
    refreshHUD();
    render();
  };

  for (const mode of [barrel, standard]) {
    mode.onclick = e => {
      if (e.detail) mode.blur();
      change(() => game.setWave(mode === standard, getTime?.()));
    };
  }
  refs.worldBtn.onclick = () => change(() => onMap?.());
  refs.reselect.onclick=()=>change(()=>onChoose?.());
  function trigger(kind){
    if(game.phase!=='surf')return;
    game.trick(kind);
    refreshHUD();
    render();
  }
  refs.jump.onclick=e=>{e.currentTarget.blur();trigger('air')};
  refs.cutback.onclick=e=>{e.currentTarget.blur();trigger('cutback')};
  ride.onclick = retry.onclick = () => change(() => {
    onStartControl?.();
    game.start(getTime?.());
  });
  exitRide.onclick = () => change(() => {
    game.exit();
    onExitControl?.();
  });
  rideCam.onclick = e => {
    if (e.detail) rideCam.blur();
    audio?.unlock();
    const m = game.cycleCamera();
    const labels = ['Pocket view', 'Tube cam', 'Aerial line view'];
    rideCam.title = labels[m];
    rideCam.setAttribute('aria-label', `Camera: ${labels[m]}`);
    render();
  };
  const onSoundToggle = e => {
    if (e.detail) e.currentTarget.blur();
    audio?.toggleMute();
    syncAudioIcon();
  };
  soundToggle.onclick = onSoundToggle;
  rideSound.onclick = onSoundToggle;
  aboutBtn.onclick = e => {
    if (e.detail) aboutBtn.blur();
    audio?.unlock();
    openAbout(true);
  };
  closeAbout.onclick = () => openAbout(false);
  aboutBackdrop.onclick = e => {
    if (e.target === aboutBackdrop) openAbout(false);
  };

  const turnKeys = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };
  const stop = e => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if(state.selecting || state.mapping)return;
    const code = e.code;
    if (!aboutBackdrop.hidden) {
      if (code === 'Escape') { stop(e); openAbout(false); }
      return;
    }
    if (game.phase === 'watch') {
      if (code === 'Enter' && !e.repeat && !e.target.closest?.('input,select,button')) {
        stop(e);
        ride.click();
      }
      return;
    }
    if (game.phase==='surf' && (code==='Space'||code==='KeyX')){
      stop(e);
      if(!e.repeat)trigger(code==='Space'?'air':'cutback');
      return;
    }
    if (!['Space', 'KeyR', 'Escape', 'KeyC'].includes(code) && !turnKeys[code]) return;
    stop(e);
    if (e.repeat) return;
    if (code === 'KeyR') retry.click();
    else if (code === 'Escape') exitRide.click();
    else if (code === 'KeyC') rideCam.click();
    else push(code, turnKeys[code] || 0);
  }, true);

  addEventListener('keyup', e => {
    if (presses.has(e.code) || turns.has(e.code)) {
      stop(e);
      release(e.code);
    }
  }, true);
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  let toastTimer = 0;
  function showUnlock(spot) {
    if (!spot || clean) return;
    refs.unlockToast.textContent = `Unlocked ${spot.name} · ${spot.region}`;
    refs.unlockToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { refs.unlockToast.hidden = true; }, 4200);
  }

  refreshHUD();
  return {
    refresh: refreshHUD,
    showUnlock,
    hasOpenModal: () => !aboutBackdrop.hidden,
    closeModals: () => openAbout(false),
    releaseAll,
  };
}
