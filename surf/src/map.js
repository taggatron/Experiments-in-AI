import { createGlobe } from './globe.js';
import {
  breaks, zones, navTypes, getNavType, route,
  climateLabel, formatCoords,
} from './tour.js';

const glyph = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/>${extra}</svg>`;
const closeIcon = glyph('M6 6l12 12M18 6 6 18');
const plusIcon = glyph('M12 5v14M5 12h14');
const minusIcon = glyph('M5 12h14');
const homeIcon = glyph('M12 2v3m0 14v3M2 12h3m14 0h3', '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/>');
const listIcon = glyph('M4 6h16M4 12h16M4 18h10');
const prevIcon = glyph('M15 6l-6 6 6 6');
const nextIcon = glyph('M9 6l6 6-6 6');
const curlIcon = glyph('M2 19h20M2 16C7 16 6 5 15 5c4 0 6 2 7 5-3-2-7-2-7 2 0 2 2 4 5 4h2');
const slopeIcon = glyph('M2 19h20M2 14c3 1 5 1 8-2l4-4c3-3 5-3 8-2M14 15l2-2c2-2 4-3 6-2');
const lockIcon = glyph('M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z');
const navIcons = {
  plane: glyph('M2 16l20-8-8 10-3-4-4 3 1-5-6-0Z'),
  boat: glyph('M3 17l2 3h14l2-3H3ZM5 17l2-7h10l2 7M12 10V4l5 4h-5'),
  jet: glyph('M21 3l-6.5 18-3-7.5L4 10.5 21 3ZM11.5 13.5 21 3'),
};

const css = `
body.mapping #ui, body.mapping #surfHUD, body.mapping #lineup { display:none!important }
#mapOverlay {
  position:fixed; inset:0; width:100%; height:100%; z-index:4;
  touch-action:none; cursor:grab;
}
#mapOverlay:active { cursor:grabbing }
body.mapping.flying #mapOverlay { cursor:default }

#worldMap {
  --mint:#a2f8e4; --sky:#7ce8ff; --gold:#ffd184;
  --glass:#041c28e6; --line:#d8fff82c;
  --gap:clamp(10px,2vmin,20px);
  --safe-t:max(var(--gap),calc(var(--safe-top,0px) + 6px));
  --safe-r:max(var(--gap),var(--safe-right,0px));
  --safe-b:max(var(--gap),var(--safe-bottom,0px));
  --safe-l:max(var(--gap),var(--safe-left,0px));
  position:fixed; inset:0; z-index:6; pointer-events:none;
  color:#fff; font-variant-numeric:tabular-nums;
}
#worldMap .glass {
  background:var(--glass); border:1px solid var(--line);
  -webkit-backdrop-filter:blur(18px); backdrop-filter:blur(18px);
  box-shadow:0 8px 32px #00121d66;
}
#worldMap button { pointer-events:auto; }
#worldMap button:focus-visible { outline:2px solid var(--mint); outline-offset:2px }

#mapDock {
  position:absolute; top:var(--safe-t); bottom:var(--safe-b); left:var(--safe-l);
  width:clamp(306px,31vw,372px); border-radius:24px;
  display:flex; flex-direction:column; overflow:hidden; pointer-events:auto;
}
#mapDockHead {
  display:flex; align-items:center; justify-content:space-between; gap:8px;
  padding:14px 14px 10px 18px; border-bottom:1px solid var(--line); flex-shrink:0;
}
#mapDockHead .titleWrap { min-width:0 }
#mapDockHead h1 {
  margin:0; font-size:18px; font-weight:800; letter-spacing:-.025em; line-height:1.15;
}
#mapProgress {
  font-size:12px; color:#b7dce2; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
#mapProgress b { color:var(--mint); font-weight:700 }
#mapDockHead .headBtns { display:flex; align-items:center; gap:6px; flex-shrink:0 }
#mapClose, #mapToggleList {
  min-width:40px; height:40px; border-radius:50%; padding:0;
  background:#0a3040b8; border:1px solid var(--line);
}
#mapToggleList { display:none; width:auto; border-radius:20px; padding:0 12px; font-size:13px; gap:6px }
#mapToggleList[aria-expanded=true] { background:#a2f8e424; color:var(--mint); border-color:#a2f8e466 }

#mapDirectory {
  display:flex; flex-direction:column; flex:1; min-height:0; overflow:hidden;
}
.mapFilters {
  display:grid; gap:6px; padding:9px 12px 8px; border-bottom:1px solid var(--line); flex-shrink:0;
}
.chipRow {
  display:flex; flex-wrap:wrap; gap:4px;
}
.chipRow button {
  height:28px; min-height:28px; min-width:0; padding:0 9px; border-radius:14px;
  font-size:11.5px; font-weight:600; color:#cfe7ec; background:#092a38a8;
  border:1px solid #d4f9f722; flex-shrink:0;
}
.chipRow button:hover { background:#113d4ec4 }
.chipRow button[aria-pressed=true] {
  background:#a2f8e426; color:var(--mint); border-color:#a2f8e466;
}
#breakList {
  flex:1; min-height:0; overflow-y:auto; padding:8px 10px;
  display:flex; flex-direction:column; gap:5px; scrollbar-width:thin;
}
.spotRow {
  width:100%; height:auto; min-height:50px; padding:8px 11px; border-radius:14px;
  display:flex; align-items:center; justify-content:space-between; gap:8px;
  text-align:left; background:#07243288; border:1px solid transparent;
  transition:background .14s, border-color .14s;
}
.spotRow:hover { background:#0d3547b5 }
.spotRow[aria-current=true] {
  background:#114454e0; border-color:var(--mint);
  box-shadow:inset 0 0 0 1px #a2f8e444;
}
.spotRow.locked { opacity:.76 }
.spotRow .spotMain { min-width:0; flex:1 }
.spotRow .spotName {
  display:flex; align-items:center; gap:6px; font-size:13.5px; font-weight:680;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
.spotRow .spotSub {
  font-size:11.5px; color:#a8cdd4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;
}
.spotRow .spotMeta {
  display:flex; flex-direction:column; align-items:flex-end; gap:3px; flex-shrink:0;
}
.spotTag {
  display:inline-flex; align-items:center; gap:4px; padding:2px 7px; border-radius:99px;
  font-size:10.5px; font-weight:700; letter-spacing:.02em;
}
.spotTag.barrel { background:#ffd18422; color:var(--gold); border:1px solid #ffd18444 }
.spotTag.standard { background:#7ce8ff22; color:var(--sky); border:1px solid #7ce8ff44 }
.spotTag.here { background:#a2f8e428; color:var(--mint); border:1px solid #a2f8e455 }
.spotTag.lock { background:#ffffff14; color:#cbe0e8; border:1px solid #ffffff26 }
.spotTag svg { width:11px; height:11px }
.spotEmpty {
  padding:20px 14px; text-align:center; color:#b7d6dd; font-size:13px; display:grid; gap:10px; place-items:center;
}
.spotEmpty button {
  height:34px; padding:0 14px; border-radius:17px; background:#a2f8e424; color:var(--mint);
  border:1px solid #a2f8e455; font-size:12px;
}

#mapCard {
  padding:12px 14px 14px; border-top:1px solid var(--line);
  background:#031823c8; display:grid; grid-template-columns:minmax(0,1fr); gap:10px; flex-shrink:0; min-width:0;
}
.cardHead { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; min-width:0 }
.cardTitle { min-width:0; flex:1 }
#cardName {
  margin:0; font-size:18px; font-weight:800; letter-spacing:-.02em; line-height:1.15;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
#cardRegion {
  font-size:12px; color:#b9dde4; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
.cardStep { display:flex; gap:5px; flex-shrink:0 }
.cardStep button {
  width:34px; min-width:34px; height:34px; padding:0; border-radius:50%;
  background:#0a3040cc; border:1px solid var(--line);
}
.cardStep svg { width:17px; height:17px }

.cardBadges { display:flex; flex-wrap:wrap; gap:6px; align-items:center; min-width:0 }
.cardBadges .pill {
  display:inline-flex; align-items:center; gap:5px; padding:4px 9px; border-radius:99px;
  font-size:11.5px; font-weight:620; background:#092d3dc8; border:1px solid #d4f8f524; color:#dcf4f7;
}
.cardBadges .pill svg { width:13px; height:13px }
.cardBadges .pill.barrel { color:var(--gold); border-color:#ffd18445 }
.cardBadges .pill.standard { color:var(--sky); border-color:#7ce8ff45 }
.cardBadges .pill.dist { color:var(--mint); border-color:#a2f8e440 }

.navRow { display:grid; grid-template-columns:minmax(0,1fr); gap:5px; min-width:0 }
.navRowHead { display:flex; justify-content:space-between; align-items:center; font-size:11px; color:#a9cfd6; letter-spacing:.08em; text-transform:uppercase; font-weight:650 }
.navRowHead span:last-child { text-transform:none; letter-spacing:0; color:#d2eef2 }
.navModes {
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:5px; min-width:0;
  background:#051e2ad4; border:1px solid var(--line); border-radius:14px; padding:3px;
}
.navModes button {
  height:36px; min-height:36px; min-width:0; padding:0 8px; border-radius:11px;
  font-size:12.5px; font-weight:650; color:#d6edf0; gap:5px;
}
.navModes button svg { width:15px; height:15px; flex-shrink:0 }
.navModes button[aria-pressed=true] {
  background:#a2f8e429; color:var(--mint); box-shadow:inset 0 0 0 1px #a2f8e466;
}

#lockBox { display:grid; grid-template-columns:minmax(0,1fr); gap:5px; font-size:12px; color:#d8ecf1; min-width:0 }
#lockBox .lockBar { height:6px; border-radius:99px; background:#a7d9e32c; overflow:hidden }
#lockBox .lockFill { height:100%; background:var(--gold); border-radius:inherit; transform-origin:left }

#mapGo {
  width:100%; min-width:0; height:46px; border-radius:14px; font-size:15px; font-weight:750;
  background:var(--mint); color:#042933; gap:8px; padding:0 12px;
  box-shadow:0 4px 18px #021d2866;
}
#mapGo:hover:not(:disabled) { background:#d4fff4 }
#mapGo:disabled { background:#183a47; color:#9fc0c9; cursor:default; box-shadow:none }
#mapGo svg { width:17px; height:17px }

#mapTools {
  position:absolute; top:var(--safe-t); right:var(--safe-r);
  display:flex; flex-direction:column; gap:6px; pointer-events:none;
}
#mapTools button {
  width:42px; min-width:42px; height:42px; padding:0; border-radius:50%;
}
#mapTools svg { width:18px; height:18px }

#earthCredit {
  position:absolute; right:var(--safe-r); bottom:max(8px,var(--safe-bottom,0px));
  font-size:10.5px; color:#b5d7e4a8; text-shadow:0 1px 4px #000b14;
  pointer-events:none; text-align:right;
  white-space:nowrap; max-width:calc(100vw - var(--safe-l) - var(--safe-r));
  overflow:hidden; text-overflow:ellipsis;
}

#transitBar {
  position:absolute; left:50%; transform:translateX(-50%);
  bottom:calc(var(--safe-b) + 12px);
  width:min(440px,calc(100vw - var(--safe-l) - var(--safe-r)));
  border-radius:22px; padding:11px 12px 11px 16px;
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  pointer-events:auto;
}
#transitBar .transitInfo { min-width:0; flex:1; display:grid; gap:5px }
#transitRoute {
  font-size:14px; font-weight:750; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  display:flex; align-items:center; gap:7px;
}
#transitRoute svg { width:16px; height:16px; color:var(--mint); flex-shrink:0 }
#transitMeta { font-size:12px; color:#c2e2e8 }
#transitBar .tTrack { height:5px; border-radius:99px; background:#a6dce82e; overflow:hidden }
#transitBar .tFill { height:100%; background:var(--mint); transform-origin:left }
#mapSkip {
  height:38px; min-height:38px; padding:0 14px; border-radius:19px;
  background:#a2f8e424; color:var(--mint); border:1px solid #a2f8e466;
  font-size:13px; font-weight:680; flex-shrink:0;
}

#worldMap.flying #mapDock,
#worldMap.flying #mapTools { display:none!important }
#worldMap.flying #earthCredit {
  top:var(--safe-t); left:50%; right:auto; bottom:auto; transform:translateX(-50%);
  text-align:center; white-space:nowrap;
  max-width:calc(100vw - var(--safe-l) - var(--safe-r));
  overflow:hidden; text-overflow:ellipsis;
  background:#0315219e; padding:2px 10px; border-radius:99px;
  color:#d8eef6e8; opacity:1; line-height:1.25;
}

/* Portrait & narrow tablets: top header + open center globe + bottom card + toggleable drawer */
@media(max-width:819px) and (orientation:portrait), (max-aspect-ratio:1/1) {
  #mapDock {
    inset:0; width:auto; border-radius:0; background:none!important; border:none!important;
    box-shadow:none!important; backdrop-filter:none!important; -webkit-backdrop-filter:none!important;
    pointer-events:none; justify-content:space-between;
    padding:var(--safe-t) var(--safe-r) var(--safe-b) var(--safe-l);
  }
  #mapDockHead {
    background:var(--glass); border:1px solid var(--line); border-radius:20px;
    -webkit-backdrop-filter:blur(18px); backdrop-filter:blur(18px);
    box-shadow:0 6px 24px #00121d5c; padding:8px 10px 8px 14px;
    pointer-events:auto;
  }
  #mapDockHead h1 { font-size:16px }
  #mapToggleList { display:flex }
  #mapDirectory {
    display:none; position:absolute;
    top:calc(var(--safe-t) + 64px); left:var(--safe-l); right:var(--safe-r);
    bottom:calc(var(--safe-b) + 14px);
    background:#041c28f7; border:1px solid var(--line); border-radius:22px;
    -webkit-backdrop-filter:blur(20px); backdrop-filter:blur(20px);
    box-shadow:0 12px 38px #000c14a6; pointer-events:auto; z-index:4;
  }
  #worldMap.drawer-open #mapDirectory { display:flex }
  #worldMap.drawer-open #mapCard,
  #worldMap.drawer-open #mapTools,
  #worldMap.drawer-open #earthCredit { display:none }
  #mapCard {
    background:var(--glass); border:1px solid var(--line); border-radius:22px;
    -webkit-backdrop-filter:blur(18px); backdrop-filter:blur(18px);
    box-shadow:0 8px 30px #00121d66; pointer-events:auto;
    padding:11px 12px 12px; gap:8px;
  }
  #mapTools { top:calc(var(--safe-t) + 68px); right:var(--safe-r) }
  #earthCredit {
    left:var(--safe-l); right:auto; top:calc(var(--safe-t) + 66px); bottom:auto;
    max-width:calc(100vw - var(--safe-l) - var(--safe-r) - 52px);
    text-align:left; font-size:9.5px; opacity:.85;
  }
}

/* Short mobile landscape (e.g. 844x390, 568x320): compact left panel + right globe */
@media(max-height:520px) and (orientation:landscape) {
  #mapDock {
    width:clamp(238px,43vw,314px); border-radius:18px;
  }
  #mapDockHead { padding:7px 9px 6px 12px }
  #mapDockHead h1 { font-size:14.5px }
  #mapProgress { font-size:10.5px }
  #mapClose, #mapToggleList { height:32px; min-width:32px }
  #mapToggleList { display:flex; padding:0 9px; font-size:11.5px; gap:4px }
  #mapDirectory { display:none }
  #worldMap.drawer-open #mapDirectory { display:flex }
  #worldMap.drawer-open #mapCard { display:none }
  #mapCard { padding:8px 10px 9px; gap:6px; flex:1; align-content:space-between }
  #cardName { font-size:15.5px }
  #cardRegion { font-size:10.5px }
  .cardStep { gap:4px }
  .cardStep button { width:30px; min-width:30px; height:30px }
  .cardStep svg { width:15px; height:15px }
  .cardBadges { gap:4px }
  .cardBadges .pill { padding:3px 7px; font-size:10.5px }
  .navRowHead { display:none }
  .navModes { gap:3px; padding:2px }
  .navModes button { height:31px; min-height:31px; font-size:11px; padding:0 3px; gap:3px }
  .navModes button svg { width:13px; height:13px }
  #mapGo { height:38px; font-size:13.5px }
  #mapTools button { width:36px; min-width:36px; height:36px }
  #earthCredit { font-size:9.5px }
}

@media(max-width:380px) {
  #worldMap { --gap:8px }
  #mapDockHead h1 { font-size:15px }
  #mapProgress { font-size:11px }
  #mapToggleList { padding:0 9px; font-size:12px }
  #cardName { font-size:16px }
  .cardBadges .pill { padding:3px 7px; font-size:10.5px }
  .navModes button { height:34px; min-height:34px; font-size:11.5px; padding:0 4px; gap:4px }
  #mapGo { height:42px; font-size:14px }
  #mapTools button { width:38px; min-width:38px; height:38px }
}
`;

export function createWorldMap(renderer, clouds, tour, { onOpen, onClose, onDepart, onArrive } = {}) {
  const overlay = document.createElement('canvas');
  overlay.id = 'mapOverlay';
  overlay.hidden = true;
  overlay.setAttribute('aria-label', 'Interactive 3D Earth globe with surf breaks. Drag to spin, pinch or scroll to zoom, tap a break to select.');

  const root = document.createElement('section');
  root.id = 'worldMap';
  root.hidden = true;
  root.setAttribute('aria-label', 'World surf tour map');
  root.innerHTML = `<style>${css}</style>
    <div id="mapDock" class="glass">
      <header id="mapDockHead">
        <div class="titleWrap">
          <h1>World Tour</h1>
          <div id="mapProgress"></div>
        </div>
        <div class="headBtns">
          <button type="button" id="mapToggleList" aria-expanded="false" aria-controls="mapDirectory">${listIcon}<span>Spots</span></button>
          <button type="button" id="mapClose" aria-label="Close world map" title="Close world map (Esc)">${closeIcon}</button>
        </div>
      </header>
      <div id="mapDirectory">
        <div class="mapFilters">
          <div class="chipRow" id="waveFilter" role="group" aria-label="Filter by wave type">
            <button type="button" data-wave="all" aria-pressed="true">All</button>
            <button type="button" data-wave="barrel" aria-pressed="false">Barrel</button>
            <button type="button" data-wave="standard" aria-pressed="false">Standard</button>
            <button type="button" data-wave="unlocked" aria-pressed="false">Unlocked</button>
          </div>
          <div class="chipRow" id="zoneFilter" role="group" aria-label="Filter by region">
            ${zones.map(z => `<button type="button" data-zone="${z.id}" title="${z.fullLabel || z.label}" aria-pressed="${z.id === 'all'}">${z.label}</button>`).join('')}
          </div>
        </div>
        <div id="breakList" role="list" aria-label="Surf breaks"></div>
      </div>
      <div id="mapCard">
        <div class="cardHead">
          <div class="cardTitle">
            <h2 id="cardName"></h2>
            <div id="cardRegion"></div>
          </div>
          <div class="cardStep">
            <button type="button" id="mapPrev" aria-label="Previous surf break" title="Previous break (←)">${prevIcon}</button>
            <button type="button" id="mapNext" aria-label="Next surf break" title="Next break (→)">${nextIcon}</button>
          </div>
        </div>
        <div class="cardBadges" id="cardBadges"></div>
        <div class="navRow">
          <div class="navRowHead"><span>Travel mode</span><span id="navHint"></span></div>
          <div class="navModes" id="navModes" role="group" aria-label="Navigation travel type">
            ${navTypes.map(n => `<button type="button" data-nav="${n.id}" aria-pressed="${n.id === tour.nav}">${navIcons[n.id]}<span>${n.short}</span></button>`).join('')}
          </div>
        </div>
        <div id="lockBox" hidden>
          <div id="lockText"></div>
          <div class="lockBar"><div class="lockFill" id="lockFill"></div></div>
        </div>
        <button type="button" id="mapGo"></button>
      </div>
    </div>
    <div id="mapTools" role="group" aria-label="Globe controls">
      <button type="button" id="mapZoomIn" class="glass" aria-label="Zoom in" title="Zoom in (+)">${plusIcon}</button>
      <button type="button" id="mapZoomOut" class="glass" aria-label="Zoom out" title="Zoom out (−)">${minusIcon}</button>
      <button type="button" id="mapHome" class="glass" aria-label="Center on current break" title="Center on current break">${homeIcon}</button>
    </div>
    <div id="transitBar" class="glass" hidden>
      <div class="transitInfo">
        <div id="transitRoute"></div>
        <div id="transitMeta"></div>
        <div class="tTrack"><div class="tFill" id="transitFill"></div></div>
      </div>
      <button type="button" id="mapSkip">Skip</button>
    </div>
    <div id="earthCredit">Imagery: NASA Earth Observatory · Blue Marble</div>`;
  document.body.append(overlay, root);

  const $ = id => root.querySelector('#' + id);
  const refs = {
    dock: $('mapDock'),
    dockHead: $('mapDockHead'),
    progress: $('mapProgress'),
    toggleList: $('mapToggleList'),
    close: $('mapClose'),
    waveFilter: $('waveFilter'),
    zoneFilter: $('zoneFilter'),
    list: $('breakList'),
    card: $('mapCard'),
    cardName: $('cardName'),
    cardRegion: $('cardRegion'),
    cardBadges: $('cardBadges'),
    navHint: $('navHint'),
    navModes: $('navModes'),
    lockBox: $('lockBox'),
    lockText: $('lockText'),
    lockFill: $('lockFill'),
    go: $('mapGo'),
    prev: $('mapPrev'),
    next: $('mapNext'),
    zoomIn: $('mapZoomIn'),
    zoomOut: $('mapZoomOut'),
    homeBtn: $('mapHome'),
    transitBar: $('transitBar'),
    transitRoute: $('transitRoute'),
    transitMeta: $('transitMeta'),
    transitFill: $('transitFill'),
    skip: $('mapSkip'),
  };

  let active = false;
  let globe = null;
  let dest = tour.home;
  let leg = route(breaks[tour.home], breaks[tour.home]);
  let waveMode = 'all';
  let zoneMode = 'all';
  let drawerOpen = false;
  let flight = null; // null when browsing, 0..1 when animating move
  let flightDuration = 3.2;
  let flightFrom = tour.home;
  let flightTo = tour.home;

  function ensureGlobe() {
    if (!globe) {
      globe = createGlobe(renderer, overlay, clouds, id => selectBreak(id, true), () => {
        if (active) draw(0);
      });
    }
    return globe;
  }

  function filteredBreaks() {
    return breaks.filter(b => {
      if (waveMode === 'barrel' && b.standard) return false;
      if (waveMode === 'standard' && !b.standard) return false;
      if (waveMode === 'unlocked' && !tour.accessible(b.id)) return false;
      if (zoneMode !== 'all' && b.zone !== zoneMode) return false;
      return true;
    });
  }

  function filterSet() {
    if (waveMode === 'all' && zoneMode === 'all') return null;
    return new Set(filteredBreaks().map(b => b.id));
  }

  function setDrawer(open) {
    drawerOpen = !!open;
    root.classList.toggle('drawer-open', drawerOpen);
    refs.toggleList.setAttribute('aria-expanded', String(drawerOpen));
  }

  function renderList() {
    const items = filteredBreaks();
    if (!items.length) {
      refs.list.innerHTML = `<div class="spotEmpty"><span>No matching breaks in this filter yet.</span><button type="button" id="resetFilters">Show all breaks</button></div>`;
      const btn = refs.list.querySelector('#resetFilters');
      if (btn) btn.onclick = () => { waveMode = 'all'; zoneMode = 'all'; syncFilters(); renderList(); if (active) draw(0); };
      return;
    }
    refs.list.innerHTML = items.map(b => {
      const unlocked = tour.accessible(b.id);
      const isHome = b.id === tour.home;
      const isSelected = b.id === dest;
      const typeClass = b.standard ? 'standard' : 'barrel';
      const typeLabel = b.standard ? 'Standard' : 'Barrel';
      const status = isHome
        ? `<span class="spotTag here">Here</span>`
        : unlocked
          ? `<span class="spotTag ${typeClass}">${typeLabel}</span>`
          : `<span class="spotTag lock">${lockIcon}${b.requires.toLocaleString()} pts</span>`;
      return `<button type="button" class="spotRow${unlocked ? '' : ' locked'}" role="listitem" data-spot="${b.id}" aria-current="${isSelected}">
        <div class="spotMain">
          <div class="spotName">${b.name}</div>
          <div class="spotSub">${b.region} · ${b.height.toFixed(1)} m</div>
        </div>
        <div class="spotMeta">${status}</div>
      </button>`;
    }).join('');
    refs.list.querySelectorAll('[data-spot]').forEach(btn => {
      btn.onclick = () => {
        const id = Number(btn.dataset.spot);
        setDrawer(false);
        selectBreak(id, true);
      };
    });
  }

  function syncFilters() {
    refs.waveFilter.querySelectorAll('[data-wave]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.wave === waveMode));
    });
    refs.zoneFilter.querySelectorAll('[data-zone]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.zone === zoneMode));
    });
  }

  function syncCard() {
    const b = breaks[dest] || breaks[0];
    const home = breaks[tour.home] || breaks[0];
    const unlocked = tour.accessible(dest);
    const nav = getNavType(tour.nav);
    const isHome = dest === tour.home;
    leg = route(home, b, nav.id);

    refs.progress.innerHTML = `<b>${tour.count}</b>/${breaks.length} · ${tour.points.toLocaleString()} pts`;
    refs.cardName.textContent = b.name;
    refs.cardRegion.textContent = `${b.region} · ${formatCoords(b.lat, b.lon)}`;

    const waveClass = b.standard ? 'standard' : 'barrel';
    const waveIcon = b.standard ? slopeIcon : curlIcon;
    const waveText = b.standard ? 'Standard' : 'Barrel';
    const distText = isHome ? 'Current spot' : `${leg.km.toLocaleString()} km${leg.sea ? ' sea' : ''}`;
    refs.cardBadges.innerHTML = `
      <span class="pill ${waveClass}">${waveIcon}${waveText}</span>
      <span class="pill">${b.height.toFixed(1)} m</span>
      <span class="pill">${climateLabel(b)}</span>
      <span class="pill dist">${distText}</span>`;

    refs.navHint.textContent = nav.name;
    refs.navModes.querySelectorAll('[data-nav]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.nav === nav.id));
    });

    if (unlocked) {
      refs.lockBox.hidden = true;
      refs.go.disabled = false;
      refs.go.innerHTML = isHome
        ? `Surf ${b.name}`
        : `${navIcons[nav.id]}${nav.verb} to ${b.name}`;
    } else {
      const rem = tour.remaining(dest);
      const frac = b.requires > 0 ? Math.min(1, tour.points / b.requires) : 1;
      refs.lockBox.hidden = false;
      refs.lockText.textContent = `Need ${rem.toLocaleString()} more tour pts (${tour.points.toLocaleString()} / ${b.requires.toLocaleString()})`;
      refs.lockFill.style.transform = `scaleX(${frac})`;
      refs.go.disabled = true;
      refs.go.innerHTML = `${lockIcon}Locked · ${b.requires.toLocaleString()} pts`;
    }

    refs.list.querySelectorAll('[data-spot]').forEach(el => {
      el.setAttribute('aria-current', String(Number(el.dataset.spot) === dest));
    });
  }

  function selectBreak(id, animate = true) {
    if (flight != null) return;
    if (!breaks[id]) return;
    dest = id;
    ensureGlobe().aim(id, !animate);
    syncCard();
    const activeRow = refs.list.querySelector(`[data-spot="${id}"]`);
    activeRow?.scrollIntoView?.({ block: 'nearest' });
    if (active) draw(0);
  }

  function stepBreak(delta) {
    if (flight != null) return;
    const list = filteredBreaks();
    const pool = list.length ? list : breaks;
    const idx = pool.findIndex(b => b.id === dest);
    const nextIdx = idx < 0 ? 0 : (idx + delta + pool.length) % pool.length;
    selectBreak(pool[nextIdx].id, true);
  }

  function syncTransitUI() {
    if (flight == null) {
      refs.transitBar.hidden = true;
      root.classList.remove('flying');
      document.body.classList.remove('flying');
      return;
    }
    const nav = getNavType(tour.nav);
    const fromB = breaks[flightFrom];
    const toB = breaks[flightTo];
    const remKm = Math.max(0, Math.round(leg.km * (1 - flight)));
    root.classList.add('flying');
    document.body.classList.add('flying');
    refs.transitBar.hidden = false;
    refs.transitRoute.innerHTML = `${navIcons[nav.id]}<span>${fromB.name} → ${toB.name}</span>`;
    refs.transitMeta.textContent = `${nav.name} · ${remKm.toLocaleString()} km${leg.sea ? ' by sea' : ''} remaining`;
    refs.transitFill.style.transform = `scaleX(${Math.min(1, Math.max(0, flight))})`;
  }

  function finishTravel() {
    if (flight == null) return;
    const target = flightTo;
    flight = null;
    syncTransitUI();
    tour.arrive(target);
    dest = tour.home;
    const spot = breaks[tour.home];
    close(false);
    onArrive?.(spot);
  }

  function startTravel() {
    if (flight != null) return;
    if (!tour.accessible(dest)) return;
    if (dest === tour.home) {
      close(true);
      return;
    }
    setDrawer(false);
    const nav = getNavType(tour.nav);
    flightFrom = tour.home;
    flightTo = dest;
    leg = route(breaks[flightFrom], breaks[flightTo], nav.id);
    flightDuration = Math.min(nav.maxSec, Math.max(nav.minSec, nav.minSec + leg.arc * nav.arcSec));
    flight = 0;
    syncTransitUI();
    onDepart?.(breaks[flightFrom], breaks[flightTo], nav);
    draw(0);
  }

  function globeView() {
    const w = window.innerWidth, h = window.innerHeight;
    if (flight != null) return { x: 0, y: 0, width: w, height: h };
    const isPortrait = h >= w;
    if (isPortrait) {
      const topRect = refs.dockHead.getBoundingClientRect();
      const cardRect = refs.card.getBoundingClientRect();
      const top = topRect.height ? topRect.bottom + 20 : 84;
      const bottom = cardRect.height ? cardRect.top - 6 : h - 220;
      const vh = Math.max(120, bottom - top);
      return { x: 0, y: top, width: w, height: vh };
    }
    const dockRect = refs.dock.getBoundingClientRect();
    const toolsRect = refs.zoomIn.getBoundingClientRect();
    const left = dockRect.width ? dockRect.right + 8 : 340;
    const rightLimit = toolsRect.width ? toolsRect.left - 8 : w - 12;
    return { x: left, y: 8, width: Math.max(120, rightLimit - left), height: Math.max(140, h - 22) };
  }

  function step(dt) {
    if (!active) return;
    const h = Math.max(0, Math.min(0.1, Number(dt) || 0));
    if (flight != null) {
      flight = Math.min(1, flight + h / Math.max(0.25, flightDuration));
      syncTransitUI();
      if (flight >= 1) {
        draw(h);
        finishTravel();
        return;
      }
    }
    draw(h);
  }

  function draw(dt = 0) {
    if (!active) return;
    const g = ensureGlobe();
    const view = globeView();
    const homeId = flight != null ? flightFrom : tour.home;
    const destId = flight != null ? flightTo : dest;
    g.draw(dt, view, homeId, destId, tour.count, leg, flight, tour.nav, filterSet());
  }

  function open(initialId = null) {
    if (active) return;
    active = true;
    flight = null;
    setDrawer(false);
    dest = initialId != null && breaks[initialId] ? initialId : tour.home;
    document.body.classList.add('mapping');
    overlay.hidden = false;
    root.hidden = false;
    syncFilters();
    renderList();
    syncCard();
    syncTransitUI();
    ensureGlobe().aim(dest, true);
    onOpen?.();
    draw(0);
  }

  function close(notify = true) {
    if (!active) return;
    active = false;
    flight = null;
    setDrawer(false);
    syncTransitUI();
    globe?.clearPointers();
    document.body.classList.remove('mapping', 'flying');
    overlay.hidden = true;
    root.hidden = true;
    if (notify) onClose?.();
  }

  function handleBack() {
    if (!active) return false;
    if (flight != null) {
      finishTravel();
      return true;
    }
    if (drawerOpen) {
      setDrawer(false);
      draw(0);
      return true;
    }
    close(true);
    return true;
  }

  refs.close.onclick = () => close(true);
  refs.toggleList.onclick = () => { setDrawer(!drawerOpen); if (active) draw(0); };
  refs.prev.onclick = () => stepBreak(-1);
  refs.next.onclick = () => stepBreak(1);
  refs.go.onclick = () => startTravel();
  refs.skip.onclick = () => finishTravel();
  refs.zoomIn.onclick = () => ensureGlobe().magnify(1.3);
  refs.zoomOut.onclick = () => ensureGlobe().magnify(1 / 1.3);
  refs.homeBtn.onclick = () => selectBreak(tour.home, true);

  refs.waveFilter.querySelectorAll('[data-wave]').forEach(btn => {
    btn.onclick = () => {
      waveMode = btn.dataset.wave;
      syncFilters();
      renderList();
      if (active) draw(0);
    };
  });
  refs.zoneFilter.querySelectorAll('[data-zone]').forEach(btn => {
    btn.onclick = () => {
      zoneMode = btn.dataset.zone;
      syncFilters();
      renderList();
      if (active) draw(0);
    };
  });
  refs.navModes.querySelectorAll('[data-nav]').forEach(btn => {
    btn.onclick = () => {
      tour.setNav(btn.dataset.nav);
      syncCard();
      if (active) draw(0);
    };
  });

  window.addEventListener('keydown', e => {
    if (!active || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (e.code === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      handleBack();
    } else if (flight != null) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault(); e.stopImmediatePropagation();
        finishTravel();
      }
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
      e.preventDefault(); e.stopImmediatePropagation();
      stepBreak(-1);
    } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
      e.preventDefault(); e.stopImmediatePropagation();
      stepBreak(1);
    } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      e.preventDefault(); ensureGlobe().magnify(1.25);
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      e.preventDefault(); ensureGlobe().magnify(1 / 1.25);
    } else if (e.code === 'Enter' && !e.repeat && !e.target.closest?.('button')) {
      e.preventDefault(); e.stopImmediatePropagation();
      startTravel();
    }
  }, true);

  function snapshot() {
    return {
      active,
      home: tour.home,
      homeName: breaks[tour.home].name,
      dest,
      destName: breaks[dest].name,
      nav: tour.nav,
      waveFilter: waveMode,
      zoneFilter: zoneMode,
      drawerOpen,
      flying: flight != null,
      flight: flight != null ? Number(flight.toFixed(4)) : null,
      distanceKm: leg.km,
      seaRoute: Boolean(leg.sea),
      earthReady: Boolean(globe?.earthReady),
      earthSize: globe?.earthSize || null,
      camera: globe ? globe.getCamera() : null,
    };
  }

  return {
    get active() { return active; },
    get flying() { return flight != null; },
    open,
    close,
    step,
    draw,
    select: selectBreak,
    travel: startTravel,
    skip: finishTravel,
    clearPointers: () => globe?.clearPointers(),
    handleBack,
    snapshot,
  };
}
