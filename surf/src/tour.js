// Approximate coastal coordinates. Heights and colour profiles are gameplay
// presets, not live conditions. Keep IDs stable as they key the local save.
const catalogue = [
  // Break, region, latitude, longitude, face height, barrel, water, warmth
  ['Pipeline', 'Oʻahu, Hawaiʻi', 21.665,-158.053,3.9,1,0,0],
  ['Malibu', 'California, USA', 34.034,-118.68,3.1,0,-.35,.9],
  ['Snapper Rocks', 'Queensland, Australia', -28.162,153.55,3.5,0,.58,.28],
  ['Uluwatu', 'Bali, Indonesia', -8.815,115.086,4.1,1,.92,.55],
  ['Raglan', 'North Island, New Zealand', -37.82,174.81,3.6,0,-.43,-.28],
  ['Supertubos', 'Peniche, Portugal', 39.34,-9.37,4.2,1,-.54,.22],
  ['Jeffreys Bay', 'Eastern Cape, South Africa', -34.036,24.932,3.7,0,-.32,.62],
  ['Tamarindo', 'Guanacaste, Costa Rica', 10.3,-85.84,3.1,0,.64,.85],
  ['Hossegor', 'Landes, France', 43.66,-1.44,4.2,1,-.47,-.4],
  ['Bells Beach', 'Victoria, Australia', -38.37,144.28,4.1,0,-.6,-.23],
  ['Cloud 9', 'Siargao, Philippines', 9.81,126.17,3.9,1,1,.25],
  ['Fistral Beach', 'Cornwall, England', 50.418,-5.099,3.3,0,-.93,-.66],
  ['Waikīkī', 'Oʻahu, Hawaiʻi', 21.27,-157.83,3,0,.78,.58],
  ['Lower Trestles', 'California, USA', 33.38,-117.59,3.4,0,-.17,.4],
  ['Puerto Escondido', 'Oaxaca, Mexico', 15.85,-97.06,4.6,1,.39,.42],
  ['Punta Roca', 'La Libertad, El Salvador', 13.481,-89.33,3.6,0,.16,.72],
  ['Máncora', 'Piura, Peru', -4.1,-81.06,3.4,0,.22,.81],
  ['Punta de Lobos', 'Pichilemu, Chile', -34.43,-72.044,4.3,0,-.88,-.36],
  ['Saquarema', 'Rio de Janeiro, Brazil', -22.935,-42.5,3.9,1,.48,.35],
  ['Rincón', 'Puerto Rico', 18.36,-67.27,3.6,0,.78,.12],
  ['Soup Bowl', 'Bathsheba, Barbados', 13.215,-59.52,3.9,1,.94,.39],
  ['Mundaka', 'Basque Country, Spain', 43.407,-2.696,4.1,1,-.48,.07],
  ['Ericeira', 'Lisbon coast, Portugal', 38.985,-9.42,3.7,0,-.34,.71],
  ['Bundoran', 'Donegal, Ireland', 54.48,-8.28,3.8,1,-.98,-.87],
  ['Thurso East', 'Caithness, Scotland', 58.598,-3.5,4.1,1,-1,-.7],
  ['Anchor Point', 'Taghazout, Morocco', 30.546,-9.729,3.9,0,-.25,.97],
  ['El Quemao', 'Lanzarote, Canary Islands', 29.12,-13.67,4.3,1,-.09,.68],
  ['Skeleton Bay', 'Erongo, Namibia', -22.91,14.42,4.4,1,-.65,.6],
  ['Dungeons', 'Cape Town, South Africa', -34.06,18.33,4.7,0,-.88,-.52],
  ['St Leu', 'Réunion, Indian Ocean', -21.17,55.28,4.1,1,.75,.5],
  ['Chickens', 'North Malé Atoll, Maldives', 4.38,73.66,3.5,0,1,.23],
  ['Arugam Bay', 'Eastern Province, Sri Lanka', 6.84,81.84,3.3,0,.55,.84],
  ['Macaronis', 'Mentawai, Indonesia', -2.79,99.99,3.8,1,1,.11],
  ['G-Land', 'Java, Indonesia', -8.73,114.35,4.2,1,.63,.49],
  ['Shidashita', 'Chiba, Japan', 35.32,140.39,3.4,0,-.21,-.1],
  ['Margaret River', 'Western Australia', -33.98,114.98,4.4,0,.16,.2],
  ['Noosa Heads', 'Queensland, Australia', -26.38,153.1,3.2,0,.59,.56],
  ['Shipstern Bluff', 'Tasmania, Australia', -43.15,147.74,4.6,1,-.91,-.74],
  ['Cloudbreak', 'Mamanuca Islands, Fiji', -17.892,177.18,4.5,1,1,.35],
  ['Teahupoʻo', 'Tahiti, French Polynesia', -17.867,-149.26,4.7,1,.94,.36],
  ['Mavericks', 'California, USA', 37.49,-122.5,4.8,0,-.96,-.84],
  ['Nazaré', 'Praia do Norte, Portugal', 39.61,-9.085,4.8,0,-.76,.28],
];
export const tourStep = 600;
export const zones = [
  { id: 'all', label: 'All', fullLabel: 'All regions' },
  { id: 'pacific', label: 'Pacific', fullLabel: 'Pacific Islands' },
  { id: 'americas', label: 'Americas', fullLabel: 'Americas' },
  { id: 'europe', label: 'Europe', fullLabel: 'Europe' },
  { id: 'africa-indian', label: 'Africa & IO', fullLabel: 'Africa & Indian Ocean' },
  { id: 'asia-pacific', label: 'Asia-Pac', fullLabel: 'Asia-Pacific' },
];
export const navTypes = [
  { id: 'plane', name: 'Floatplane', short: 'Plane', verb: 'Fly', arcLift: .073, minSec: 2.5, maxSec: 4.5, arcSec: 1.05 },
  { id: 'boat', name: 'Surf Boat', short: 'Boat', verb: 'Sail', arcLift: 0, minSec: 2.9, maxSec: 5.6, arcSec: 1.05 },
  { id: 'jet', name: 'Surf Jet', short: 'Jet', verb: 'Jet', arcLift: .12, minSec: 1.65, maxSec: 2.9, arcSec: .65 },
];
export const getNavType = id => navTypes.find(n => n.id === id) || navTypes[0];

function classifyZone(region) {
  if (/Hawai|Fiji|Tahiti/i.test(region)) return 'pacific';
  if (/Australia|Indonesia|New Zealand|Philippines|Japan/i.test(region)) return 'asia-pacific';
  if (/USA|Costa Rica|Mexico|El Salvador|Peru|Chile|Brazil|Puerto Rico|Barbados/i.test(region)) return 'americas';
  if (/Portugal|France|England|Spain|Ireland|Scotland|Canary/i.test(region)) return 'europe';
  return 'africa-indian';
}

export function climateLabel({ lagoon, warmth, zone }) {
  if (lagoon >= .65 && warmth >= .35) return 'Tropical reef';
  if (lagoon >= .65) return 'Clear lagoon';
  if (warmth >= .65) return 'Golden sun';
  if (warmth <= -.55) {
    if (zone === 'europe') return 'Cold Atlantic';
    if (zone === 'asia-pacific') return 'Southern Ocean';
    if (zone === 'americas' || zone === 'pacific') return 'Cold Pacific';
    return 'Cold ocean swell';
  }
  if (lagoon <= -.55) return 'Deep ocean swell';
  if (warmth >= .25) return 'Warm coast';
  return 'Tradewind swell';
}

export function formatCoords(lat, lon) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(1)}° ${ns}, ${Math.abs(lon).toFixed(1)}° ${ew}`;
}

export const breaks = catalogue.map(([name,region,lat,lon,height,barrel,lagoon,warmth],id)=>({
  id, name, region, zone: classifyZone(region),
  lat, lon, height, standard: !barrel, lagoon, warmth,
  requires: Math.max(0, id - 1) * tourStep,
}));
const key = 'breakwater.tour.v1';

export function createTour() {
  let points = 0, home = 0, counted = 0, lastSave = 0, nav = navTypes[0].id;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Number.isSafeInteger(data?.points)) points = Math.max(0, data.points);
    if (Number.isInteger(data?.home) && breaks[data.home]?.requires <= points) home = data.home;
    if (typeof data?.nav === 'string' && navTypes.some(n => n.id === data.nav)) nav = data.nav;
  } catch {} // Storage can be restricted in embedded WebViews.
  const accessible = id => Boolean(breaks[id]) && breaks[id].requires <= points;
  const count = () => Math.min(breaks.length, 2 + Math.floor(points / tourStep));
  function save() {
    try { localStorage.setItem(key, JSON.stringify({ home, points, nav })); } catch {}
    lastSave = points;
  }
  return {
    accessible, save,
    get home() { return home; },
    get points() { return points; },
    get count() { return count(); },
    get nav() { return nav; },
    get nextLocked() { return breaks[count()] || null; },
    remaining(id) {
      const b = breaks[id];
      return b ? Math.max(0, b.requires - points) : 0;
    },
    setNav(id) {
      if (!navTypes.some(n => n.id === id)) return false;
      nav = id;
      save();
      return true;
    },
    arrive(id) {
      if (!accessible(id)) return false;
      home = id;
      save();
      return true;
    },
    resetRide() { counted = 0; },
    earn(score) {
      const before = count();
      if (!Number.isFinite(score)) return null;
      const rounded = Math.round(score);
      if (rounded <= counted) return null;
      points += rounded - counted;
      counted = rounded;
      const unlocked = count() > before;
      if (unlocked || points - lastSave >= 100) save();
      return unlocked ? breaks[count() - 1] : null;
    },
  };
}

export const rad = Math.PI / 180;
export function onSphere({ lat, lon }) {
  const c = Math.cos(lat * rad);
  return [c * Math.sin(lon * rad), Math.sin(lat * rad), c * Math.cos(lon * rad)];
}

function greatCircle(a, b) {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const arc = Math.acos(dot);
  const s = Math.sin(arc);
  // Orthogonal fallback for exact antipodes so slerp stays finite & unit-length.
  let perp = null;
  if (arc > Math.PI - 1e-6) {
    const ref = Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    const px = a[1] * ref[2] - a[2] * ref[1];
    const py = a[2] * ref[0] - a[0] * ref[2];
    const pz = a[0] * ref[1] - a[1] * ref[0];
    const len = Math.hypot(px, py, pz) || 1;
    perp = [px / len, py / len, pz / len];
  }
  function point(t) {
    if (arc < 1e-7) return a;
    if (perp) {
      const ang = t * Math.PI;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return [a[0] * ca + perp[0] * sa, a[1] * ca + perp[1] * sa, a[2] * ca + perp[2] * sa];
    }
    const u = Math.sin((1 - t) * arc) / s, v = Math.sin(t * arc) / s;
    return [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v];
  }
  return { point, arc, km: Math.round(6371 * arc), sea: false };
}

// Maritime ocean waypoint graph verified against assets/earth.jpg so Surf Boat
// voyages navigate real sea lanes, capes, and canals (Panama / Suez) rather
// than sailing across continents.
const seaNodes = {
  npac_w: [32.0, 152.0], phil: [13.0, 136.0], npac_c: [25.0, -162.0],
  hi_e: [22.0, -155.0], hi_s: [18.0, -158.0], npac_e: [34.0, -125.0],
  socal: [32.5, -119.5], baja: [21.5, -111.5], epac_mx: [14.5, -98.5],
  epac_ca: [8.5, -87.5], pan_sw: [6.5, -81.0], pan_se: [7.1, -79.4],
  pan_p: [8.4, -79.5], pan_c: [9.7, -79.8],
  spac_pe: [-5.0, -83.0], spac_cl: [-35.0, -75.0], chile_s: [-54.0, -76.5],
  horn: [-57.5, -68.0], falk: [-55.0, -61.5], spac_c: [-20.0, -148.0],
  spac_w: [-21.0, 174.0], solomon: [-4.0, 158.0], png_n: [3.5, 144.0],
  nz_n: [-33.5, 172.5], tasman: [-34.5, 160.0], aus_e: [-27.0, 155.5],
  coral: [-17.0, 156.0], aus_se: [-38.2, 151.0], bass_e: [-39.2, 145.2],
  otway: [-39.4, 143.3], bass_w: [-39.5, 141.0], tas_s: [-44.6, 147.2],
  bight: [-37.5, 128.0], aus_sw: [-35.2, 113.8], aus_nw: [-20.0, 111.5],
  halma: [3.5, 131.5], banda_n: [1.2, 129.8], banda_e: [-4.6, 131.8],
  banda_s: [-7.0, 128.5], timor_e: [-9.2, 127.5], timor_w: [-11.2, 122.0],
  java_s: [-10.4, 114.2], sunda: [-7.8, 103.5], sumatra_w: [-2.5, 97.5],
  ind_e: [-14.0, 94.0], lanka_e: [6.2, 82.6], lanka_s: [4.8, 80.5],
  mald: [4.2, 71.5], arab: [12.5, 58.0], socotra: [13.2, 52.5],
  aden: [12.1, 45.0], mandeb: [12.7, 43.3], red_m: [20.5, 38.5],
  red_n: [27.7, 33.9], suez_m: [28.75, 33.0], suez_s: [29.85, 32.55],
  suez_n: [31.5, 32.35], ind_sw: [-21.0, 54.0], mad_s: [-27.5, 45.0],
  agulhas: [-35.6, 23.0], cape: [-35.2, 17.5],
  med_e: [34.3, 24.0], med_c: [36.8, 13.5], med_sw: [37.8, 8.0],
  med_w: [36.8, 0.5], gib: [35.95, -5.8], st_vincent: [36.7, -9.5],
  carib_w: [14.5, -75.0], carib_e: [16.5, -62.5], mona_s: [17.2, -67.8],
  mona_n: [20.0, -67.5], natl_w: [24.0, -58.0], natl_c: [33.0, -35.0],
  canary: [29.5, -16.0], morocco: [31.5, -11.5], portugal: [39.2, -11.0],
  finisterre: [43.5, -10.5], biscay: [44.8, -4.5], ushant: [48.6, -6.2],
  celtic: [50.8, -6.4], ire_s: [50.8, -10.6], ire_w: [53.6, -11.2],
  ire_nw: [55.5, -10.0], scot_nw: [59.2, -6.0], dakar: [14.5, -19.5],
  guinea: [1.5, -9.0], namib: [-23.0, 12.0], satl_c: [-20.0, -15.0],
  brazil_ne: [-5.5, -31.0], brazil_se: [-24.5, -42.0], patag: [-47.0, -61.0],
};

const seaEdges = [
  ['npac_w', 'phil'], ['npac_w', 'npac_c'],
  ['phil', 'halma'], ['phil', 'png_n'], ['phil', 'npac_c'],
  ['png_n', 'halma'], ['png_n', 'solomon'],
  ['solomon', 'coral'], ['solomon', 'spac_w'],
  ['npac_c', 'hi_e'], ['npac_c', 'hi_s'], ['npac_c', 'npac_e'], ['npac_c', 'spac_w'],
  ['hi_e', 'npac_e'], ['hi_e', 'socal'], ['hi_e', 'baja'], ['hi_e', 'epac_mx'], ['hi_e', 'spac_c'], ['hi_e', 'hi_s'],
  ['hi_s', 'spac_c'], ['hi_s', 'spac_w'],
  ['npac_e', 'socal'], ['npac_e', 'baja'], ['npac_e', 'spac_c'],
  ['socal', 'baja'], ['socal', 'spac_c'],
  ['baja', 'epac_mx'], ['baja', 'spac_c'],
  ['epac_mx', 'epac_ca'], ['epac_mx', 'spac_pe'], ['epac_mx', 'spac_c'],
  ['epac_ca', 'pan_sw'], ['epac_ca', 'spac_pe'],
  ['pan_sw', 'pan_se'], ['pan_se', 'pan_p'], ['pan_sw', 'spac_pe'], ['pan_se', 'spac_pe'],
  ['pan_p', 'pan_c'],
  ['spac_pe', 'spac_cl'], ['spac_pe', 'spac_c'],
  ['spac_cl', 'chile_s'], ['spac_cl', 'spac_c'], ['spac_cl', 'nz_n'],
  ['chile_s', 'horn'], ['chile_s', 'spac_c'],
  ['horn', 'falk'], ['falk', 'patag'],
  ['spac_c', 'nz_n'], ['spac_c', 'spac_w'],
  ['spac_w', 'nz_n'], ['spac_w', 'aus_e'], ['spac_w', 'coral'], ['spac_w', 'tasman'],
  ['nz_n', 'tasman'], ['nz_n', 'aus_e'], ['nz_n', 'aus_se'],
  ['tasman', 'aus_e'], ['tasman', 'aus_se'], ['tasman', 'tas_s'],
  ['aus_e', 'coral'], ['aus_e', 'aus_se'],
  ['aus_se', 'bass_e'], ['aus_se', 'tas_s'],
  ['bass_e', 'otway'], ['otway', 'bass_w'],
  ['tas_s', 'bass_w'], ['tas_s', 'bight'],
  ['bass_w', 'bight'],
  ['bight', 'aus_sw'],
  ['aus_sw', 'aus_nw'], ['aus_sw', 'ind_e'], ['aus_sw', 'ind_sw'], ['aus_sw', 'agulhas'],
  ['aus_nw', 'java_s'], ['aus_nw', 'timor_w'], ['aus_nw', 'ind_e'],
  ['halma', 'banda_n'], ['banda_n', 'banda_e'], ['banda_e', 'banda_s'], ['banda_s', 'timor_e'], ['timor_e', 'timor_w'], ['timor_w', 'java_s'],
  ['java_s', 'sunda'], ['java_s', 'ind_e'],
  ['sunda', 'sumatra_w'], ['sunda', 'ind_e'],
  ['sumatra_w', 'ind_e'], ['sumatra_w', 'lanka_e'], ['sumatra_w', 'lanka_s'], ['sumatra_w', 'mald'],
  ['ind_e', 'lanka_e'], ['ind_e', 'lanka_s'], ['ind_e', 'mald'], ['ind_e', 'ind_sw'],
  ['lanka_e', 'lanka_s'],
  ['lanka_s', 'mald'], ['lanka_s', 'ind_sw'],
  ['mald', 'arab'], ['mald', 'ind_sw'],
  ['arab', 'socotra'], ['arab', 'ind_sw'],
  ['socotra', 'aden'], ['aden', 'mandeb'], ['mandeb', 'red_m'], ['red_m', 'red_n'],
  ['red_n', 'suez_m'], ['suez_m', 'suez_s'], ['suez_s', 'suez_n'],
  ['ind_sw', 'mad_s'], ['ind_sw', 'agulhas'],
  ['mad_s', 'agulhas'],
  ['agulhas', 'cape'],
  ['suez_n', 'med_e'], ['med_e', 'med_c'], ['med_c', 'med_sw'], ['med_sw', 'med_w'], ['med_w', 'gib'],
  ['gib', 'st_vincent'], ['gib', 'morocco'],
  ['st_vincent', 'portugal'], ['st_vincent', 'morocco'], ['st_vincent', 'canary'],
  ['morocco', 'canary'], ['morocco', 'portugal'],
  ['pan_c', 'carib_w'], ['carib_w', 'carib_e'], ['carib_w', 'mona_s'],
  ['mona_s', 'mona_n'], ['mona_s', 'carib_e'],
  ['mona_n', 'carib_e'], ['mona_n', 'natl_w'], ['mona_n', 'natl_c'],
  ['carib_e', 'natl_w'], ['carib_e', 'brazil_ne'], ['carib_e', 'natl_c'],
  ['natl_w', 'natl_c'], ['natl_w', 'canary'], ['natl_w', 'portugal'], ['natl_w', 'ire_s'], ['natl_w', 'dakar'],
  ['natl_c', 'canary'], ['natl_c', 'portugal'], ['natl_c', 'finisterre'], ['natl_c', 'ire_s'], ['natl_c', 'dakar'], ['natl_c', 'brazil_ne'],
  ['canary', 'portugal'], ['canary', 'dakar'],
  ['portugal', 'finisterre'],
  ['finisterre', 'biscay'], ['finisterre', 'ushant'], ['finisterre', 'ire_s'],
  ['biscay', 'ushant'],
  ['ushant', 'celtic'], ['ushant', 'ire_s'],
  ['celtic', 'ire_s'],
  ['ire_s', 'ire_w'], ['ire_w', 'ire_nw'], ['ire_nw', 'scot_nw'],
  ['dakar', 'guinea'], ['dakar', 'brazil_ne'], ['dakar', 'satl_c'],
  ['guinea', 'namib'], ['guinea', 'satl_c'], ['guinea', 'brazil_ne'],
  ['namib', 'cape'], ['namib', 'satl_c'],
  ['cape', 'satl_c'], ['cape', 'brazil_se'], ['cape', 'patag'],
  ['satl_c', 'brazil_ne'], ['satl_c', 'brazil_se'],
  ['brazil_ne', 'brazil_se'],
  ['brazil_se', 'patag'],
];

const breakPorts = [
  ['npac_c', 'hi_e', 'hi_s'], ['socal', 'npac_e'], ['aus_e', 'tasman'],
  ['java_s'], ['tasman'], ['portugal', 'finisterre'],
  ['agulhas', 'mad_s', 'ind_sw'], ['epac_ca'], ['biscay'],
  ['bass_e'], ['phil'], ['celtic', 'ire_s'],
  ['hi_s', 'hi_e', 'npac_c'], ['socal', 'npac_e'], ['epac_mx', 'epac_ca'],
  ['epac_mx', 'epac_ca'], ['spac_pe', 'epac_ca', 'pan_sw'], ['spac_cl', 'spac_pe'],
  ['brazil_se', 'satl_c', 'patag'], ['mona_s', 'mona_n'], ['carib_e', 'natl_w', 'brazil_ne'],
  ['biscay'], ['portugal', 'st_vincent'], ['ire_nw'],
  ['scot_nw'], ['morocco', 'canary'], ['canary', 'morocco', 'st_vincent'],
  ['namib', 'guinea'], ['cape', 'namib'], ['ind_sw', 'mad_s'],
  ['mald', 'lanka_s', 'arab', 'ind_sw'], ['lanka_e', 'sumatra_w', 'ind_e'],
  ['sumatra_w', 'sunda', 'lanka_s'], ['java_s', 'sunda'], ['npac_w', 'phil'],
  ['aus_sw', 'aus_nw'], ['aus_e', 'coral', 'tasman'], ['tas_s', 'aus_se', 'tasman'],
  ['spac_w', 'spac_c', 'coral'], ['spac_c', 'spac_w', 'hi_s'], ['npac_e'],
  ['portugal', 'finisterre'],
];

// Direct unobstructed open-ocean pairs (verified zero land crossings) so iconic
// ocean crossings stay crisp great-circle arcs without coastal detours.
const directSea = new Set([
  '0:1', '0:13', '0:40', '2:4', '2:36', '3:33', '5:22', '5:41', '8:21', '38:39',
]);

let seaGraph = null;
function getSeaGraph() {
  if (seaGraph) return seaGraph;
  const vecs = {};
  const adj = {};
  for (const [id, [lat, lon]] of Object.entries(seaNodes)) {
    vecs[id] = onSphere({ lat, lon });
    adj[id] = [];
  }
  const ang = (u, v) => Math.acos(Math.min(1, Math.max(-1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
  for (const [a, b] of seaEdges) {
    const d = ang(vecs[a], vecs[b]);
    adj[a].push([b, d]);
    adj[b].push([a, d]);
  }
  seaGraph = { vecs, adj, ang };
  return seaGraph;
}

function slerpVec(a, b, t) {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const arc = Math.acos(dot);
  if (arc < 1e-7) return a;
  const s = Math.sin(arc);
  const u = Math.sin((1 - t) * arc) / s, v = Math.sin(t * arc) / s;
  return [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v];
}

function smoothSphericalCorners(pts) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    out.push(slerpVec(pts[i - 1], pts[i], 0.82));
    out.push(slerpVec(pts[i], pts[i + 1], 0.18));
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function multiLeg(pts) {
  const segs = [];
  const cum = [0];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = greatCircle(pts[i], pts[i + 1]);
    if (seg.arc < 1e-7) continue;
    segs.push(seg);
    total += seg.arc;
    cum.push(total);
  }
  if (!segs.length) return { ...greatCircle(pts[0], pts[pts.length - 1]), sea: true };
  function point(t) {
    const clamped = Math.min(1, Math.max(0, t));
    const target = clamped * total;
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid + 1] < target) lo = mid + 1;
      else hi = mid;
    }
    const start = cum[lo];
    const span = segs[lo].arc;
    return segs[lo].point(span > 1e-9 ? (target - start) / span : 0);
  }
  return { point, arc: total, km: Math.round(6371 * total), sea: true };
}

function breakIdOf(spot) {
  if (Number.isInteger(spot?.id) && breaks[spot.id] && breaks[spot.id].lat === spot.lat && breaks[spot.id].lon === spot.lon) {
    return spot.id;
  }
  return -1;
}

function seaRoute(fromId, toId) {
  const from = breaks[fromId], to = breaks[toId];
  const aVec = onSphere(from), bVec = onSphere(to);
  if (fromId === toId) return { ...greatCircle(aVec, bVec), sea: true };
  const pairKey = fromId < toId ? `${fromId}:${toId}` : `${toId}:${fromId}`;
  if (directSea.has(pairKey)) return { ...greatCircle(aVec, bVec), sea: true };

  const { vecs, adj, ang } = getSeaGraph();
  const dist = Object.create(null);
  const prev = Object.create(null);
  const visited = Object.create(null);
  const targets = new Set(breakPorts[toId]);
  const keys = Object.keys(seaNodes);
  for (const k of keys) dist[k] = Infinity;
  for (const port of breakPorts[fromId]) {
    dist[port] = ang(aVec, vecs[port]);
    prev[port] = null;
  }

  let bestDist = Infinity;
  let bestEnd = null;
  for (let iter = 0; iter < keys.length; iter++) {
    let u = null, uDist = Infinity;
    for (const k of keys) {
      if (!visited[k] && dist[k] < uDist) {
        u = k; uDist = dist[k];
      }
    }
    if (!u || uDist >= bestDist) break;
    visited[u] = true;
    if (targets.has(u)) {
      const total = uDist + ang(vecs[u], bVec);
      if (total < bestDist) {
        bestDist = total;
        bestEnd = u;
      }
    }
    for (const [v, w] of adj[u]) {
      if (visited[v]) continue;
      const nd = uDist + w;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
      }
    }
  }
  if (!bestEnd) return greatCircle(aVec, bVec);
  const chain = [];
  for (let cur = bestEnd; cur != null; cur = prev[cur]) chain.push(vecs[cur]);
  chain.reverse();
  const pts = smoothSphericalCorners([aVec, ...chain, bVec]);
  return multiLeg(pts);
}

export function route(from, to, navId = 'plane') {
  if (navId === 'boat') {
    const aId = breakIdOf(from);
    const bId = breakIdOf(to);
    if (aId >= 0 && bId >= 0) return seaRoute(aId, bId);
  }
  return greatCircle(onSphere(from), onSphere(to));
}
