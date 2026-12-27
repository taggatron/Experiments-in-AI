// Battle of Minas Tirith — Core RTS Engine (7200x4000 Pelennor Fields, Distant River Anduin & Multi-Level Walls)
const MW = 7200, MH = 4000, mx = 420 / MW, my = 240 / MH
const $ = id => document.getElementById(id)
const field = $('field'), c = field.getContext('2d', { alpha: false }), m = $('map').getContext('2d', { alpha: false })
const ASSET_VER = '20261225a'
const img = src => Object.assign(new Image(), { src: typeof embeddedArt === 'undefined' ? (src + (src.includes('?') ? '&' : '?') + 'v=' + ASSET_VER) : embeddedArt[src] })
const art = Array.from({ length: 47 }, (_, i) => img(i + '.png'))
const siegeTowerOpenArt = img('45_open.png')
const chasmFrontRimArt = img('chasm_front_rim.png')
const witchKingFlyArt = img('35_fly.png')
const witchKingGroundArt = img('35_grounded.png')
const witchKingHeadlessArt = img('35_grounded_headless.png')
const fellbeastHeadArt = img('fellbeast_head.png')
const orcFellbeastArt = img('orc_fellbeast.png')
const crowArt = img('crow.png')
const eowynFootArt = img('eowyn_foot.png')
const morgulRingArt = img('morgul_ring.webp')
const morgulPlumesArt = img('morgul_plumes.webp')
const balrogWhipFlamesArt = img('balrog_whip_flames.webp')
const balrogWhipBurstArt = img('balrog_whip_burst.webp')
const eagleArt = img('eagle.png'), wagonArt = img('wagon.png'), gondorWagonMotion = img('motion_wagon.webp'), mordorWagonArt = img('mordor_wagon.png'), mordorWagonMotion = img('motion_mordor_wagon.webp'), corsairArt = img('corsair.png'), ironIconArt = img('iron-ingot.png')

// Unit & Building Database D[k]:
// [0:name, 1:drawWidth, 2:maxHP, 3:moveSpeed, 4:range, 5:damage, 6:goldCost, 7:ironCost, 8:buildSecs]
const D = [
  // Good Buildings (0..7) — sized crisply to fit Levels 1, 2, 3 & 4 Summit of Multi-Level Minas Tirith!
  ['Minas Tirith Citadel', 238, 2600, 0, 0, 0, 0, 0, 0],           // 0 (Level 4 Summit + Tower of Ecthelion!)
  ['The Great Gate',       218, 1450, 0, 210, 18, 160, 100, 12],   // 1 (Outer Black Wall Breach)
  ['Gondor Watchtower',     84,  520, 0, 320, 26, 95, 60, 7],      // 2
  ['Gondor Barracks',      138,  950, 0, 0, 0, 120, 60, 10],       // 3
  ['Archery Range',        134,  850, 0, 0, 0, 115, 55, 9],        // 4
  ['Stables of Rohan',     144,  950, 0, 0, 0, 150, 80, 11],       // 5
  ['Siege Workshop',       138,  980, 0, 0, 0, 170, 95, 12],       // 6
  ["Eagles' Eyrie",        128,  920, 0, 0, 0, 190, 110, 13],      // 7
  // Neutral Resource (8)
  ['Supply Stockpile',      76,    1, 0, 0, 0, 0, 0, 0],           // 8
  // Mordor Buildings (9..15)
  ['Mordor War Barge',     235, 1150, 0, 0, 0, 140, 65, 9],        // 9
  ['Mordor War Camp',      255, 2200, 0, 0, 0, 0, 0, 10],          // 10
  ['Nazgûl Aerie',         145, 1050, 0, 380, 44, 130, 65, 11],     // 11 (Dark Spire · Searing Eye-Fire Beam!)
  ['Orc War Pits',         205,  980, 0, 0, 0, 110, 50, 9],        // 12
  ['Siege & Harad Foundry',225, 1250, 0, 0, 0, 165, 90, 12],       // 13
  ['Mordor Watchtower',     96,  520, 0, 310, 26, 95, 60, 7],      // 14
  ['Dark Forge',           162,  860, 0, 0, 0, 125, 75, 10],       // 15
  // Good Mobile Units (16..21)
  ['Gondor Mason',          36,   85, 50,   0,  0,  55,  0, 5],    // 16
  ['Gondor Soldier',        34,  115, 48,  46, 14,  50,  0, 4],    // 17
  ['Gondor Pikeman',        48,  125, 45,  64, 15,  65, 10, 5],    // 18
  ['Gondor Archer',         38,   80, 46, 290, 15,  65, 15, 5],    // 19
  ['Rider of Rohan',        78,  200, 94,  58, 24, 115, 35, 7],    // 20
  ['Gondor Ballista',       86,  250, 28, 395, 56, 155, 80, 10],   // 21
  // Mordor Mobile Units (22..30)
  ['Orc Pioneer',           36,   85, 50,   0,  0,  55,  0, 5],    // 22
  ['Orc Warrior',           36,   90, 52,  46, 13,  42,  0, 4],    // 23
  ['Mordor Pikeman',        48,  105, 47,  64, 14,  58, 10, 4],    // 24
  ['Orc Archer',            38,   75, 48, 275, 13,  55, 10, 4],    // 25
  ['Battle Troll',          84,  480, 38,  72, 46, 165, 70, 9],    // 26
  ['Mordor Ballista',       86,  240, 28, 395, 58, 150, 75, 10],   // 27
  ['Mûmakil',              156,  920, 31,  88, 52, 290, 135, 14],  // 28 (Troop Transport!)
  ['Grond (Battering Ram)',158, 1280, 24,  76, 68, 340, 175, 16],  // 29 (4.5x vs Buildings/Gate!)
  ['Orc Fellbeast',        126,  360, 114, 155, 32, 210, 95, 11],  // 30 (Orc-ridden Fellbeast from Aerie; hooded Nine via Witch-king!)
  // Heroes (31..35)
  ['Gimli',                 48,  820, 60,  64, 72, 240, 100, 10],  // 31 Good Lv1 (Dwarven bruiser · -40% dmg taken, 1.5x vs beasts!)
  ['Legolas',               46,  620, 78, 415, 58, 250, 105, 10],  // 32 Good Lv2 (+Archery · twin arrows, 1.65x vs beasts & Nazgûl!)
  ['Aragorn',               50,  660, 64,  64, 66, 350, 150, 12],  // 33 Good Lv3
  ['Gothmog',               52,  560, 54,  62, 50, 240, 100, 10],  // 34 Mordor Lv2
  ['Witch-king of Angmar',  62,  760, 62,  78, 76, 360, 155, 12],  // 35 Mordor Lv3
  ['Gandalf the White',     52,  620, 62, 345, 52, 340, 145, 12],  // 36 Good Lv3 (2.5x vs Nazgûl!)
  // Minas Tirith Fortifications (37..38)
  ['Minas Tirith Wall',    136, 1150,  0,   0,  0,  85,  55,  8],  // 37 Curved Tier Battlement Wall (Archers can mount!)
  ['Wall Trebuchet',        96,  580,  0, 580, 92, 195, 115, 11],  // 38 Wall-Mounted Counterweight Trebuchet (Needs Siege Workshop!)
  ['Sauron', 92, 4200, 53, 76, 480, 0, 0, 0],                      // 39
  // Tier IV Shadow & Flame (40..41)
  ['Fiery Chasm',          216, 1550,  0,   0,   0, 260, 145, 14], // 40 Required for Mordor Lv 4 · Summons Balrog!
  ['Balrog',               156, 2200, 56,  86, 140, 520, 260, 14], // 41 Mordor Lv 4 Hero · Emerges from Chasm · Fire Whip [Q]
  // Gondor Lv 4 Rohirrim Heroes & Lv 5 + 12:00 Black Ships Army of the Dead (42..44)
  ['Éomer',                 86,  540, 96,  68,  36,   0,   0,  0], // 42 Gondor Lv 4 Rohirrim Hero · Forth Eorlingas! [Q]
  ['Éowyn',                 82,  440, 94,  62,  30,   0,   0,  0], // 43 Gondor Lv 4 Rohirrim Hero · Bane of Witch-king · I Am No Man! [Q]
  ['Army of the Dead',      94, 999999, 76, 64, 20,   0,   0,  0], // 44 Spectral Oathbreaker Cluster · Infinite HP · Modest Attack
  ['Mordor Siege Tower',   192, 1150, 34,   0,  0, 360, 195, 18],  // 45 Troll-Pushed Siege Tower · 15 Auto-Loaded Orcs · Wall-Top Drawbridge!
  ['Mordor Catapult',      108,  340, 26, 495, 56, 225, 120, 12]   // 46 Flaming Siege Artillery · Ignites Troops Briefly & Buildings After Multiple Hits
]

const MORDOR_TYPES = new Set([9, 10, 11, 12, 13, 14, 15, 22, 23, 24, 25, 26, 27, 28, 29, 30, 34, 35, 39, 40, 41, 45, 46])
const HERO_TYPES = new Set([31, 32, 33, 34, 35, 36, 41, 42, 43])
const ORC_FRENZY_TYPES = new Set([23, 24, 25]) // Mordor Orc Warriors, Pikemen & Archers
const GOOD_CITY_BUILDINGS = new Set([3, 4, 5, 6, 7])
const RANGED_TYPES = new Set([1, 2, 11, 14, 19, 21, 25, 27, 32, 36, 38, 46])
const CAVALRY_TYPES = new Set([20, 42, 43])
const BEAST_TYPES = new Set([26, 28])
const SIEGE_TYPES = new Set([21, 27, 29, 38, 45, 46])
const WALL_WALKABLE = new Set([16, 17, 18, 19, 23, 24, 25, 31, 32, 33, 34, 35, 36, 39, 42, 43, 44]) // All foot troops & heroes can walk & fight along walls!
const WALL_MOUNTABLE = new Set([17, 18, 19, 31, 32, 33, 36, 42, 43, 44]) // Gondor Soldiers, Pikemen, Archers & Heroes can climb & walk freely on walls!
const PRODUCER_TYPES = new Set([0, 3, 4, 5, 6, 10, 11, 12, 13, 40])
const isProducer = u => !!u && PRODUCER_TYPES.has(u.k) && !D[u.k][3]
const isEngineer = u => !!u && (u.k === 16 || u.k === 22)
const isHero = u => !!u && HERO_TYPES.has(u.k)
const isInvulnerable = u => !!u && u.k === 44
const isMountedWitchKing = u => !!u && u.k === 35 && !!u.mountedFellbeast
const isFlying = u => !!u && (u.k === 30 || (isMountedWitchKing(u) && !u.fellbeastGrounded))
const unitDrawW = u => !u ? 0 : isMountedWitchKing(u) ? (u.fellbeastGrounded ? 156 : 134) : (u.k === 2 && u.wallTowerSlotId) ? 96 : (D[u.k]?.[1] ?? 0)
const unitDrawArt = u => !u ? null : (isMountedWitchKing(u) && u.fellbeastGrounded && witchKingGroundArt.naturalWidth) ? (u.decapitating && witchKingHeadlessArt.naturalWidth ? witchKingHeadlessArt : witchKingGroundArt) : (isMountedWitchKing(u) && witchKingFlyArt.naturalWidth) ? witchKingFlyArt : (u.k === 30 && !u.isNineNazgul && orcFellbeastArt.naturalWidth) ? orcFellbeastArt : (u.k === 26 && u.trollVar > 0 && typeof trollVarArt !== 'undefined' && trollVarArt[u.trollVar]?.naturalWidth) ? trollVarArt[u.trollVar] : art[u.k]
const unitSide = u => !u ? 'neutral' : u.k === 8 ? 'neutral' : u.enemy ? 'mordor' : 'gondor'
const isOwned = (u, side = activeSide) => !!u && unitSide(u) === side
const isHostile = (a, b) => !!a && !!b && a.k !== 8 && b.k !== 8 && a.enemy !== b.enemy
const buildingMode = () => ['1', '2', '3', '4', '5', '6', '7', '11', '12', '13', '14', '15', '37', '38', '40'].includes(mode)
const bargeDropMode = () => mode === 'barge'
const powerMode = () => mode === 'power'

// Default to playing as the Armies of Sauron!
let matchMode = 'mordor', activeSide = 'mordor', pauseOnSwitch = false
const isHumanSide = side => matchMode === 'versus' || matchMode === side
const isAISide = side => !isHumanSide(side)

function makeStats() {
  return { kills: 0, troopsKilled: 0, beastsKilled: 0, siegeKilled: 0, structuresKilled: 0, heroesKilled: 0, losses: 0, trained: 0, built: 0, goldEarned: 0, ironEarned: 0, killScore: 0 }
}
function makeEco() {
  return {
    mordor: { cash: 460, metal: 260, queue: [], baseLevel: 1, upgrade: null, airAvailableAt: 0, bargeCooldownAt: 0, cam: { x: 5150, y: 2380 }, zoom: 1, sel: [], formation: 'line', stats: makeStats() },
    gondor: { cash: 460, metal: 280, queue: [], baseLevel: 1, upgrade: null, airAvailableAt: 0, cam: { x: 2340, y: 1320 }, zoom: 1, sel: [], rohirrimSummoned: false, blackShipsTriggered: false, denethorTriggered: false, formation: 'line', stats: makeStats() }
  }
}
let eco = makeEco()
Object.defineProperties(window, {
  cash: { get() { return eco[activeSide].cash }, set(v) { eco[activeSide].cash = v }, configurable: true },
  metal: { get() { return eco[activeSide].metal }, set(v) { eco[activeSide].metal = v }, configurable: true },
  queue: { get() { return eco[activeSide].queue }, set(v) { eco[activeSide].queue = v }, configurable: true }
})

let units = [], sel = [], shots = [], tracks = [], t = 0, wave = 0, next = 0, started = true, end = '', endScore = null
let balrogDisabled = false, gondorFortressBoost = 1
const _unitMap = new Map()
function getUnitById(id) { return _unitMap.get(id) || null }
let _tickHeroes = null
let viewRect = { x0: 0, y0: 0, x1: MW, y1: MH }
let paused = false, mode = '', cam = { x: 5150, y: 2380 }, zoom = 1, W, H, T, B, s, drag, mouse = { x: 0, y: 0 }, rawMouse = { x: 0, y: 0 }, keys = {}
let toast, mark, formationMarks = null, selectPulse = null, lastClick = { time: 0, id: 0, k: -1, x: 0, y: 0, side: '' }, uid = 0, base = null

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const clock = v => String(Math.floor(Math.max(0, v) / 60)).padStart(2, '0') + ':' + String(Math.floor(Math.max(0, v) % 60)).padStart(2, '0')

const citadel = () => units.find(u => u.k === 0 && u.h > 0)
const greatGates = () => units.filter(u => u.k === 1 && !u.build && u.h > 0)
const mordorCamp = () => units.find(u => u.k === 10 && u.h > 0 && !u.build)
const mordorChasm = () => units.find(u => u.k === 40 && u.h > 0 && !u.build)
const mordorHQ = () => mordorCamp() || units.find(u => u.k === 9 && u.h > 0) || units.find(u => u.k === 10 && u.h > 0)
const darkForges = () => units.filter(u => u.k === 15 && !u.build && u.h > 0)
const factionBase = side => side === 'mordor' ? mordorHQ() : citadel()
const hasGoodBuilding = k => units.some(u => u.k === k && !u.build && u.h > 0)

function maxHp(u) {
  if (!u) return 1
  if (u.k === 0 || u.k === 10) {
    const lvl = eco[unitSide(u)].baseLevel || 1
    return D[u.k][2] + (lvl >= 2 ? 550 : 0) + (lvl >= 3 ? 800 : 0) + (lvl >= 4 ? (u.k === 10 ? 1100 : 1000) : 0) + (lvl >= 5 ? 1250 : 0)
  }
  if (u.k === 37) return Math.round((u.wallLvl === 1 ? 1350 : 1100) * gondorFortressBoost)
  if (u.k === 2 && u.wallTowerSlotId) return Math.round(700 * (1 + (gondorFortressBoost - 1) * 0.8))
  if (u.k === 1 && u.archSlotId) return Math.round(1200 * gondorFortressBoost)
  if (u.k === 1) return Math.round(D[1][2] * gondorFortressBoost)
  return Math.round(D[u.k][2] * (D[u.k][3] && typeof vetHpBonusMul === 'function' ? vetHpBonusMul(u) : 1))
}

function add(k, x, y) {
  const enemy = MORDOR_TYPES.has(k)
  const u = { id: ++uid, k, x, y, h: D[k][2], enemy, cd: 0, facing: enemy ? 2.75 : .42, stride: 0, flash: 0 }
  if (k === 0 || k === 10 || k === 1) u.h = maxHp(u)
  if ([0, 3, 4, 5, 6, 10, 11, 12, 13, 40].includes(k)) u.queue = []
  if (k === 26) { u.trollVar = u.id % 3; u.wideSwingCd = 0 }
  if (k === 28) { u.cargo = []; u.drummerAlive = true }
  if (k === 29) u.grondTrolls = []
  if (k === 35) u.mountedFellbeast = true
  if (k === 45) {
    u.siegeCrew = typeof SIEGE_TOWER_CREW_TEMPLATE !== 'undefined' ? [...SIEGE_TOWER_CREW_TEMPLATE] : [23,23,23,23,23,23,23,23,24,24,24,24,25,25,25]
    u.bridgeOpen = 0
    u.dockedWallId = null
  }
  units.push(u)
  _unitMap.set(u.id, u)
  return u
}

// Strategic Supply Stockpiles across the expanded 7200x4000 Pelennor Fields & Distant Osgiliath West Bank!
const CACHE_POINTS = [
  [1240, 1680], [1780, 2240], [3260, 1080],
  [3860, 1520], [4520, 2140], [3320, 2480],
  [4780, 2480], [4580, 3040], [5160, 1540],
  [3780, 3260], [2180, 2940], [980, 2560],
  [4480, 880],  [2920, 3540], [4280, 1840], [5080, 1920]
]

// ---- MINAS TIRITH BUILDABLE WALLS, ARCHER WALL-MOUNTING & WALL TREBUCHET BASTION HELPERS ----
function placeWallOnSlot(sl, isBuild = false) {
  if (!sl || wallUnitOnSlot(sl.id)) return null
  const u = add(37, sl.x, sl.y)
  u.wallSlotId = sl.id
  u.wallLvl = sl.lvl
  u.elevation = sl.elevBase
  u.h = maxHp(u)
  if (isBuild) u.build = D[37][8]
  return u
}

function placeTrebuchetOnSlot(ts, isBuild = false) {
  if (!ts || trebUnitOnSlot(ts.id) || !isWallSlotBuilt(ts.wallSlotId)) return null
  const u = add(38, ts.x, ts.y)
  u.trebSlotId = ts.id
  u.trebWallSlotId = ts.wallSlotId
  u.trebLvl = ts.lvl
  u.elevation = ts.elev
  u.facing = ts.a
  if (isBuild) u.build = D[38][8]
  return u
}

function placeWallTowerOnSlot(ts, isBuild = false) {
  if (!ts || towerUnitOnSlot(ts.id)) return null
  const u = add(2, ts.x, ts.y)
  u.wallTowerSlotId = ts.id
  u.wallTowerLvl = ts.lvl
  u.elevation = ts.elevBase
  u.h = maxHp(u)
  if (isBuild) u.build = D[2][8]
  return u
}

function placeArchGateOnSlot(sl, isBuild = false) {
  if (!sl || !isArchActive(sl) || archGateUnitOnSlot(sl.id)) return null
  const u = add(1, sl.x, sl.y)
  u.archSlotId = sl.id
  u.archLvl = sl.lvl
  u.elevation = sl.elevBase
  u.gateOpen = 0
  u.h = maxHp(u)
  if (isBuild) u.build = D[1][8]
  return u
}

function mountArcherImmediate(u, wallUnit, slotIdx, targetAngle = null, targetLane = null) {
  if (!u || !wallUnit || wallUnit.h <= 0 || wallUnit.build) return false
  const sl = wallSlotById(wallUnit.wallSlotId); if (!sl) return false
  const sIdx = clamp(slotIdx, 0, sl.archerSlots.length - 1)
  const slot = sl.archerSlots[sIdx]
  const startA = u.mountTarget?.stairAngle != null ? u.mountTarget.stairAngle : slot.a
  const lane = targetLane != null ? targetLane : (sl.lvl === 1 ? (slot.lane ?? ((u.id % 5) - 2) * 7) : 0)
  u.mountedWallId = wallUnit.id
  u.wallSlotIdx = sIdx
  u.wallRing = sl.wallIdx
  u.wallAngle = startA
  u.wallLane = lane
  u.wallGoalLane = lane
  const destA = targetAngle != null ? targetAngle : slot.a
  u.wallGoalAngle = (Math.abs(destA - startA) > 0.015 && typeof mtCanWalkParapet === 'function' && mtCanWalkParapet(sl.wallIdx, startA, destA)) ? destA : null
  u.mountedArchId = null
  u.wallDescent = null
  u.mountTarget = null
  u.goal = null
  const info = typeof mtWallWalkInfoAt === 'function' ? mtWallWalkInfoAt(sl.wallIdx, u.wallAngle, lane) : null
  const pos = mtPt(info?.ok ? info.rWalk : sl.rWall - 5, u.wallAngle)
  u.x = pos.x; u.y = pos.y
  u.elevation = info?.ok ? info.elev : sl.elevTop
  u.facing = slot.a
  return true
}

function dismountArcher(u, destPt = null) {
  if (!u) return
  const w = u.mountedWallId && units.find(v => v.id === u.mountedWallId)
  const sl = w && wallSlotById(w.wallSlotId)
  const dropA = u.wallAngle != null ? u.wallAngle : sl?.aMid
  const dropR = sl ? sl.rIn - 24 : (u.wallRing != null && MT_WALLS[u.wallRing] ? MT_WALLS[u.wallRing].rIn - 24 : null)
  u.mountedWallId = null; u.wallSlotIdx = -1; u.wallRing = null; u.wallAngle = null; u.wallGoalAngle = null; u.mountedArchId = null; u.wallDescent = null; u.mountTarget = null; u._playerWallOrder = false
  const rawDrop = (dropR != null && dropA != null) ? mtPt(dropR, dropA) : (sl ? { x: sl.approachX, y: sl.approachY } : u)
  const landP = accessible(rawDrop)
  u.x = landP.x; u.y = landP.y
  u.elevation = groundHeight(u.x, u.y)
  if (destPt) u.goal = destPt
}

// Smoothly march a wall-mounted Gondor or Mordor troop to the nearest interior stone staircase & down onto the city streets!
function startWallDescent(u, finalGoal = null, finalTarget = null) {
  if (!u || !u.mountedWallId) return false
  const ring = u.wallRing != null ? u.wallRing : 0
  const curA = u.wallAngle != null ? u.wallAngle : 0
  const stair = typeof mtNearestWallStair === 'function' ? mtNearestWallStair(ring, curA) : null
  if (!stair) {
    dismountArcher(u, finalGoal)
    if (finalTarget) u.target = finalTarget
    return true
  }
  u._playerWallOrder = false
  u.wallDescent = {
    aStair: stair.aStair,
    rTop: stair.rTop, rStreet: stair.rStreet,
    elevTop: stair.elevTop, elevDeck: stair.elevDeck,
    topPt: stair.topPt, streetPt: stair.streetPt,
    finalGoal, finalTarget,
    phase: Math.abs(curA - stair.aStair) < 0.03 ? 'downStairs' : 'walkToStair',
    prog: 0
  }
  u.wallGoalAngle = u.wallDescent.phase === 'walkToStair' ? stair.aStair : null
  u.wallGoalLane = ring === 0 ? -16 : -4
  u.target = null; u.goal = null
  return true
}

function dismountWallArchers(wallUnit, fallDamage = 0) {
  if (!wallUnit) return
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'dismountWall', wallId: wallUnit.id }); return }
  const sl = wallSlotById(wallUnit.wallSlotId)
  const mounted = wallArchersOn(wallUnit)
  mounted.forEach((a, idx) => {
    a.mountedWallId = null; a.wallSlotIdx = -1; a.wallRing = null; a.wallAngle = null; a.wallGoalAngle = null; a.mountedArchId = null; a.wallDescent = null; a.mountTarget = null
    const baseP = sl ? { x: sl.approachX + (idx - 1) * 18, y: sl.approachY + (idx % 2) * 14 } : a
    const safe = accessible(baseP)
    a.x = safe.x; a.y = safe.y; a.elevation = groundHeight(a.x, a.y)
    if (fallDamage > 0 && a.h > fallDamage) a.h -= fallDamage
  })
  for (const u of units) if (u.mountTarget?.wallId === wallUnit.id) u.mountTarget = null
}

function orderMountWall(group, wallUnit, silent = false, targetAngle = null, targetLane = null) {
  if (!wallUnit || wallUnit.k !== 37 || wallUnit.h <= 0 || wallUnit.build) {
    if (!silent && activeSide === 'gondor') say('Finish building this wall before mounting troops')
    return 0
  }
  const sl = wallSlotById(wallUnit.wallSlotId); if (!sl) return 0
  const troops = group.filter(u => WALL_WALKABLE.has(u.k) && u.h > 0 && (!u.enemy || u.mountedWallId || inMinasTirithCity(u)))
  if (!troops.length) return 0
  let assigned = 0
  let walked = 0
  troops.forEach((a, idx) => {
    const spread = troops.length > 1 ? (idx - (troops.length - 1) * 0.5) * 0.030 : 0
    const laneSpread = sl.lvl === 1 ? ((idx % 3) - 1) * 10 : 0
    const baseDestA = targetAngle != null ? targetAngle : sl.aMid
    let destA = baseDestA + spread
    if (typeof mtWallWalkInfoAt === 'function' && !mtWallWalkInfoAt(sl.wallIdx, destA, laneSpread).ok) destA = baseDestA
    const destLane = targetLane != null ? clamp(targetLane + laneSpread * 0.5, -18, 14) : (sl.lvl === 1 ? laneSpread : 0)
    // Already mounted on the SAME wall ring with a continuous built-wall + archway path? Walk straight along!
    if (a.mountedWallId && a.wallRing === sl.wallIdx && a.wallAngle != null && typeof mtCanWalkParapet === 'function' && mtCanWalkParapet(sl.wallIdx, a.wallAngle, destA)) {
      a.wallDescent = null
      a.wallGoalAngle = destA
      a.wallGoalLane = destLane
      if (a.enemy) a._playerWallOrder = true
      a.target = null; a.goal = null; a.mountTarget = null
      assigned++; walked++
      return
    }
    if (a.mountedWallId === wallUnit.id) { assigned++; return }
    if (a.mountedWallId) dismountArcher(a)
    if (wallArchersOn(wallUnit).length + assigned >= sl.maxArchers) return
    const freeIdx = (wallArchersOn(wallUnit).length + idx) % sl.archerSlots.length
    const stInfo = typeof mtClosestStairOnWall === 'function' ? mtClosestStairOnWall(sl, a) : null
    const ap = accessible(stInfo ? stInfo.streetPt : { x: sl.approachX, y: sl.approachY })
    a.target = null; a.goal = ap; a.wallDescent = null
    if (a.enemy) a._playerWallOrder = true
    a.mountTarget = { wallId: wallUnit.id, slotIdx: freeIdx, approach: ap, stairAngle: stInfo ? stInfo.aStair : sl.aMid, targetAngle: targetAngle != null ? destA : null, targetLane: destLane }
    assigned++
  })
  if (!silent) {
    const label = troops.every(a => isHero(a)) ? (assigned > 1 ? 'Heroes' : 'Hero') : (assigned > 1 ? 'Troops' : D[troops[0].k][0])
    say(walked ? walked + ' ' + label + ' moving freely along the battlements!' : assigned ? assigned + ' ' + label + ' climbing stairs onto ' + sl.label : 'Wall battlement is at full capacity (' + sl.maxArchers + ')')
    if (assigned && typeof SFX !== 'undefined') SFX.ui('order', { side: activeSide })
  }
  return assigned
}

function mountNearestWall(group) {
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    const ids = group.filter(u => WALL_MOUNTABLE.has(u.k) && isOwned(u, MP.mySide) && u.h > 0).map(u => u.id)
    if (ids.length) MP.sendCommand({ type: 'mountWall', ids })
    return ids.length
  }
  const archers = group.filter(u => WALL_MOUNTABLE.has(u.k) && !u.enemy && u.h > 0)
  if (!archers.length) return 0
  if (archers.every(a => a.mountedWallId)) {
    for (const a of archers) dismountArcher(a)
    if (activeSide === 'gondor') say('Archers dismounted from Minas Tirith walls')
    cache = ''
    return 0
  }
  const walls = units.filter(w => w.k === 37 && !w.build && w.h > 0)
  if (!walls.length) { if (activeSide === 'gondor') say('Build a Minas Tirith Wall first!'); return 0 }
  let total = 0
  for (const a of archers) {
    if (a.mountedWallId) continue
    const sorted = [...walls].sort((w1, w2) => dist(a, w1) - dist(a, w2))
    for (const w of sorted) {
      if (orderMountWall([a], w, true) > 0) { total++; break }
    }
  }
  if (activeSide === 'gondor') {
    say(total ? total + ' Archer' + (total > 1 ? 's' : '') + ' climbing onto Minas Tirith walls!' : 'All nearby wall battlements are full — build more City Walls!')
    if (total && typeof SFX !== 'undefined') SFX.ui('order', { side: 'gondor' })
  }
  cache = ''
  return total
}

function rallyArchersToWall(wallUnit) {
  if (!wallUnit || wallUnit.k !== 37 || wallUnit.build) return
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'rallyWall', wallId: wallUnit.id }); return }
  const sl = wallSlotById(wallUnit.wallSlotId); if (!sl) return
  const free = sl.maxArchers - wallArchersOn(wallUnit).length
  if (free <= 0) return say('This wall battlement is already full')
  const cand = units.filter(u => WALL_MOUNTABLE.has(u.k) && !u.enemy && u.h > 0 && !u.mountedWallId && !u.mountTarget)
    .sort((a, b) => (Number(a.k !== 19 && a.k !== 32) - Number(b.k !== 19 && b.k !== 32)) || (dist(a, wallUnit) - dist(b, wallUnit))).slice(0, free)
  if (!cand.length) return say('Train Gondor Archers at the Archery Range to man this wall')
  orderMountWall(cand, wallUnit)
  cache = ''
}

function tickWallMounting() {
  for (const u of units) {
    if (!u.mountTarget || u.h <= 0) continue
    const w = units.find(v => v.id === u.mountTarget.wallId && v.h > 0 && !v.build)
    const sl = w && wallSlotById(w.wallSlotId)
    if (!w || !sl) { u.mountTarget = null; continue }
    const ap = u.mountTarget.approach
    const slot = sl.archerSlots[clamp(u.mountTarget.slotIdx, 0, sl.archerSlots.length - 1)]
    if (dist(u, ap) <= 68 || (mtLevelAt(u) === sl.lvl && dist(u, slot) <= 125)) {
      mountArcherImmediate(u, w, u.mountTarget.slotIdx, u.mountTarget.targetAngle ?? null, u.mountTarget.targetLane ?? null)
      cache = ''
    } else if (!u.goal) {
      u.goal = ap
    }
  }
}

function setupBattlefield(newMode = 'mordor') {
  matchMode = newMode
  activeSide = newMode === 'gondor' ? 'gondor' : 'mordor'
  eco = makeEco()
  units = []; _unitMap.clear(); sel = []; shots = []; tracks = []; uid = 0; t = 0; wave = 0; next = 0
  end = ''; endScore = null; paused = false; mode = ''; mark = null; formationMarks = null; selectPulse = null; balrogDisabled = false; gondorFortressBoost = 1
  lastClick = { time: 0, id: 0, k: -1, x: 0, y: 0, side: '' }; cache = ''
  if (typeof landings !== 'undefined') { landings.length = 0; tour = null }
  if (typeof blackShip !== 'undefined') blackShip = null
  if (typeof airRuns !== 'undefined') airRuns.length = 0
  if (typeof heroFX !== 'undefined') heroFX.length = 0
  if (typeof projectiles !== 'undefined') projectiles.length = 0
  if (typeof smokePuffs !== 'undefined') smokePuffs.length = 0
  if (typeof sparks !== 'undefined') sparks.length = 0
  if (typeof debris !== 'undefined') debris.length = 0
  if (typeof explosions !== 'undefined') explosions.length = 0
  if (typeof craters !== 'undefined') craters.length = 0
  if (typeof ashPiles !== 'undefined') ashPiles.length = 0
  if (typeof resetWhiteTreeAndDenethor === 'function') resetWhiteTreeAndDenethor()
  if (typeof resetOsgiliathBridge === 'function') resetOsgiliathBridge()
  if (typeof deathFalls !== 'undefined') deathFalls.length = 0
  if (typeof drummerFalls !== 'undefined') drummerFalls.length = 0
  if (typeof mumakMissTexts !== 'undefined') mumakMissTexts.length = 0
  if (typeof resetRagdolls === 'function') resetRagdolls()
  if (typeof resetTrade === 'function') resetTrade()
  if (typeof resetAI === 'function') resetAI()
  if (typeof resetEnhancements === 'function') resetEnhancements()

  // ---- EXPANDED MULTI-LEVEL MINAS TIRITH (1/3 down from top, slightly left of centre!) ----
  base = add(0, MT.x, MT.y - 24)
  const gateP = mtPt(746, 0.56)
  add(1, gateP.x, gateP.y)

  // Spawn starting curved Minas Tirith Ring Wall segments surrounding Levels 1, 2 & 3!
  for (const sl of MT_WALL_SLOTS) {
    if (newMode === 'mordor' ? sl.startSauron : sl.startGondor) placeWallOnSlot(sl, false)
  }
  // Embed starting Gondor Watchtowers DIRECTLY INTO the Minas Tirith walls!
  if (typeof MT_TOWER_SLOTS !== 'undefined') {
    for (const ts of MT_TOWER_SLOTS) {
      if (newMode === 'mordor' ? ts.startSauron : ts.startGondor) placeWallTowerOnSlot(ts, false)
    }
  }
  if (typeof rebuildNavGrid === 'function') rebuildNavGrid()

  // Gondor Masons on Level 1 & Level 2 ready to build City Facilities, Ring Walls & Wall Trebuchets!
  const m1 = mtPt(642, 1.32), m2 = mtPt(642, 1.78), m3 = mtPt(452, 1.44)
  add(16, m1.x, m1.y); add(16, m2.x, m2.y); add(16, m3.x, m3.y)

  // Initial Minas Tirith Royal Garrison on Level 1 Lower Ward
  for (let i = 0; i < 5; i++) {
    const p = mtPt(652, 0.36 + i * 0.10)
    add(17, p.x, p.y)
  }
  for (let i = 0; i < 3; i++) {
    const p = mtPt(676, 0.44 + i * 0.11)
    add(18, p.x, p.y)
  }

  // In 1P Sauron (default): Minas Tirith begins with Barracks, Archery Range & Archers MOUNTED on Level 1 & 2 Walls!
  if (newMode === 'mordor') {
    const bSlot = MT_CITY_SLOTS.find(sl => sl.lvl === 1)
    const aSlot = MT_CITY_SLOTS.find(sl => sl.lvl === 2)
    add(3, bSlot.x, bSlot.y)
    add(4, aSlot.x, aSlot.y)
    const wL1E = wallUnitOnSlot('w1_e'), wL1SE = wallUnitOnSlot('w1_se'), wL2E = wallUnitOnSlot('w2_e')
    for (const [wu, idx] of [[wL1E, 0], [wL1E, 2], [wL1SE, 1], [wL2E, 1]]) {
      const a = add(19, MT.x + 400, MT.y + 200)
      if (wu) mountArcherImmediate(a, wu, idx)
    }
  } else {
    // In 1P Gondor / 2P Battle: start with 2 Gondor Archers on Level 1 & Level 2 ready to mount the walls immediately!
    const a1 = mtPt(638, 0.22), a2 = mtPt(452, 0.25)
    add(19, a1.x, a1.y); add(19, a2.x, a2.y)
  }

  // Supply Stockpiles across the expanded 7200x4000 Pelennor Fields & Osgiliath
  for (const p of CACHE_POINTS) add(8, p[0], p[1])

  const initZoom = (typeof isCompactScreen === 'function' && isCompactScreen()) ? 0.68 : 1
  if (newMode === 'gondor') {
    started = false
    cam = { x: MT.x + 120, y: MT.y + 60 }; zoom = initZoom; sel = [base]
  } else {
    // 1P Sauron (DEFAULT!) or 2P Battle: Sauron crosses the distant River Anduin onto the Ruins of Osgiliath!
    started = true
    const drop1 = { x: 5115, y: 2250 } // Osgiliath Central Quay (West Bank!)
    const drop2 = { x: 4865, y: 2780 } // Osgiliath South Landing (West Bank!)
    eco.mordor.cam = { x: 5150, y: 2380 }; eco.mordor.zoom = initZoom
    eco.gondor.cam = { x: MT.x + 120, y: MT.y + 60 }; eco.gondor.zoom = initZoom; eco.gondor.sel = [base]
    cam = { ...eco.mordor.cam }; zoom = initZoom; sel = []
    if (typeof spawnBargeLanding === 'function') {
      spawnBargeLanding(drop1.x, drop1.y, [22, 22, 23, 23, 23, 23, 23, 24, 24, 24, 25, 25, 25], { watch: false, autoTransform: false, firstMordor: true })
      spawnBargeLanding(drop2.x, drop2.y, [22, 23, 23, 23, 23, 24, 24, 25, 25, 26, 26], { watch: false, autoTransform: false, firstMordor: false })
    }
  }
  applyFactionTheme()
  if (typeof view === 'function' && W) view()
}

function startMatch(newMode, opts) {
  _awaitingStartMenu = false
  ensureGroundPrebakedSync()
  dismissLoader(!opts?.fade)
  cheatPrefix = ''
  if ($('panel')?.open) $('panel').close()
  if (typeof board !== 'undefined' && board?.open) board.close()
  setupBattlefield(newMode)
  if (opts?.midBattle) {
    activateOneRingScenario()
  } else {
    const diffLabel = typeof aiDiffCfg === 'function' ? aiDiffCfg().label + ' AI' : 'Normal AI'
    say(newMode === 'mordor'
      ? '1P Armies of Sauron (' + diffLabel + ') · War Barges crossing the River Anduin into Osgiliath — fortify your War Camp!'
      : newMode === 'gondor'
        ? '1P Gondor & Rohan (' + diffLabel + ') · Build Barracks, Archery Range & Stables across the levels of Minas Tirith!'
        : '2P Human Battle · Sauron vs Gondor · Press Tab to switch commander')
  }
  if (typeof draw === 'function' && W) draw()
}

function applyFactionTheme() {
  const dark = activeSide === 'mordor'
  document.body.classList.toggle('mordor', dark)
  const crest = $('crest')
  if (crest) {
    if (dark) {
      // Burning Eye of Sauron crest
      crest.innerHTML = '<circle cx="50" cy="50" r="46" fill="#180a0b" stroke="#ff7a2e" stroke-width="4"/><path d="M12 50Q50 14 88 50Q50 86 12 50Z" fill="#e84214"/><path d="M24 50Q50 26 76 50Q50 74 24 50Z" fill="#ffb838"/><ellipse cx="50" cy="50" rx="6" ry="22" fill="#140607"/>'
    } else {
      // White Tree of Gondor & Seven Stars crest
      crest.innerHTML = '<circle cx="50" cy="50" r="46" fill="#111d2b" stroke="#d8e3ee" stroke-width="4"/><path d="M50 82V42M50 64Q34 56 26 42M50 64Q66 56 74 42M50 52Q38 42 33 29M50 52Q62 42 67 29M50 42L50 26" stroke="#f0f5fa" stroke-width="3.4" stroke-linecap="round" fill="none"/><g fill="#ffe28a"><circle cx="50" cy="17" r="2.6"/><circle cx="34" cy="21" r="2.2"/><circle cx="66" cy="21" r="2.2"/><circle cx="23" cy="32" r="2.1"/><circle cx="77" cy="32" r="2.1"/></g>'
    }
  }
  if ($('factionSub')) put('factionSub', dark ? 'Armies of Sauron' : 'Gondor & Rohan')
  for (const mId of ['mordor', 'gondor', 'versus']) {
    const el = $('m-' + mId)
    if (el) el.classList.toggle('active', matchMode === mId)
  }
  if ($('versusBar')) $('versusBar').hidden = matchMode !== 'versus' || (typeof MP !== 'undefined' && MP.active)
  cache = ''
}

function switchCommander(targetSide) {
  if ((typeof MP !== 'undefined' && MP.active) || matchMode !== 'versus' || targetSide === activeSide) return
  if (typeof board !== 'undefined' && board?.open) board.close()
  eco[activeSide].cam = { ...cam }; eco[activeSide].zoom = zoom; eco[activeSide].sel = [...sel]
  activeSide = targetSide
  mode = ''; cancelDrag(); setBox(false); tour = null; tracking = null; selectPulse = null; lastClick = { time: 0, id: 0, k: -1, x: 0, y: 0, side: '' }
  cam = { ...eco[activeSide].cam }; zoom = eco[activeSide].zoom
  sel = eco[activeSide].sel.filter(u => u.h > 0 && units.includes(u))
  if (!sel.length) { const hq = factionBase(activeSide); if (hq) sel = [hq] }
  if (pauseOnSwitch && !end) paused = true
  applyFactionTheme()
  view()
  if (typeof draw === 'function' && W) draw()
  if (typeof SFX !== 'undefined') SFX.ui('switch', { side: activeSide })
  say((activeSide === 'mordor' ? 'Player 1 · Armies of Sauron' : 'Player 2 · Gondor & Rohan') + (paused ? ' (Paused)' : ' in command'))
}

function pop(side = activeSide) {
  let n = units.filter(u => unitSide(u) === side && D[u.k][3]).length
  if (side === 'mordor') {
    for (const u of units) if (u.k === 28 && u.cargo?.length) n += u.cargo.length
  }
  return n
}
function queuedCount(side = activeSide) {
  const qGlobal = eco[side].queue.length
  const qBld = units.filter(u => unitSide(u) === side && u.queue).reduce((n, u) => n + u.queue.length, 0)
  return qGlobal + qBld
}
function cap(side = activeSide) {
  const lvl = eco[side].baseLevel || 1
  const lvlBonus = typeof baseLevelCapBonus === 'function' ? baseLevelCapBonus(side, lvl) : (lvl - 1) * (side === 'gondor' ? 28 : 30)
  if (side === 'gondor') {
    const gates = units.filter(u => u.k === 1 && !u.build && u.h > 0).length
    const bar = units.filter(u => u.k === 3 && !u.build && u.h > 0).length
    const arc = units.filter(u => u.k === 4 && !u.build && u.h > 0).length
    const stb = units.filter(u => u.k === 5 && !u.build && u.h > 0).length
    const rohBonus = eco.gondor.rohirrimSummoned ? 200 : 0
    return 54 + gates * 10 + bar * 16 + arc * 12 + stb * 14 + lvlBonus + rohBonus
  }
  const hasCamp = units.some(u => u.k === 10 && !u.build && u.h > 0)
  const hasBarge = units.some(u => u.k === 9 && u.h > 0)
  const pits = units.filter(u => u.k === 12 && !u.build && u.h > 0).length
  const foundries = units.filter(u => u.k === 13 && !u.build && u.h > 0).length
  const forges = units.filter(u => u.k === 15 && !u.build && u.h > 0).length
  const chasms = units.filter(u => u.k === 40 && !u.build && u.h > 0).length
  return (hasCamp ? 84 : hasBarge ? 72 : 56) + pits * 22 + foundries * 18 + forges * 32 + chasms * 18 + lvlBonus
}

function say(v) { $('notice').textContent = v; $('notice').hidden = false; clearTimeout(toast); toast = setTimeout(() => $('notice').hidden = true, 3000) }
function start() { if (!started) { started = true; dispatch(1) } }
function paySide(side, gold, iron, silent = false) {
  if (eco[side].cash < gold || eco[side].metal < iron) {
    if (!silent && side === activeSide) { say('Insufficient Gold or Iron'); if (typeof SFX !== 'undefined') SFX.ui('error', { side }) }
    return false
  }
  eco[side].cash -= gold; eco[side].metal -= iron
  return true
}
function pay(k, side = activeSide, silent = false) { return paySide(side, D[k][6], D[k][7], silent) }

// Enforce Gondor city-building prerequisites before training troop types!
function troopPrereqReason(side, k) {
  if (side === 'gondor') {
    if ((k === 17 || k === 18) && !hasGoodBuilding(3)) return 'Build Gondor Barracks in Minas Tirith first'
    if (k === 19 && !hasGoodBuilding(4)) return 'Build Archery Range in Minas Tirith first'
    if (k === 20 && !hasGoodBuilding(5)) return 'Build Stables of Rohan in Minas Tirith first'
    if (k === 21 && !hasGoodBuilding(6)) return 'Build Siege Workshop in Minas Tirith first'
  } else {
    if ([23, 24, 25].includes(k) && !units.some(u => u.k === 12 && !u.build && u.h > 0)) return 'Build Orc War Pits first'
    if ([26, 27, 28, 29, 45, 46].includes(k) && !units.some(u => u.k === 13 && !u.build && u.h > 0)) return 'Build Siege & Harad Foundry first'
    if (k === 30 && !units.some(u => u.k === 11 && !u.build && u.h > 0)) return 'Build Nazgûl Aerie first'
  }
  return ''
}

function producesUnit(bk, uk) {
  if (bk === 0) return [16, 31, 32, 36].includes(uk)
  if (bk === 3) return [17, 18].includes(uk)
  if (bk === 4) return [19].includes(uk)
  if (bk === 5) return [20].includes(uk)
  if (bk === 6) return [21].includes(uk)
  if (bk === 10) return [22, 34, 35, 41].includes(uk)
  if (bk === 11) return [30].includes(uk)
  if (bk === 12) return [23, 24, 25].includes(uk)
  if (bk === 13) return [26, 27, 28, 29, 45, 46].includes(uk)
  if (bk === 40) return uk === 41
  return false
}

function train(k, source = null, side = activeSide, silent = false) {
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'train', k, srcId: source?.id || 0 })
    return true
  }
  if (k === 33 || k === 42 || k === 43 || k === 44) {
    if (!silent && side === activeSide) say(k === 33 ? 'Aragorn arrives aboard the Black Ships at Citadel Lv 5 & 12:00' : 'Summoned via Ride of the Rohirrim at Citadel Level 4')
    return false
  }
  const pre = troopPrereqReason(side, k)
  if (pre) { if (!silent && side === activeSide) say(pre); return false }
  if (HERO_TYPES.has(k)) {
    const reason = typeof canTrainHero === 'function' ? canTrainHero(side, k) : ''
    if (reason) { if (!silent && side === activeSide) say(reason); return false }
  }
  if (pop(side) + queuedCount(side) >= cap(side)) {
    if (!silent && side === activeSide) {
      say(side === 'gondor' ? 'Build Barracks, Stables, or Gatehouse in Minas Tirith for army cap' : 'Build Orc War Pits, Foundry, or Dark Forge for army cap')
    }
    return false
  }
  // Balrog (41) ALWAYS summons from the Fiery Chasm so it visibly emerges from the lava pit!
  let prod = k === 41 ? mordorChasm() : null
  if (!prod) {
    prod = source && source.queue && producesUnit(source.k, k)
      ? source
      : units.find(u => unitSide(u) === side && !u.build && u.h > 0 && u.queue && producesUnit(u.k, k))
  }
  if (!prod) { if (!silent && side === activeSide) say('Required production building not found'); return false }
  if (!pay(k, side, silent)) return false
  prod.queue.push({ k, left: D[k][8], sourceId: prod.id })
  if (!silent && side === activeSide) { say(D[k][0] + (k === 41 ? ' awakening in the Fiery Chasm...' : ' training...')); if (typeof SFX !== 'undefined') SFX.ui('queue', { side }) }
  return true
}

function spawnFrom(producer, k) {
  const side = unitSide(producer)
  // Special: Balrog (41) ALWAYS physically emerges vertically out of the completed Fiery Chasm (40)!
  if (k === 41) {
    const chasm = producer.k === 40 ? producer : mordorChasm()
    if (chasm) {
      const exitPos = accessible({ x: chasm.x - 36, y: chasm.y + 106 })
      const u = add(41, chasm.x, chasm.y + 6)
      u.facing = 2.72
      u.emerge = {
        start: t, dur: 2.4, prog: 0,
        chasmId: chasm.id, chasmX: chasm.x, chasmY: chasm.y,
        exitX: exitPos.x, exitY: exitPos.y,
        sparkAcc: 0, smokeAcc: 0
      }
      chasm.emergeUntil = t + 2.5
      if (eco[side]?.stats) eco[side].stats.trained++
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'ring', x: chasm.x, y: chasm.y + 10, r: 195, color: '#ff5210', start: t, dur: 1.5 })
        heroFX.push({ type: 'blast', x: chasm.x, y: chasm.y, r: 135, color: '#ff6a18', start: t, dur: 1.3 })
      }
      if (typeof spawnSpark === 'function') {
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * 6.283, spd = 30 + Math.random() * 85
          spawnSpark(chasm.x + (Math.random() - .5) * 46, chasm.y - 12, Math.cos(a) * spd, -65 - Math.random() * 110, 0.55 + Math.random() * .55, 1.8 + Math.random() * 1.4)
        }
      }
      if (side === activeSide) say('The Balrog of Morgoth emerges from the Fiery Chasm!')
      if (typeof SFX !== 'undefined') {
        if (SFX.balrog) SFX.balrog('emerge', chasm.x, chasm.y)
        else SFX.ui('hero_spawn', { side })
      }
      return u
    }
  }
  let pos
  if (producer.k === 0) {
    // Spawn on the Level 4 Summit Court of the Fountain (right beside the Citadel Stairway & Prow!)
    pos = accessible({ x: producer.x + 56, y: producer.y + 42 })
  } else if (side === 'gondor' && typeof mtLevelAt === 'function' && mtLevelAt(producer) >= 1) {
    // Spawn cleanly onto the same Minas Tirith level terrace beside the building!
    const pol = mtPolar(producer)
    pos = accessible(mtPt(pol.r, pol.a + .14))
  } else {
    const offX = side === 'gondor' ? 88 : -102, offY = 70
    pos = isFlying({ k, mountedFellbeast: k === 35 }) ? { x: producer.x + offX, y: producer.y + offY } : accessible({ x: producer.x + offX, y: producer.y + offY })
  }
  const u = add(k, pos.x, pos.y)
  if (isAISide(side) && D[k][3] && !isEngineer(u)) u.aiOrder = 'rally'
  if (eco[side]?.stats) eco[side].stats.trained++
  if (!applyRallyPoint(u, producer) && side === 'mordor') {
    const rx = pos.x - 58 - (u.id % 5) * 24, ry = pos.y + 28 + (u.id % 3) * 24
    u.goal = isFlying(u) ? { x: rx, y: ry } : accessible({ x: rx, y: ry })
  }
  if (isHero(u) && side === activeSide) say(D[k][0] + ' has entered the Battle of Minas Tirith!')
  if (k === 29 && side === activeSide) say('GROND! The Hammer of the Underworld rolls forth!')
  if (k === 28 && side === activeSide) say('Mûmakil deployed! Right-click Mordor infantry onto it to board its howdah!')
  if (k === 45 && side === activeSide) say('Mordor Siege Tower deployed with 15 Orcs aboard! Push against Minas Tirith outer walls to drop the drawbridge!')
  if (typeof SFX !== 'undefined') {
    if (isHero(u)) { SFX.ui('hero_spawn', { side }); if (SFX.voice) SFX.voice(u, 'spawn') }
    else if (k === 29 || k === 45) SFX.grond('horn', u.x, u.y)
    else if (k === 28) SFX.mumakil('trumpet', u.x, u.y)
    else if (k === 30) SFX.nazgul('screech', u.x, u.y)
    else if (k === 20) { SFX.rohan('horn', u.x, u.y); if (SFX.voice) SFX.voice(u, 'spawn') }
    else if (side === activeSide) { SFX.ui('complete', { side }); if (SFX.voice) SFX.voice(u, 'spawn') }
  }
  return u
}

// ---- BUILDING SPAWN / RALLY POINT SYSTEM ----
function getRallyDest(rp) {
  if (!rp) return null
  const tgt = rp.targetId ? _unitMap.get(rp.targetId) : null
  if (tgt && (tgt.h > 0 || tgt.k === 8)) return { x: tgt.x, y: tgt.y, target: tgt }
  return { x: rp.x, y: rp.y, target: null }
}

function setBuildingRally(producers, p, v = null) {
  const list = producers.filter(u => isProducer(u) && !u.build && u.h > 0)
  if (!list.length) return false
  const side = unitSide(list[0])
  const rPt = p._raw || p
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({
      type: 'setRally',
      ids: list.map(u => u.id),
      x: Math.round(p.x), y: Math.round(p.y),
      rx: Math.round(rPt.x), ry: Math.round(rPt.y),
      targetId: v?.id || 0
    })
    mark = { x: p.x, y: p.y, t }
    if (typeof SFX !== 'undefined') SFX.ui('order', { side })
    cache = ''
    return true
  }
  const hasValidTarget = !!(v && v !== list[0] && (v.k === 8 || v.k === 37 || v.k === 28 || v.k === 45 || v.enemy !== list[0].enemy || (!D[v.k][3] && isOwned(v, side))))
  let label = 'ground position'
  for (const b of list) {
    b.rally = {
      x: Math.round(p.x), y: Math.round(p.y),
      rx: Math.round(rPt.x), ry: Math.round(rPt.y),
      targetId: hasValidTarget ? v.id : 0
    }
  }
  if (hasValidTarget) {
    if (v.k === 8) label = 'Supply Stockpile (auto-gather)'
    else if (v.k === 37 && isOwned(v, side)) label = 'Minas Tirith Wall (auto-mount)'
    else if (v.k === 28 && isOwned(v, side)) label = 'Mûmakil howdah (auto-board)'
    else if (v.k === 45 && isOwned(v, side)) label = 'Siege Tower (wall assault)'
    else if (isHostile(list[0], v)) label = D[v.k][0] + ' (auto-attack)'
    else if (!D[v.k][3] && isOwned(v, side)) label = D[v.k][0] + (v.build ? ' (assist build)' : ' (repair / douse)')
  }
  mark = { x: p.x, y: p.y, t }
  if (typeof SFX !== 'undefined' && side === activeSide) SFX.ui('order', { side })
  if (side === activeSide) {
    const srcNm = list.length > 1 ? list.length + ' buildings' : D[list[0].k][0]
    say(srcNm + ' spawn point set → ' + label)
  }
  cache = ''
  return true
}

function clearBuildingRally(producers) {
  const list = producers.filter(u => isProducer(u) && u.h > 0)
  if (!list.length) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'clearRally', ids: list.map(u => u.id) })
    cache = ''
    return true
  }
  for (const b of list) b.rally = null
  if (unitSide(list[0]) === activeSide) {
    say((list.length > 1 ? list.length + ' buildings' : D[list[0].k][0]) + ' spawn point cleared')
  }
  cache = ''
  return true
}

function applyRallyPoint(u, producer) {
  if (!u || !producer?.rally || !D[u.k][3]) return false
  const rp = producer.rally
  const rd = getRallyDest(rp)
  if (!rd) return false
  const tgt = rd.target
  const side = unitSide(u)
  if (tgt && tgt.k === 8 && isEngineer(u)) {
    u.target = tgt; u.goal = null; return true
  }
  if (tgt && tgt.k === 37 && !tgt.build && side === 'gondor' && WALL_MOUNTABLE.has(u.k) && typeof orderMountWall === 'function') {
    const pol = mtPolar({ x: rp.rx ?? rp.x, y: (rp.ry ?? rp.y) + (wallSlotById(tgt.wallSlotId)?.elevTop || 0) })
    const sl = wallSlotById(tgt.wallSlotId)
    const ang = (sl && pol && pol.a >= sl.a0 && pol.a <= sl.a1) ? pol.a : null
    if (orderMountWall([u], tgt, true, ang) > 0) return true
  }
  if (tgt && tgt.k === 28 && isOwned(tgt, 'mordor') && side === 'mordor' && typeof BOARDABLE_TYPES !== 'undefined' && BOARDABLE_TYPES.has(u.k)) {
    if (typeof orderBoardMumakil === 'function' && orderBoardMumakil([u], tgt) > 0) return true
  }
  if (tgt && tgt.k === 45 && tgt.dockedWallId && isOwned(tgt, 'mordor') && side === 'mordor' && WALL_WALKABLE.has(u.k)) {
    if (typeof orderBoardDockedSiegeTower === 'function' && orderBoardDockedSiegeTower([u], tgt) > 0) return true
  }
  if (tgt && isHostile(u, tgt) && !isEngineer(u)) {
    u.target = tgt; u.goal = null; return true
  }
  if (tgt && isEngineer(u) && isOwned(tgt, side) && !D[tgt.k][3]) {
    if (tgt.build || tgt.transform) { assignBuild(u, tgt, false); return true }
    if (tgt.h < maxHp(tgt) || tgt.fireBurn) { u.target = tgt; u.goal = null; return true }
  }
  // Spread spawned units gently around the rally flag so armies fan out cleanly instead of stacking!
  const spreadA = (u.id * 2.39996) % (Math.PI * 2)
  const spreadR = 14 + (u.id % 3) * 14
  const gx = clamp(rd.x + Math.cos(spreadA) * spreadR, 40, MW - 40)
  const gy = clamp(rd.y + Math.sin(spreadA) * spreadR * 0.65, 40, MH - 40)
  u.goal = isFlying(u) ? { x: gx, y: gy } : accessible({ x: gx, y: gy })
  return true
}

function drawRallyPoints() {
  if (!sel.length) return
  const producers = sel.filter(u => isOwned(u, activeSide) && isProducer(u) && !u.build && u.h > 0 && u.rally)
  if (!producers.length && mode !== 'rally') return
  const dark = activeSide === 'mordor'
  const lineCol = dark ? '#ff9852' : '#7ae8ff'
  const flagDark = dark ? '#8a2314' : '#1b4f78'
  const flagLight = dark ? '#ff8b3d' : '#f2f7fc'
  c.save()
  for (let i = 0; i < producers.length; i++) {
    const b = producers[i], rp = b.rally
    const rd = getRallyDest(rp)
    if (!rd) continue
    const bElev = typeof terrainOffset === 'function' ? terrainOffset(b) : 0
    const dElev = typeof terrainOffset === 'function' ? terrainOffset(rd.target || rd) : 0
    const sx = b.x + (b.k === 0 ? 52 : dark ? -62 : 52)
    const sy = b.y + bElev + 18
    const tx = rd.x, ty = rd.y + dElev
    const isTgt = !!rd.target
    const col = isTgt && isHostile(b, rd.target) ? '#ff5844' : isTgt && rd.target.k === 8 ? '#ffd86b' : lineCol

    // Animated dashed rally path line from building doorway to spawn flag
    c.save()
    c.strokeStyle = 'rgba(10,16,22,0.58)'; c.lineWidth = Math.max(3.5, 4.5 / s)
    c.setLineDash([10 / s, 7 / s]); c.lineDashOffset = -t * (26 / s)
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(tx, ty); c.stroke()
    c.strokeStyle = col; c.lineWidth = Math.max(2, 2.3 / s)
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(tx, ty); c.stroke()
    c.restore()

    // Pulsing ground target ring
    const pulse = 0.72 + 0.28 * Math.sin(t * 5.2 + b.id)
    ellipse(tx, ty, 17 * pulse + 4, (17 * pulse + 4) * 0.52, col + '26', col)

    // Crisp waving RTS Rally Banner Flag at the spawn point!
    const poleH = 38 / Math.max(0.55, Math.min(1.4, s))
    const fw = 22 / Math.max(0.55, Math.min(1.4, s))
    const fh = 13 / Math.max(0.55, Math.min(1.4, s))
    const wave = Math.sin(t * 6.5 + b.id) * (fh * 0.22)
    c.save()
    c.translate(tx, ty)
    c.strokeStyle = '#121820'; c.lineWidth = 4 / Math.max(0.55, Math.min(1.4, s))
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -poleH); c.stroke()
    c.strokeStyle = '#e8d4a4'; c.lineWidth = 1.9 / Math.max(0.55, Math.min(1.4, s))
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -poleH); c.stroke()
    // Waving swallowtail pennant
    c.fillStyle = flagDark; c.strokeStyle = col; c.lineWidth = 1.2 / Math.max(0.55, Math.min(1.4, s))
    c.beginPath()
    c.moveTo(0, -poleH)
    c.quadraticCurveTo(fw * 0.5, -poleH + wave, fw, -poleH + fh * 0.14 - wave * 0.5)
    c.lineTo(fw * 0.74, -poleH + fh * 0.5)
    c.lineTo(fw, -poleH + fh * 0.88 - wave * 0.5)
    c.quadraticCurveTo(fw * 0.5, -poleH + fh + wave, 0, -poleH + fh)
    c.closePath(); c.fill(); c.stroke()
    // Emblem star/eye accent
    c.fillStyle = flagLight
    c.beginPath(); c.arc(fw * 0.36, -poleH + fh * 0.5 + wave * 0.3, Math.max(1.8, fh * 0.2), 0, Math.PI * 2); c.fill()
    // Gold finial knob
    c.fillStyle = '#ffe08a'
    c.beginPath(); c.arc(0, -poleH, Math.max(2, 2.5 / Math.max(0.55, Math.min(1.4, s))), 0, Math.PI * 2); c.fill()
    c.restore()
  }
  if (mode === 'rally' && mouse) {
    const rElev = typeof terrainOffset === 'function' ? terrainOffset(mouse) : 0
    ellipse(mouse.x, mouse.y + rElev, 22, 11, lineCol + '30', lineCol)
    c.save(); c.translate(mouse.x, mouse.y + rElev - 30); c.scale(1 / s, 1 / s)
    c.font = 'bold 12px Arial'; c.textAlign = 'center'
    c.fillStyle = '#0f1822e4'; c.fillRect(-86, -12, 172, 22)
    c.fillStyle = '#ffe8a8'; c.fillText('Tap / Click Spawn Point', 0, 3)
    c.restore()
  }
  c.restore()
}

// O(1) pooled spatial hash grid for nearest() enemy scans (eliminates O(N^2) slowdown in 300-650 unit sieges!)
const _NG_CELL = 256, _NG_W = Math.ceil(MW / _NG_CELL), _NG_H = Math.ceil(MH / _NG_CELL), _NG_TOT = _NG_W * _NG_H
const _gridGondor = Array.from({ length: _NG_TOT }, () => [])
const _gridMordor = Array.from({ length: _NG_TOT }, () => [])
const _gridGondorUsed = [], _gridMordorUsed = []
function _ngClear(grid, used) {
  for (let i = 0; i < used.length; i++) grid[used[i]].length = 0
  used.length = 0
}
function _ngPush(grid, used, u) {
  const cx = clamp((u.x / _NG_CELL) | 0, 0, _NG_W - 1), cy = clamp((u.y / _NG_CELL) | 0, 0, _NG_H - 1)
  const idx = cy * _NG_W + cx
  const b = grid[idx]
  if (!b.length) used.push(idx)
  b.push(u)
}

function nearest(u, list, r = Infinity, ignoreMounted = false, skipUnit = null) {
  let best = null, bestD2 = r === Infinity ? Infinity : r * r
  const ux = u.x, uy = u.y
  const grid = list && list._grid
  if (grid && r < 950 && list.length > 24) {
    const x0 = clamp(((ux - r) / _NG_CELL) | 0, 0, _NG_W - 1)
    const x1 = clamp(((ux + r) / _NG_CELL) | 0, 0, _NG_W - 1)
    const y0 = clamp(((uy - r) / _NG_CELL) | 0, 0, _NG_H - 1)
    const y1 = clamp(((uy + r) / _NG_CELL) | 0, 0, _NG_H - 1)
    for (let cy = y0; cy <= y1; cy++) {
      const rowOff = cy * _NG_W
      for (let cx = x0; cx <= x1; cx++) {
        const b = grid[rowOff + cx]
        for (let i = 0; i < b.length; i++) {
          const v = b[i]
          if (v.h <= 0 || v === skipUnit || (ignoreMounted && v.mountedWallId)) continue
          const dx = ux - v.x, dy = uy - v.y, d2 = dx * dx + dy * dy
          if (d2 < bestD2) { best = v; bestD2 = d2 }
        }
      }
    }
    return best
  }
  for (let i = 0; i < list.length; i++) {
    const v = list[i]
    if (v.h <= 0 || v === skipUnit || (ignoreMounted && v.mountedWallId)) continue
    const dx = ux - v.x, dy = uy - v.y, d2 = dx * dx + dy * dy
    if (d2 < bestD2) { best = v; bestD2 = d2 }
  }
  return best
}

function incomeRates(side) {
  const lvl = eco[side].baseLevel || 1
  const hasHQ = side === 'gondor' ? !!citadel() : !!mordorHQ()
  if (!hasHQ) return { cash: 0, metal: 0 }
  return { cash: lvl >= 5 ? 7.8 : lvl === 4 ? 6.6 : lvl === 3 ? 5.2 : lvl === 2 ? 3.5 : 2.3, metal: lvl >= 5 ? 2.4 : lvl === 4 ? 2.0 : lvl === 3 ? 1.5 : lvl === 2 ? .95 : .55 }
}

function tickQueues(dt) {
  for (const b of units) {
    if (b.h <= 0 || b.build || !b.queue?.length) continue
    if ((b.queue[0].left -= dt) <= 0) spawnFrom(b, b.queue.shift().k)
  }
}

function dismountWitchKing(u, srcX, srcY) {
  if (!u || u.k !== 35 || !u.mountedFellbeast) return false
  u.mountedFellbeast = false; u.fellbeastGrounded = false; u.decapitating = false
  u.h = maxHp(u) // Fresh SECOND FULL HEALTH BAR on the ground!
  u.flash = 1
  u.fireBurn = null; u.stun = 0; u.fear = 0; u.ragdoll = null; u.weaponPose = null
  u.mountedWallId = null; u.wallRing = 0; u.wallDescent = null; u.target = null; u.goal = null
  const land = accessible({ x: u.x, y: u.y })
  u.x = land.x; u.y = land.y
  u.dismountAnim = { start: t, dur: 0.58, fromLift: 72 }
  if (typeof spawnDeathFall === 'function') {
    spawnDeathFall({ k: 30, enemy: true, x: u.x, y: u.y - 46, facing: u.facing }, srcX ?? u.x, srcY ?? u.y)
  }
  if (typeof spawnExplosion === 'function') spawnExplosion(u.x, u.y + terrainOffset(u), 72, true)
  if (typeof heroFX !== 'undefined') {
    heroFX.push({ type: 'blast', x: u.x, y: u.y, r: 120, color: '#ff3842', start: t, dur: .75 })
    heroFX.push({ type: 'ring', x: u.x, y: u.y, r: 145, color: '#b44cff', start: t, dur: .62 })
  }
  if (typeof spawnSmokePuff === 'function') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283, sp = 28 + Math.random() * 52
      spawnSmokePuff(u.x + Math.cos(a) * 14, u.y - 10, Math.cos(a) * sp, Math.sin(a) * sp * .5 - 24, 11, 34, 0.95, i % 3 === 0 ? 'warm' : 'dark', 0.68)
    }
  }
  if (typeof SFX !== 'undefined') SFX.nazgul('strike', u.x, u.y)
  cache = ''
  say("The Witch-king's Fellbeast is slain! The Lord of the Nazgûl descends to battle on foot with full health!")
  return true
}

// Compute LOTR tactical damage multipliers & fortification armor!
function dealDamage(attacker, target, rawAmt, options) {
  if (!target || target.h <= 0 || target.k === 8) return 0
  if (isInvulnerable(target)) { target.flash = .45; return 0 } // Spectral Army of the Dead — infinite health!
  // Witch-king of Angmar is completely impervious to Gandalf's attacks!
  if (attacker?.k === 36 && target.k === 35) { target.flash = .28; return 0 }
  let amt = rawAmt
  const ak = attacker?.k ?? -1, tk = target.k
  // Grond (29) deals 4.5x siege damage to The Great Gate & all structures!
  if (ak === 29 && !D[tk][3]) amt *= 4.5
  // Ballistas (21, 27) deal 2.0x vs structures, Mûmakil, Trolls, Grond
  if ((ak === 21 || ak === 27) && (!D[tk][3] || BEAST_TYPES.has(tk) || tk === 29)) amt *= 2.0
  // Wall Trebuchet (38) deals 1.8x siege boulder damage vs Siege/Beasts/Structures (except Grond's forged iron carapace!)
  if (ak === 38 && tk !== 29 && (!D[tk][3] || BEAST_TYPES.has(tk) || SIEGE_TYPES.has(tk))) amt *= 1.8
  if (ak === 46 && !D[tk][3]) amt *= 1.85
  // Pikemen (18, 24) deal 2.2x vs Riders of Rohan (1.4x vs mounted Heroes) & 1.8x vs Mûmakil / Trolls
  if ((ak === 18 || ak === 24) && CAVALRY_TYPES.has(tk)) amt *= HERO_TYPES.has(tk) ? 1.4 : 2.2
  if ((ak === 18 || ak === 24) && BEAST_TYPES.has(tk)) amt *= 1.8
  // Riders of Rohan (20) & Éomer (42) deal 1.35x vs Archers & Siege Ballistas + Lance Charge burst!
  if ((ak === 20 || ak === 42) && (tk === 25 || tk === 27 || tk === 19 || tk === 21)) amt *= 1.35
  if (CAVALRY_TYPES.has(ak) && attacker.chargeReady) { amt *= 1.38; attacker.chargeReady = false }
  // The Nine Nazgûl (summoned by Witch-king's Call the Nine) & Witch-king shatter Gondor Trebuchets in one hit/pass and shred Watchtowers!
  const isNineAttacker = (ak === 30 && !!attacker?.isNineNazgul) || ak === 35
  if (isNineAttacker && tk === 38) amt = Math.max(amt, maxHp(target) + 10)
  else if (isNineAttacker && tk === 2) amt *= 2.4
  // Éowyn (43) — Bane of the Witch-king ("I am no man!"): 1.85x vs Witch-king & 1.55x vs Nazgûl Fellbeasts!
  if (ak === 43 && tk === 35) amt *= 1.85
  if (ak === 43 && tk === 30) amt *= 1.55
  // Gandalf the White (36) deals massive smiting bonus damage vs Nazgûl Fellbeasts (2.5x) & Balrog (2.8x) — Witch-king is impervious!
  if (ak === 36 && tk === 30) amt *= 2.5
  if (ak === 36 && tk === 41) amt *= 2.8
  // Legolas (32) deals 1.65x vs Mûmakil, Trolls & Nazgûl!
  if (ak === 32 && (BEAST_TYPES.has(tk) || tk === 30)) amt *= 1.65
  // Gimli (31) deals 1.5x vs Trolls & Mûmakil, takes 40% less damage
  if (ak === 31 && BEAST_TYPES.has(tk)) amt *= 1.5
  if (tk === 31) amt *= .60
  // Grond massive forged iron-and-hide roof shrugs off arrows (-75%, Legolas -55%) & trebuchet boulders (-62%)!
  if (tk === 29) {
    if (ak === 1 || ak === 2 || ak === 14 || ak === 19 || ak === 25) amt *= .25
    else if (ak === 32) amt *= .45
    else if (ak === 38) amt *= .38
  }
  // The Nine (Witch-king + 8 summoned Ringwraiths) are very resistant to arrows (-85%, Legolas -60%)!
  if (tk === 35 || (tk === 30 && target.isNineNazgul)) {
    if (ak === 1 || ak === 2 || ak === 14 || ak === 19 || ak === 25) amt *= .15
    else if (ak === 32) amt *= .40
  }
  // Minas Tirith Citadel protected by The Great Gate (-75% dmg while any Gate stands!)
  if (tk === 0 && greatGates().length > 0) amt *= .25
  // Mordor War Camp protected by Dark Forge (-50% dmg while any Dark Forge stands!)
  if (tk === 10 && darkForges().length > 0) amt *= .50
  // Pelennor earthwork cover (-35% incoming damage) & Minas Tirith Wall parapet cover (-45% dmg!)
  if (inTrench(target)) amt *= trenchDefence(target)
  if (target.mountedWallId && !attacker?.mountedWallId) amt *= .55
  // Orc Frenzy battle rage: +35% attack strength on enraged Orc Warriors, Pikemen & Archers!
  if (attacker && attacker.frenzyUntil > t && ORC_FRENZY_TYPES.has(ak)) amt *= 1.35
  // Aragorn passive royal shield aura (-18% dmg to nearby Good troops)
  if (!target.enemy && target.k !== 33) {
    const ar = _tickHeroes ? _tickHeroes.aragorn : units.find(h => h.k === 33 && h.h > 0)
    if (ar && ar.h > 0 && dist(ar, target) <= 210) amt *= .82
  }

  if (options?.fatal) amt = target.h
  if (attacker && typeof vetDamageMul === 'function') amt *= vetDamageMul(attacker)
  target.h = Math.max(0, target.h - amt)
  target.flash = 1
  if (typeof recordDamageTelemetry === 'function') recordDamageTelemetry(attacker, target, amt)
  if (target.h > 0 && D[tk][3] && amt > 6 && typeof SFX !== 'undefined' && SFX.voice && Math.random() < (tk === 26 ? 0.36 : 0.22)) {
    SFX.voice(target, 'hurt')
  }
  target._lastHit = { x: attacker?.x ?? target.x, y: attacker?.y ?? target.y, power: (ak === 29 || ak === 28 || ak === 26 || ak === 21 || ak === 27) ? 1.5 : 1.0 }
  if (target.h <= 0 && target.k === 35 && target.mountedFellbeast) {
    dismountWitchKing(target, attacker?.x, attacker?.y)
    return amt
  }
  // Witch-king life-drain on kill
  if (target.h <= 0 && attacker?.k === 35 && attacker.h > 0) {
    attacker.h = Math.min(maxHp(attacker), attacker.h + 45)
  }
  return amt
}

// Reusable zero-GC spatial hash grid for O(N) unit separation!
const _SEP_CELL = 96
const _sepBuckets = new Map()
const _sepPool = []
function _sepClear() {
  for (const arr of _sepBuckets.values()) { arr.length = 0; _sepPool.push(arr) }
  _sepBuckets.clear()
}
function _sepInsert(u) {
  const key = (((u.y / _SEP_CELL) | 0) << 12) | ((u.x / _SEP_CELL) | 0)
  let arr = _sepBuckets.get(key)
  if (!arr) { arr = _sepPool.length ? _sepPool.pop() : []; _sepBuckets.set(key, arr) }
  arr.push(u)
}

function tick(dt) {
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.tickGuest(dt); return }
  if (paused || end) { if (typeof MP !== 'undefined' && MP.isHost()) MP.tickHost(dt); if (typeof SFX !== 'undefined') SFX.tick(dt); return }
  t += dt
  if (typeof resetNavTickBudget === 'function') resetNavTickBudget()
  if (typeof SFX !== 'undefined') SFX.tick(dt)
  for (const side of ['mordor', 'gondor']) {
    if (side === 'mordor' && !started) continue
    const rate = incomeRates(side)
    const aiMul = isAISide(side) && typeof aiDiffCfg === 'function' ? aiDiffCfg().incomeMul : 1
    const dc = dt * rate.cash * aiMul, dm = dt * rate.metal * aiMul
    eco[side].cash += dc
    eco[side].metal += dm
    if (eco[side].stats) { eco[side].stats.goldEarned += dc; eco[side].stats.ironEarned += dm }
  }
  tickTrade(dt)
  if (typeof tickBaseUpgrades === 'function') tickBaseUpgrades(dt)
  if (typeof tickOsgiliathBridge === 'function') tickOsgiliathBridge(dt)
  if (typeof tickGrondTrolls === 'function') tickGrondTrolls(dt)
  if (typeof tickTrollWideSwings === 'function') tickTrollWideSwings(dt)
  if (typeof tickEnhancements === 'function') tickEnhancements(dt)
  tickQueues(dt)
  if (started && matchMode === 'gondor' && wave < 4 && t >= next) dispatch(wave + 1)
  updateLanding()
  if (typeof tickBlackShips === 'function') tickBlackShips()
  tickAir(dt)
  if (typeof tickAI === 'function') tickAI(dt)
  if (typeof tickHeroFX === 'function') tickHeroFX(dt)
  if (typeof tickProjectiles === 'function') tickProjectiles(dt)
  if (typeof tickExplosions === 'function') tickExplosions(dt)
  if (typeof tickBurningUnits === 'function') tickBurningUnits(dt)
  if (typeof tickRagdolls === 'function') tickRagdolls(dt)

  // Single-pass partition + O(1) spatial hash & hero/structure aura cache for this tick!
  const allies = [], foes = [], cachedGates = [], nazgulList = []
  _ngClear(_gridGondor, _gridGondorUsed)
  _ngClear(_gridMordor, _gridMordorUsed)
  let cachedCit = null, hAragorn = null, hGandalf = null, hEomer = null, hGothmog = null, hWitchKing = null
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.h <= 0 || u.k === 8) continue
    if (u.enemy) {
      foes.push(u)
      _ngPush(_gridMordor, _gridMordorUsed, u)
      if (u.k === 34) hGothmog = u
      else if (u.k === 35) { hWitchKing = u; nazgulList.push(u) }
      else if (u.k === 30) nazgulList.push(u)
    } else {
      allies.push(u)
      _ngPush(_gridGondor, _gridGondorUsed, u)
      if (u.k === 0) cachedCit = u
      else if (u.k === 1 && !u.build) cachedGates.push(u)
      else if (u.k === 33) hAragorn = u
      else if (u.k === 36) hGandalf = u
      else if (u.k === 42) hEomer = u
    }
  }
  allies._grid = _gridGondor
  foes._grid = _gridMordor
  _tickHeroes = { aragorn: hAragorn, gandalf: hGandalf, eomer: hEomer, gothmog: hGothmog, witchKing: hWitchKing, nazgul: nazgulList }

  if (typeof tickTransports === 'function') tickTransports(dt, allies)
  if (typeof tickWallMounting === 'function') tickWallMounting()
  if (typeof tickGreatGates === 'function') tickGreatGates(dt)

  const gondorAI = isAISide('gondor'), mordorAI = isAISide('mordor')
  const groups = [allies, foes]
  for (let gi = 0; gi < 2; gi++) {
    const friends = groups[gi], enemies = groups[1 - gi]
    const side = gi === 0 ? 'gondor' : 'mordor'
    const sideAI = gi === 0 ? gondorAI : mordorAI
    for (let ui = 0; ui < friends.length; ui++) {
      const u = friends[ui]
      if (u.h <= 0) continue
      const dk = D[u.k]
      let speed = isMountedWitchKing(u) ? 112 : dk[3], range = isMountedWitchKing(u) ? 155 : dk[4]
      if (u.dismountAnim && t - u.dismountAnim.start >= u.dismountAnim.dur) u.dismountAnim = null
      if ((u.k === 19 || u.k === 25) && inTrench(u)) range += 85
      if (typeof mtRangeBonus === 'function') range += mtRangeBonus(u)
      let rateBoost = typeof heroAuraRate === 'function' ? heroAuraRate(u, friends) : 1
      // Nazgûl Black Breath dread aura slows nearby Good troops' attack rate by 18% (negated by Gandalf the White!)
      if (!u.enemy && nazgulList.length) {
        let shielded = false
        if (hGandalf && hGandalf.h > 0) { const dx = u.x - hGandalf.x, dy = u.y - hGandalf.y; if (dx * dx + dy * dy <= 72900) shielded = true }
        if (!shielded) {
          for (let ni = 0; ni < nazgulList.length; ni++) {
            const nz = nazgulList[ni], dx = u.x - nz.x, dy = u.y - nz.y
            if (dx * dx + dy * dy <= 34225) { rateBoost *= .82; break }
          }
        }
      }
      if (u.rapidUntil > t) rateBoost *= 2.4
      if (u.frenzyUntil > t) { rateBoost *= 1.35; speed *= 1.28 }
      u.cd -= dt * rateBoost
      if (u.powerCd > 0) u.powerCd = Math.max(0, u.powerCd - dt)
      if (u.chargeCd > 0) u.chargeCd = Math.max(0, u.chargeCd - dt)
      if (u.surge > 0) u.surge = Math.max(0, u.surge - dt)
      if (u.stun > 0) u.stun = Math.max(0, u.stun - dt)
      if (u.fear > 0) u.fear = Math.max(0, u.fear - dt)
      u.flash = Math.max(0, u.flash - dt * 5)
      u.moving = false
      u.repairing = null
      if (u.enemy && !started) continue
      if (u.build || u.transform) continue
      if (u.emerge) {
        const em = u.emerge
        em.prog = clamp((t - em.start) / em.dur, 0, 1)
        em.sparkAcc = (em.sparkAcc || 0) + dt
        em.smokeAcc = (em.smokeAcc || 0) + dt
        if (em.sparkAcc >= 0.045 && typeof spawnSpark === 'function') {
          em.sparkAcc = 0
          spawnSpark(em.chasmX + (Math.random() - .5) * 64, em.chasmY - 6, (Math.random() - .5) * 70, -70 - Math.random() * 110, 0.45 + Math.random() * .4, 1.8)
        }
        if (em.smokeAcc >= 0.09 && typeof spawnSmokePuff === 'function') {
          em.smokeAcc = 0
          spawnSmokePuff(em.chasmX + (Math.random() - .5) * 54, em.chasmY - 12, -10 + (Math.random() - .5) * 24, -36 - Math.random() * 34, 12, 38, 0.95, Math.random() < .45 ? 'warm' : 'dark', 0.60)
        }
        if (em.prog < 0.72) {
          u.x = em.chasmX; u.y = em.chasmY + 6; u.facing = 2.72
        } else if (em.prog < 1) {
          const sf = (em.prog - 0.72) / 0.28
          u.x = em.chasmX + (em.exitX - em.chasmX) * sf
          u.y = (em.chasmY + 6) + (em.exitY - (em.chasmY + 6)) * sf
          u.facing = Math.atan2(em.exitY - (em.chasmY + 6), em.exitX - em.chasmX)
          u.moving = true
          u.stride = (u.stride || 0) + dt * D[u.k][3] * 1.15
        } else {
          u.x = em.exitX; u.y = em.exitY; u.emerge = null; u.moving = false
        }
        continue
      }
      if (u.fireBurn && !u.fireBurn.isBuilding) speed *= (u.fireBurn.lethal === false ? .86 : .45)
      if (u.stun > 0 || u.boardTarget) { u.weaponPose = null; u.shieldGuard = null; continue }
      if (shieldIsBraced(u, t)) {
        const bearing = u.shieldGuard.bearing
        turn(u, {x: u.x + Math.cos(bearing), y: u.y + Math.sin(bearing)}, dt)
        continue
      }
      if (u.surge > 0) speed *= 1.42
      if (u.k === 28 && u.mumakCharge && typeof tickMumakilCharge === 'function' && tickMumakilCharge(u, dt, enemies)) continue
      if (u.k === 28 && u.mumakRampage && typeof tickMumakilRampage === 'function' && tickMumakilRampage(u, dt)) continue
      if (u.k === 26 && u.grondId && typeof _unitMap !== 'undefined') {
        const gr = _unitMap.get(u.grondId)
        if (gr && gr.h > 0 && gr.k === 29 && gr.enemy === u.enemy) continue
        else { u.grondId = null; u.grondSlot = null }
      }
      if (u.k === 26 && u.wideSwingPose) continue
      if (u.k === 26 && u.grondApproachId) {
        const gr = _unitMap.get(u.grondApproachId)
        if (gr && gr.h > 0 && gr.k === 29 && gr.enemy === u.enemy) {
          if (dist(u, gr) <= 98) {
            if (attachSingleTrollToGrond(u, gr)) { u.grondApproachId = null; continue }
          } else {
            terrainMove(u, gr, speed * 1.15, dt, false)
            continue
          }
        } else { u.grondApproachId = null }
      }
      if (u.k === 29 && typeof grondAttachedCount === 'function') {
        const nt = grondAttachedCount(u)
        if (nt > 0) speed *= (1 + 0.20 * nt)
      }
      if (isHero(u) && typeof tickHeroPassive === 'function') tickHeroPassive(u, dt, friends, enemies)
      if (isEngineer(u) && approachSite(u, dt)) continue
      if (u.target?.h <= 0) u.target = null
      if (!speed && range && u.target && dist(u, u.target) > range + D[u.target.k][1] * .44) u.target = null

      // Ground melee units cannot directly melee troops perched atop an intact stone wall —
      // EXCEPT troops already ON THE SAME WALL RING who clash freely in melee across the wide battlements!
      const noMounted = !isFlying(u) && range < 110 && !u.mountedWallId
      if (u.target && noMounted && u.target.mountedWallId) u.target = null
      if (u.target && u.mountedWallId && range < 110 && u.target.mountedWallId && u.target.wallRing !== u.wallRing) u.target = null

      let target = null
      if (u.mountedWallId && u.wallDescent) {
        // Explicitly descending interior wall stairs onto the city streets — do not get stuck fighting on the parapet!
        target = null
      } else if (u.mountedWallId && range < 110) {
        // Melee troops on a wall prioritize hostiles standing ON THE SAME WALL RING!
        if (u.target && u.target.h > 0 && u.target.mountedWallId && u.target.wallRing === u.wallRing) {
          target = u.target
        } else if (!u.wallDescent) {
          let bestFoe = null, bd2 = (u.enemy ? 360 : 280) ** 2
          for (let ei = 0; ei < enemies.length; ei++) {
            const v = enemies[ei]
            if (v.h <= 0 || !v.mountedWallId || v.wallRing !== u.wallRing) continue
            const dx = u.x - v.x, dy = u.y - v.y, d2 = dx * dx + dy * dy
            if (d2 < bd2) { bd2 = d2; bestFoe = v }
          }
          target = bestFoe
        }
        // Mordor wall invaders automatically march to the nearest interior stone staircase & pour down onto the streets once nearby wall defenders fall!
        if (u.enemy && !target && !u.wallDescent && !u.wallGoalAngle && !u._playerWallOrder && started) {
          startWallDescent(u, null, null)
        }
      } else {
        target = u.target || (!u.goal && range && nearest(u, enemies, sideAI ? (u.k === 38 || u.k === 11 ? range + 80 : 420) : Math.max(range + 45, 220), noMounted))
      }
      let dest = u.mountedWallId ? null : u.goal

      // AI combat steering — strictly honors coordinated rally/march/defend/assault orders from ai.js (no solo suicide trickling!)
      if (sideAI && !isEngineer(u) && speed && !u.mountedWallId) {
        const order = u.aiOrder || 'rally'
        if (order === 'rally' || order === 'march') {
          const selfR = Math.max(range + 65, 250)
          const local = (u.target && u.target.h > 0 && dist(u, u.target) <= selfR + 80) ? u.target : nearest(u, enemies, selfR, noMounted)
          if (local && u.k !== 45) {
            target = local
            dest = null
          } else {
            target = null
            dest = u.goal
          }
        } else if (order === 'defend') {
          const defR = Math.max(range + 180, 520)
          const nearDef = (u.target && u.target.h > 0) ? u.target : nearest(u, enemies, defR, noMounted)
          target = nearDef || null
          dest = target ? null : u.goal
        } else if (side === 'mordor') {
          if (u.k === 45) {
            if (!u.dockedWallId && !u.siegeTargetWallId && !u.goal && typeof orderSiegeTowerNearestWall === 'function') {
              orderSiegeTowerNearestWall(u, true)
            }
            dest = u.goal
          } else {
            const objective = (cachedGates.length ? nearest(u, cachedGates) : null) || cachedCit
            if (objective) {
              const skipBase = objective !== base
              const nearby = nearest(u, enemies, Math.max(range + 75, 290), noMounted, skipBase ? base : null)
              const reachBonus = !D[objective.k][3] ? D[objective.k][1] * .36 : 0
              const objDist = dist(u, objective)
              const inReach = objDist <= range + reachBonus
              target = (u.k === 29 && objDist < 620) ? objective : (u.target && u.target.h > 0 ? u.target : (inReach ? objective : nearby))
              dest = target ? null : u.goal || objective
            }
          }
        } else {
          const nearby = nearest(u, enemies, Math.max(range + 160, 480), noMounted)
          if (nearby && !u.goal) target = nearby
          else if (u.target && u.target.h > 0) target = u.target
          dest = target ? null : u.goal
        }
      }

      let engaging = false
      // Idle Gondor Masons & Orc Pioneers automatically rush to put out fires & repair nearby friendly buildings/HQs!
      if (isEngineer(u) && !target && !dest && !u.jobs?.length && !u.boardTarget && typeof findNearestRepairTarget === 'function') {
        const autoRep = findNearestRepairTarget(u, 440)
        if (autoRep) { u.target = autoRep; target = autoRep }
      }
      if (target) {
        turn(u, target, dt)
        const d = dist(u, target)
        const tgtRadius = !D[target.k][3] ? D[target.k][1] * .38 : D[target.k][1] * .24
        if (isEngineer(u)) {
          if (target.k === 8) {
            if (d < 56 + D[target.k][1] * .28) collectIron(u, target, dt)
            else dest = target
          } else if (target.k === 9 && u.k === 22 && !target.transform) {
            if (d < 56 + D[target.k][1] * .28) {
              const nextK = nextBargeTarget()
              if (nextK && startTransform(target, nextK, u)) continue
            } else dest = target
          } else if (!D[target.k][3] && target.enemy === u.enemy && !target.build) {
            if (target.h >= maxHp(target) && !target.fireBurn) {
              u.target = null; u._repairPt = null; dest = null
            } else {
              const wp = typeof repairWorkPoint === 'function' ? repairWorkPoint(target, u) : target
              if (typeof canEngineerReachSite === 'function' ? canEngineerReachSite(u, target, wp) : d < 72 + D[target.k][1] * .34) {
                if (typeof performEngineerRepair === 'function') performEngineerRepair(u, target, side, dt)
                dest = null
              } else {
                dest = wp
              }
            }
          } else if (d >= 56 + D[target.k][1] * .28) {
            dest = target
          }
        } else if (range && (isSwordDuel(u, target) ? withinSwordReach(u, target) : d <= range + tgtRadius)) {
          engaging = started
          if (engaging) {
            attackInRange(u, target, friends, enemies, rateBoost)
            if ((u.weaponPose && !u.weaponPose.released) || isSwordDuel(u, target)) dest = null
          }
        } else if (u.mountedWallId && range < 110 && target.mountedWallId && target.wallRing === u.wallRing && target.wallAngle != null) {
          // March smoothly along the wide battlements to engage enemy wall defenders/boarders sword-to-sword!
          if (typeof mtCanWalkParapet === 'function' && mtCanWalkParapet(u.wallRing, u.wallAngle, target.wallAngle)) {
            u.wallGoalAngle = target.wallAngle
            u.wallGoalLane = target.wallLane ?? 0
          }
        } else if (range && speed && !u.mountedWallId) {
          dest = isSwordDuel(u, target) && d < 65 ? swordApproach(u, target) : target
          if (u.k === 20 && d > 130) u.chargeReady = true
        }
      }
      if (!engaging && u.weaponPose && !u.weaponPose.released) u.weaponPose = null
      if (dest && speed && !u.mountedWallId) terrainMove(u, dest, speed, dt, !!target)
      else if (u.k === 39 && u._moveRamp) u._moveRamp = Math.max(0, u._moveRamp - dt * 4.5)
    }
  }

  // O(N) Spatial-Hash Unit Separation (zero allocations, skips flying/wall-mounted mismatches!)
  _sepClear()
  const mobileList = []
  for (let i = 0; i < units.length; i++) {
    const a = units[i]
    if (!D[a.k][3] || a.h <= 0 || a.mountedWallId || a.ragdoll || a.emerge) continue
    mobileList.push(a)
    _sepInsert(a)
  }
  const canSep = (px, py) => openGround[tileXY(px, py)] && !(typeof mtInGateFlankSolid === 'function' && mtInGateFlankSolid(px, py))
  const sepNudge = (u, vx, vy, fly, slidePerp) => {
    const nx = clamp(u.x + vx, 20, MW - 20), ny = clamp(u.y + vy, 20, MH - 20)
    if (fly || canSep(nx, ny)) { u.x = nx; u.y = ny; return true }
    if (Math.abs(vx) > 0.02 && canSep(nx, u.y)) { u.x = nx; return true }
    if (Math.abs(vy) > 0.02 && canSep(u.x, ny)) { u.y = ny; return true }
    if (slidePerp) {
      const px1 = clamp(u.x - vy, 20, MW - 20), py1 = clamp(u.y + vx, 20, MH - 20)
      if (canSep(px1, py1)) { u.x = px1; u.y = py1; return true }
      const px2 = clamp(u.x + vy, 20, MW - 20), py2 = clamp(u.y - vx, 20, MH - 20)
      if (canSep(px2, py2)) { u.x = px2; u.y = py2; return true }
    }
    return false
  }
  for (let i = 0; i < mobileList.length; i++) {
    const a = mobileList[i]
    const cx = (a.x / _SEP_CELL) | 0, cy = (a.y / _SEP_CELL) | 0
    const aFly = isFlying(a), aW = D[a.k][1]
    for (let oy = -1; oy <= 1; oy++) {
      const ny = cy + oy; if (ny < 0) continue
      const rowKey = ny << 12
      for (let ox = -1; ox <= 1; ox++) {
        const nx = cx + ox; if (nx < 0) continue
        const bucket = _sepBuckets.get(rowKey | nx)
        if (!bucket) continue
        for (let j = 0; j < bucket.length; j++) {
          const b = bucket[j]
          if (b.id <= a.id) continue
          if (aFly !== isFlying(b)) continue
          if (a.enemy !== b.enemy && !aFly) continue
          if ((a.k === 29 && b.grondId === a.id) || (b.k === 29 && a.grondId === b.id)) continue
          const bW = D[b.k][1]
          const anyMov = a.moving || b.moving
          const scaleR = anyMov ? (aW < 55 && bW < 55 ? .24 : .30) : .34
          const r = Math.min(82, (aW + bW) * scaleR)
          const dx = a.x - b.x || .01, dy = a.y - b.y
          const d2 = dx * dx + dy * dy
          if (d2 < r * r) {
            const d = Math.sqrt(d2)
            const stiff = (a.moving && b.moving) ? .18 : anyMov ? .26 : .38
            const push = (r - d) * stiff
            const ux = dx / d, uy = dy / d
            const aLocked = (a.k === 45 && !!a.dockedWallId) || (a.k === 26 && !!a.grondId)
            const bLocked = (b.k === 45 && !!b.dockedWallId) || (b.k === 26 && !!b.grondId)
            const aIdle = !a.moving && !a.workSite && !a.target
            const bIdle = !b.moving && !b.workSite && !b.target
            let wa = 1, wb = 1
            if (a.moving && bIdle) { wa = isEngineer(a) ? .16 : .26; wb = 1.65 }
            else if (b.moving && aIdle) { wb = isEngineer(b) ? .16 : .26; wa = 1.65 }
            const pa = a.moving ? Math.min(push * wa, .55) : push * wa
            const pb = b.moving ? Math.min(push * wb, .55) : push * wb
            if (!aLocked) sepNudge(a, ux * pa, uy * pa, aFly, aIdle && b.moving)
            if (!bLocked) sepNudge(b, -ux * pb, -uy * pb, aFly, bIdle && a.moving)
          }
        }
      }
    }
    a.x = clamp(a.x, 16, MW - 16); a.y = clamp(a.y, 16, MH - 16)
  }

  for (let i = 0; i < units.length; i++) { const u = units[i]; if (D[u.k][3] && u.h > 0) terrainUpdate(u, dt) }
  for (let i = 0; i < units.length; i++) { const u = units[i]; if (u.salvage && u.salvage.tick !== t) u.salvage = null }
  updateConstruction(dt)

  let wallCollapsed = false
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.h <= 0 && u.k !== 8 && !u._countedDead && !u._boarded) {
      if (u.k === 35 && u.mountedFellbeast && dismountWitchKing(u, u._lastHit?.x, u._lastHit?.y)) continue
      if (u.k === 35 && typeof dismissTheNine === 'function') dismissTheNine()
      u._countedDead = true
      if (u.k === 28 && u.cargo?.length && typeof deployMumakilCargo === 'function') {
        deployMumakilCargo(u, true)
      }
      if (u.k === 26 && u.grondId) detachTrollFromGrond(u)
      if (u.k === 29 && u.grondTrolls?.length) releaseGrondTrolls(u)
      if (u.k === 45 && typeof deploySiegeTowerWreck === 'function') {
        deploySiegeTowerWreck(u)
      }
      if (u.k === 1 && !u.archSlotId) wallCollapsed = true
      if (u.k === 37) {
        wallCollapsed = true
        dismountWallArchers(u, 15)
        for (let ti = 0; ti < units.length; ti++) {
          const tr = units[ti]
          if (tr.k === 38 && tr.trebWallSlotId === u.wallSlotId && tr.h > 0) tr.h = 0
        }
      }
      recordUnitDestroyed(u)
      if (typeof SFX !== 'undefined' && SFX.death) SFX.death(u, u.x, u.y)
      if (!u._burnedToAsh) {
        if (!u._ragdolled) {
          if (u.ragdoll && typeof spawnRagdollFromUnit === 'function') {
            spawnRagdollFromUnit(u)
          } else if (typeof spawnDeathFall === 'function') {
            const src = u._lastHit
            spawnDeathFall(u, src?.x ?? u.x, src?.y ?? u.y)
          }
        }
        if (!D[u.k][3] || u.k === 28 || u.k === 29 || u.k === 26 || u.k === 21 || u.k === 27 || u.k === 41 || u.k === 45 || u.k === 46) {
          spawnExplosion(u.x, u.y + terrainOffset(u), clamp(D[u.k][1] * .55, 36, 130), u.k === 29 || u.k === 41 || u.enemy)
        }
      }
    }
  }
  let writeIdx = 0
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.h > 0) units[writeIdx++] = u
    else _unitMap.delete(u.id)
  }
  units.length = writeIdx
  if (wallCollapsed && typeof rebuildNavGrid === 'function') rebuildNavGrid()
  sel = sel.filter(u => u.h > 0)
  let tw = 0; for (let i = 0; i < tracks.length; i++) if (t - tracks[i].time < tracks[i].life) tracks[tw++] = tracks[i]
  tracks.length = tw
  let sw = 0; for (let i = 0; i < shots.length; i++) if ((shots[i].life -= dt) > 0) shots[sw++] = shots[i]
  shots.length = sw

  // Victory & Defeat checks
  const ctAlive = units.some(u => u.k === 0 && u.h > 0)
  const mordorAlive = units.some(u => u.enemy && u.h > 0)
  const mordorStruct = units.some(u => u.enemy && [9, 10, 11, 12, 13, 40].includes(u.k) && u.h > 0)
  if (matchMode === 'mordor') {
    if (!ctAlive) end = 'Minas Tirith has fallen · Victory for Sauron!'
    else if (!landings.length && !mordorStruct && !units.some(u => u.k === 22 && u.h > 0)) end = 'The Siege of Mordor is broken'
  } else if (matchMode === 'gondor') {
    if (!ctAlive) end = 'Minas Tirith has fallen'
    else if (wave >= 4 && !landings.length && !mordorAlive) end = 'Pelennor Fields Saved · Victory for Gondor!'
  } else if (matchMode === 'versus') {
    if (!ctAlive) end = 'Player 1 · Armies of Sauron win!'
    else if (!landings.length && !mordorStruct && !units.some(u => u.k === 22 && u.h > 0)) end = 'Player 2 · Gondor & Rohan win!'
  }
  if (end) {
    if (typeof SFX !== 'undefined') {
      const won = matchMode === 'mordor' ? end.includes('Victory for Sauron') : matchMode === 'gondor' ? end.includes('Victory for Gondor') : true
      SFX.ui(won ? 'victory' : 'defeat')
    }
    if (typeof MP !== 'undefined' && MP.isHost()) MP.tickHost(dt)
    panel()
    return
  }
  if (typeof MP !== 'undefined' && MP.isHost()) MP.tickHost(dt)
}

// The contact beat is shared by the simulation and the authored 24-pose weapon clips.
const swordCycle = { duration: .72, contact: 14 / 23 }
const pikeCycle = { duration: .80, contact: 14 / 23 }
const bowCycle = { duration: .90, contact: 16.5 / 23 }
const weaponCycles = new Map([[39,{duration:1.2,contact:.56}],[41,{duration:1.05,contact:.54}],[26,{duration:.78,contact:.54}],[29,{duration:1.05,contact:.50}],[31,{duration:1.14,contact:.30}],[17,swordCycle],[23,swordCycle],[33,swordCycle],
  [18,pikeCycle],[24,pikeCycle],[19,bowCycle],[25,bowCycle],[32,{...bowCycle,duration:.64}]])

function attackInRange(u, target, friends, enemies, rate) {
  const cycle = weaponCycles.get(u.k)
  const strike = isHero(u) ? heroAttack : performUnitAttack
  if ((u.k === 21 || u.k === 27) && target) {
    const aimDiff = Math.atan2(target.y - u.y, target.x - u.x) - u.facing
    if (Math.abs(Math.atan2(Math.sin(aimDiff), Math.cos(aimDiff))) > 0.36) return
  }
  if (!cycle) { if (u.cd <= 0) strike(u, target, friends, enemies); return }
  const duel = isSwordDuel(u, target)
  if (swordDefending(u, t) || (duel && !facesSwordsman(u, target))) return
  if (u.cd > 0) return
  let pose = u.weaponPose
  if (!pose || pose.released || pose.target !== target) {
    if (shieldIsBraced(u, t)) return
    const reply = u.duelReaction
    const counter = duel && reply?.kind === 'parry' && reply.against === target.id && t < reply.start + .65
    const duration = cycle.duration / rate
    u.weaponPose = { start: counter ? t - duration * swordGuardPhase : t, duration, target, released: false, counter }
    if (u.duelReaction) u.duelReaction = null
    return
  }
  const phase = (t - pose.start) / pose.duration
  if (phase < cycle.contact) {
    if (duel && !pose.counter && phase >= .22) prepareSwordParry(u, target, pose)
    return
  }
  const parried = duel && resolveSwordParry(u, target)
  pose.released = true
  pose.target = null
  if (parried) { u.cd = .92; u.weaponPose = null }
  else strike(u, target, friends, enemies)
  // The preparation is part of the existing attack period.
  const windup = t - pose.start - (pose.counter ? pose.duration * swordGuardPhase : 0)
  u.cd = Math.max(0, u.cd - windup * rate)
}

function looseArrow(u, target, damage, color, flaming, duration) {
  const w = D[u.k][1], h = w * art[u.k].height / (art[u.k].width || 1)
  const sign = Math.cos(u.facing) < 0 ? -1 : 1
  const gripX = u.k === 32 ? .42 : .36
  const gripY = u.k === 32 ? .16 : .36
  const shot = {
    kind: 'arrow', from: { x: u.x + sign * w * gripX, y: u.y + terrainOffset(u) + h * (gripY - .74) },
    to: { x: target.x, y: target.y + terrainOffset(target) - (isFlying(target) ? 74 : 14) },
    color, flaming, dur: duration
  }
  const shieldMatch = (u.k === 25 && target.k === 17) || ((u.k === 19 || u.k === 32) && target.k === 23)
  if (shieldMatch && isHostile(u, target)) return shootGuardableArrow(u, target, damage, shot)
  shot.onImpact = () => { if (target.h > 0 && units.includes(target)) dealDamage(u, target, damage) }
  spawnProjectile(shot)
}

function performUnitAttack(u, target, friends, enemies) {
  const k = u.k, dmg = D[k][5] * (typeof heroAuraDamage === 'function' ? heroAuraDamage(u, friends) : 1)
  u.swingTime = t
  if (k === 11) {
    // NAZGÛL AERIE (DARK SPIRE): Searing crimson-gold Eye-Fire Beam from the obsidian crown!
    u.cd = 1.45
    u.beamUntil = t + .68
    const w = D[11][1], h = w * (art[11].naturalHeight || 480) / (art[11].naturalWidth || 215)
    const ax = u.x - w * .004
    const ay = u.y + terrainOffset(u) - h * .586
    const ty = target.y + terrainOffset(target) - (isFlying(target) ? 74 : !D[target.k][3] ? 26 : 16)
    dealDamage(u, target, dmg)
    if (D[target.k][3] && target.h > 0 && typeof igniteByBeam === 'function') {
      igniteByBeam(u, target, true)
    }
    // Scorching radiant splash around the beam's impact point
    for (let ei = 0; ei < enemies.length; ei++) {
      const e = enemies[ei]
      if (e !== target && e.h > 0 && dist(e, target) <= 52) {
        dealDamage(u, e, dmg * .42)
        if (D[e.k][3] && e.h > 0 && typeof igniteByBeam === 'function') igniteByBeam(u, e, false)
      }
    }
    if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'aerieBeam', ax, ay, bx: target.x, by: ty, targetId: target.id, r: 52, start: t, dur: .68 })
    }
    if (typeof spawnSpark === 'function') {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2, spd = 35 + Math.random() * 85
        spawnSpark(target.x, ty, Math.cos(a) * spd, Math.sin(a) * spd * .5 - 48, .32 + Math.random() * .28, 1.6)
      }
    }
    if (typeof spawnSmokePuff === 'function') {
      spawnSmokePuff(target.x, ty + 4, (Math.random() - .5) * 18, -26, 7, 22, .62, 'warm', .52)
    }
    if (typeof SFX !== 'undefined' && typeof SFX.aerieBeam === 'function') SFX.aerieBeam(u.x, u.y)
  } else if (k === 19 || k === 25 || k === 1 || k === 2 || k === 14) {
    // Archers & Watchtowers: crisp arced arrows / flaming shots from exact elevated parapet height!
    u.cd = k === 2 || k === 14 ? .82 : k === 1 ? .95 : 1.02
    const flaming = k === 2 || k === 14 || k === 1 || u.rapidUntil > t
    const duration = clamp(dist(u, target) / 540, .22, .66)
    if (k === 19 || k === 25) {
      looseArrow(u, target, dmg, u.enemy ? '#ff7a30' : '#ffe39a', flaming, duration)
    } else {
      dealDamage(u, target, dmg)
      spawnProjectile({ kind: 'arrow', from: { x: u.x, y: u.y + terrainOffset(u) - D[k][1] * .62 },
        to: { x: target.x, y: target.y + terrainOffset(target) - (isFlying(target) ? 74 : 14) },
        color: u.enemy ? '#ff7a30' : '#ffe39a', flaming, dur: duration })
    }
    if (typeof SFX !== 'undefined') SFX.bow(u.x, u.y, flaming)
  } else if (k === 38) {
    // MINAS TIRITH WALL TREBUCHET: colossal high-arc 3D tumbling limestone boulder with realistic siege scatter!
    // Accurate against huge siege engines, monsters & buildings, noticeably inaccurate against small nimble troops.
    u.cd = 3.2
    const fy = u.y + terrainOffset(u) - 52
    const shotDist = dist(u, target)
    const dur = clamp(shotDist / 430, .58, 1.24)
    const tk = target.k
    const isHugeTarget = !D[tk][3] || tk === 28 || tk === 29 || tk === 41
    const isMediumTarget = !isHugeTarget && (tk === 26 || tk === 27 || tk === 21 || tk === 39 || tk === 20)
    // Only subtle lead on slow huge targets; small/fast units aren't sniper-tracked during long boulder flight
    const lead = (target.moving && D[tk][3] && !isFlying(target))
      ? Math.min(isHugeTarget ? 28 : 14, D[tk][3] * dur * (isHugeTarget ? 0.34 : 0.14))
      : 0
    // Target-size & range-scaled 2D Gaussian-like ballistic dispersion (independent X/Y Irwin-Hall bell curves):
    // Huge siege/buildings (~34px avg error -> ~90% direct), medium trolls/cav (~63px), small infantry (~72-94px -> misses often!)
    const rangeMul = clamp(0.75 + (shotDist / 580) * 0.45, 0.78, 1.32)
    const baseSpread = isHugeTarget ? 42 : isMediumTarget ? 76 : 115
    const movePenalty = (target.moving && D[tk][3]) ? (isHugeTarget ? 12 : isMediumTarget ? 24 : 35) : 0
    const spread = (baseSpread + movePenalty) * rangeMul
    const scatterX = ((Math.random() + Math.random() + Math.random()) - 1.5) * spread
    const scatterY = ((Math.random() + Math.random() + Math.random()) - 1.5) * spread * .84
    const impWx = clamp(target.x + Math.cos(target.facing || 0) * lead + scatterX, 40, MW - 40)
    const impWy = clamp(target.y + Math.sin(target.facing || 0) * lead + scatterY, 40, MH - 40)
    const impVisY = impWy + terrainOffset(target) - (isFlying(target) ? 70 : 6)
    // Subtle launch smoke & sparks whipping off the sling release!
    if (typeof spawnSmokePuff === 'function') {
      spawnSmokePuff(u.x, fy, (impWx - u.x) * 0.04, -22, 6, 16, 0.42, 'warm', 0.55)
      spawnSmokePuff(u.x, fy + 4, (impWx - u.x) * 0.02, -16, 7, 20, 0.55, 'grey', 0.42)
    }
    spawnProjectile({
      kind: 'boulder',
      from: { x: u.x, y: fy },
      to: { x: impWx, y: impVisY },
      fromGroundY: u.y + terrainOffset(u) + 8,
      toGroundY: impWy + terrainOffset(target) + 6,
      color: '#ff9632',
      flaming: true,
      dur,
      onImpact() {
        if (typeof spawnBoulderImpact === 'function') spawnBoulderImpact(impWx, impVisY, 60)
        else spawnExplosion(impWx, impVisY, 60, true)
        const impPt = { x: impWx, y: impWy }
        // Honest physical impact & smooth radial splash falloff (no magical 130px homing direct hits!)
        for (let ei = 0; ei < units.length; ei++) {
          const e = units[ei]
          if (e.h <= 0 || !isHostile(u, e)) continue
          const dImp = dist(e, impPt)
          const bodyR = clamp(D[e.k][1] * 0.24, 9, 38)
          const directR = 20 + bodyR
          const splashR = 82 + bodyR * 0.45
          if (dImp > splashR) continue
          const isDirect = dImp <= directR
          let mult = 1.0
          if (!isDirect) {
            const frac = clamp((dImp - directR) / Math.max(1, splashR - directR), 0, 1)
            // Smooth quadratic falloff from 0.62 near crater rim down to 0.14 at outer shockwave edge
            mult = 0.14 + 0.48 * (1 - frac) * (1 - frac)
          }
          dealDamage(u, e, dmg * mult)
          if (typeof launchUnitRagdoll === 'function') {
            launchUnitRagdoll(e, { kind: 'boulder', srcX: impWx, srcY: impWy, direct: isDirect, dist: dImp, radius: splashR })
          }
        }
      }
    })
    if (typeof SFX !== 'undefined') SFX.trebuchet(u.x, u.y)
  } else if (k === 46) {
    // MORDOR SIEGE CATAPULT: flaming volcanic boulder with poor accuracy vs small troops & fast cavalry (horsemen),
    // short-lived fire ignition on troops, and structural fire ignition on buildings after multiple hits!
    u.cd = 4.1
    u.catapultFireStart = t
    const fx = u.x + (Math.cos(u.facing || 0) > 0 ? 12 : -12)
    const fy = u.y + terrainOffset(u) - 46
    const shotDist = dist(u, target)
    const dur = clamp(shotDist / 410, .62, 1.32)
    const tk = target.k
    const isBuildingOrHuge = !D[tk][3] || tk === 28 || tk === 29 || tk === 45
    const isFastOrCav = !isBuildingOrHuge && (CAVALRY_TYPES.has(tk) || (D[tk][3] || 0) >= 72)
    const isSmallFoot = !isBuildingOrHuge && !isFastOrCav && D[tk][1] < 58
    // Clumsy siege weapon: barely leads moving targets, so fast horsemen routinely outrun arcing boulders!
    const lead = (target.moving && D[tk][3] && !isFlying(target))
      ? Math.min(isBuildingOrHuge ? 20 : isFastOrCav ? 7 : 10, D[tk][3] * dur * (isBuildingOrHuge ? 0.25 : isFastOrCav ? 0.04 : 0.08))
      : 0
    const rangeMul = clamp(0.78 + (shotDist / 520) * 0.45, 0.80, 1.36)
    const baseSpread = isBuildingOrHuge ? 46 : isFastOrCav ? 172 : isSmallFoot ? 140 : 100
    const movePenalty = (target.moving && D[tk][3]) ? (isBuildingOrHuge ? 14 : isFastOrCav ? 96 : isSmallFoot ? 54 : 32) : 0
    const spread = (baseSpread + movePenalty) * rangeMul
    const scatterX = ((Math.random() + Math.random() + Math.random()) - 1.5) * spread
    const scatterY = ((Math.random() + Math.random() + Math.random()) - 1.5) * spread * .84
    const impWx = clamp(target.x + Math.cos(target.facing || 0) * lead + scatterX, 40, MW - 40)
    const impWy = clamp(target.y + Math.sin(target.facing || 0) * lead + scatterY, 40, MH - 40)
    const impVisY = impWy + terrainOffset(target) - (isFlying(target) ? 68 : 6)
    if (typeof spawnSmokePuff === 'function') {
      spawnSmokePuff(fx, fy, (impWx - fx) * 0.03, -24, 7, 18, 0.48, 'warm', 0.58)
      spawnSmokePuff(fx, fy + 4, (impWx - fx) * 0.02, -16, 8, 22, 0.62, 'dark', 0.45)
    }
    spawnProjectile({
      kind: 'boulder',
      from: { x: fx, y: fy },
      to: { x: impWx, y: impVisY },
      fromGroundY: u.y + terrainOffset(u) + 8,
      toGroundY: impWy + terrainOffset(target) + 6,
      color: '#ff6418',
      flaming: true,
      dur,
      onImpact() {
        if (typeof spawnBoulderImpact === 'function') spawnBoulderImpact(impWx, impVisY, 54)
        else spawnExplosion(impWx, impVisY, 54, true)
        const impPt = { x: impWx, y: impWy }
        for (let ei = 0; ei < units.length; ei++) {
          const e = units[ei]
          if (e.h <= 0 || !isHostile(u, e)) continue
          const dImp = dist(e, impPt)
          const isBld = !D[e.k][3]
          const bodyR = clamp(D[e.k][1] * (isBld ? 0.34 : 0.24), 9, isBld ? 68 : 36)
          const directR = 18 + bodyR
          const splashR = 72 + bodyR * 0.42
          if (dImp > splashR) continue
          const isDirect = dImp <= directR
          let mult = 1.0
          if (!isDirect) {
            const frac = clamp((dImp - directR) / Math.max(1, splashR - directR), 0, 1)
            mult = 0.14 + 0.46 * (1 - frac) * (1 - frac)
          }
          dealDamage(u, e, dmg * mult)
          if (typeof launchUnitRagdoll === 'function') {
            launchUnitRagdoll(e, { kind: 'boulder', srcX: impWx, srcY: impWy, direct: isDirect, dist: dImp, radius: splashR })
          }
          // Flaming projectile sets troops alight briefly & ignites buildings after multiple hits!
          if (e.h > 0 && typeof igniteByCatapult === 'function' && (isDirect || dImp <= directR + (isBld ? 34 : 24))) {
            igniteByCatapult(u, e, isDirect)
          }
        }
      }
    })
    if (typeof SFX !== 'undefined') SFX.trebuchet(u.x, u.y)
  } else if (k === 21 || k === 27) {
    // Gondor & Mordor Siege Ballistas: giant piercing siege bolt with splash impact & lethal knockback tumble!
    u.cd = 2.15
    dealDamage(u, target, dmg)
    if (target.h <= 0 && typeof launchUnitRagdoll === 'function') {
      launchUnitRagdoll(target, { kind: 'bolt', srcX: u.x, srcY: u.y, direct: true })
    }
    const fAng = Number.isFinite(u.facing) ? u.facing : (u.enemy ? 2.75 : .42)
    spawnProjectile({
      kind: 'bolt',
      from: { x: u.x + Math.cos(fAng) * 34, y: u.y + terrainOffset(u) - 24 + Math.sin(fAng) * 18 },
      to: { x: target.x, y: target.y + terrainOffset(target) - 12 },
      color: u.enemy ? '#ff5c24' : '#d8e6f5', flaming: true,
      dur: clamp(dist(u, target) / 560, .28, .72)
    })
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= 44) {
        dealDamage(u, e, dmg * .42)
        if (e.h <= 0 && typeof launchUnitRagdoll === 'function') {
          launchUnitRagdoll(e, { kind: 'bolt', srcX: u.x, srcY: u.y, direct: false })
        }
      }
    }
    if (typeof SFX !== 'undefined') SFX.ballista(u.x, u.y)
  } else if (k === 29) {
    // GROND: fiery wolf's-head battering ram slam (boosted +25% power & bigger blast per attached Troll!)
    const nT = typeof grondAttachedCount === 'function' ? grondAttachedCount(u) : 0
    const gDmg = dmg * (1 + 0.25 * nT)
    u.cd = Math.max(1.55, 2.05 - nT * 0.08)
    u.ramAnim = t - 0.52
    dealDamage(u, target, gDmg)
    spawnExplosion(target.x, target.y - 12, (!D[target.k][3] ? 68 : 42) + nT * 9, true)
    if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'blast', x: target.x, y: target.y, r: 95 + nT * 14, color: '#ff5218', start: t, dur: .65 })
    }
    const splR = 78 + nT * 7
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= splR) dealDamage(u, e, gDmg * .45)
    }
    if (typeof SFX !== 'undefined') SFX.grond('slam', u.x, u.y)
  } else if (k === 28) {
    // Mûmakil colossal barbed wooden tusk-beam sweep & stomp cleave!
    u.cd = 1.6
    u.tuskSwingStart = t
    const swDir = ((u._tuskAlt = -(u._tuskAlt || 1)))
    const ang = Math.atan2(target.y - u.y, target.x - u.x)
    const victims = []
    if (target && target.h > 0) victims.push({ foe: target, direct: true, fd: 0 })
    for (const e of enemies) {
      if (e !== target && e.h > 0 && !isFlying(e) && !e.mountedWallId && dist(e, target) <= 88) {
        victims.push({ foe: e, direct: false, fd: dist(e, target) })
      }
    }
    for (const v of victims) {
      dealDamage(u, v.foe, v.direct ? dmg : dmg * .6)
      if (D[v.foe.k][3] && typeof launchUnitRagdoll === 'function') {
        if (v.foe.h > 0) v.foe.stun = Math.max(v.foe.stun || 0, v.direct ? .75 : .45)
        launchUnitRagdoll(v.foe, { kind: 'tusk', srcX: u.x, srcY: u.y, impX: target.x, impY: target.y, chargeAng: ang, sweepDir: swDir, direct: v.direct, dist: v.fd })
      }
    }
    if (typeof heroFX !== 'undefined') {
      const impY = target.y + terrainOffset(target)
      heroFX.push({ type: 'tuskSweep', x: target.x, y: impY, ang, swingDir: swDir, r: 92, start: t, dur: .42 })
      heroFX.push({ type: 'ring', x: target.x, y: impY, r: 84, color: '#d89b48', start: t, dur: .44 })
    }
    if (typeof SFX !== 'undefined') SFX.mumakil('sweep', u.x, u.y)
  } else if (k === 39) {
    // SAURON: crushing Last Alliance Great Mace cleave — sends troops flying in 3D articulated ragdoll arcs!
    u.cd = 1.85
    const impY = target.y + terrainOffset(target)
    const sweepDir = Math.cos(u.facing || 0) < 0 ? -1 : 1
    // Snapshot affected enemies before damage so lethal AND surviving troops all launch smoothly along the mace arc!
    const victims = []
    if (target && target.h > 0) victims.push({ foe: target, fd: 0, direct: true })
    for (const foe of enemies) {
      if (foe === target || foe.h <= 0 || isFlying(foe)) continue
      const fd = dist(foe, target)
      if (fd <= 130) victims.push({ foe, fd, direct: false })
    }
    for (const v of victims) {
      const { foe, fd, direct } = v
      dealDamage(u, foe, direct ? dmg : dmg * .55)
      if (D[foe.k][3]) {
        if (foe.h > 0) foe.stun = Math.max(foe.stun || 0, direct ? .95 : .72)
        if (typeof launchUnitRagdoll === 'function') {
          launchUnitRagdoll(foe, { kind: 'mace', srcX: u.x, srcY: u.y, impX: target.x, impY: target.y, sweepDir, direct, dist: fd })
        }
      }
    }
    if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'blast', x: target.x, y: impY, r: 122, color: '#ff8824', start: t, dur: .52 })
      heroFX.push({ type: 'ring', x: target.x, y: impY, r: 128, color: '#ffd070', start: t, dur: .42 })
    }
    if (typeof spawnSmokePuff === 'function') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + Math.random() * .4, sp = 28 + Math.random() * 55
        spawnSmokePuff(target.x + Math.cos(a) * 12, impY - 4, Math.cos(a) * sp, Math.sin(a) * sp * .5 - 24, 9, 26, .68 + Math.random() * .4, i % 3 === 0 ? 'warm' : 'dark', .62)
      }
    }
    if (typeof spawnSpark === 'function') {
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * 6.283, sp = 55 + Math.random() * 145
        spawnSpark(target.x, impY - 12, Math.cos(a) * sp, Math.sin(a) * sp * .55 - (45 + Math.random() * 85), .34 + Math.random() * .35, 1.5 + Math.random() * 1.3)
      }
    }
    if (typeof SFX !== 'undefined') { SFX.melee('heavy', target.x, target.y); SFX.explosion(target.x, target.y, 44) }
  } else if (k === 44) {
    // ARMY OF THE DEAD: ghostly emerald cluster strike — unstoppable infinite health, modest relentless damage!
    u.cd = .98
    dealDamage(u, target, dmg)
    if (typeof heroFX !== 'undefined') heroFX.push({ type: 'slash', x: target.x, y: target.y - 12, angle: u.facing, color: '#42ff9e', start: t, dur: .30, r: 44 })
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= 52) dealDamage(u, e, dmg * .45)
    }
    if (typeof SFX !== 'undefined') SFX.melee('sword', u.x, u.y, u)
  } else if (k === 26) {
    // Battle Troll heavy spiked iron warhammer / club cleave + lethal ragdoll smash!
    u.cd = 1.35
    dealDamage(u, target, dmg)
    if (target.h <= 0 && typeof launchUnitRagdoll === 'function') {
      launchUnitRagdoll(target, { kind: 'mace', srcX: u.x, srcY: u.y, direct: true })
    }
    if (typeof heroFX !== 'undefined') heroFX.push({ type: 'ring', x: target.x, y: target.y, r: 62, color: '#ff8a3d', start: t, dur: .42 })
    if (typeof spawnSmokePuff === 'function') spawnSmokePuff(target.x, target.y + 4, (Math.random() - .5) * 20, -14, 7, 22, .55, 'dust', .56)
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= 62) {
        dealDamage(u, e, dmg * .5)
        if (e.h <= 0 && typeof launchUnitRagdoll === 'function') launchUnitRagdoll(e, { kind: 'mace', srcX: u.x, srcY: u.y, direct: false })
      }
    }
    if (typeof SFX !== 'undefined') SFX.melee('heavy', u.x, u.y, u)
  } else if (k === 30) {
    // Nazgûl Fellbeast swoop & shriek strike!
    u.cd = 1.15
    dealDamage(u, target, dmg)
    if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'slash', x: target.x, y: target.y - 16, angle: u.facing, color: '#b44cff', start: t, dur: .34, r: 46 })
    }
    for (const e of enemies) {
      if (e !== target && e.h > 0 && dist(e, target) <= 52) dealDamage(u, e, dmg * .45)
    }
    if (typeof SFX !== 'undefined') SFX.nazgul('strike', u.x, u.y)
  } else {
    // Swords, Pikes, Rohan Lances
    u.cd = k === 20 ? 1.05 : k === 18 || k === 24 ? 1.08 : .92
    dealDamage(u, target, dmg)
    if (isSwordDuel(u, target)) {
      target.duelReaction = { kind: 'hit', start: t, duration: .16, against: u.id }
    } else if (typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'slash', x: target.x, y: target.y - 14, angle: u.facing, color: u.enemy ? '#ff7440' : '#d8eeff', start: t, dur: .24, r: k === 20 ? 34 : 24 })
    }
    if (typeof SFX !== 'undefined') SFX.melee(k === 20 ? 'lance' : 'sword', u.x, u.y, u)
  }
}

// Static camera-space terrain backdrop cache (10-biome tile splat + Mount Mindolluin + mt_base.png — ZERO world.jpg!)
const bgCache = document.createElement('canvas')
const bgCtx = bgCache.getContext('2d', { alpha: false })
const groundMaterials = img('ground_materials.webp'), groundCoverage = img('ground_coverage.png')
const groundMacro = img('ground_macro.webp'), groundMini = img('ground_mini.webp')
const mindolluinArt = img('mt_mindolluin.webp'), groundPropsArt = img('ground_props.webp'), groundCratersArt = img('ground_craters.webp')
const trenchDecals = [img('trench_1.webp'), img('trench_2.webp')]
let _trenchStamps = null
function prepareTrenchStamps() {
  if (_trenchStamps) return _trenchStamps
  if (typeof trenchLines === 'undefined' || !trenchLines?.length) return []
  const list = []
  const step = 68 // Tight ~65% overlap so feathered decals fuse into ONE continuous seamless trench!
  for (let li = 0; li < trenchLines.length; li++) {
    const line = trenchLines[li]
    const n = Math.max(2, Math.round(line.length / step))
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const sAt = u * line.length
      const pt = alongTrench(li, sAt)
      const p0 = alongTrench(li, Math.max(0, sAt - 48))
      const p1 = alongTrench(li, Math.min(line.length, sAt + 48))
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x)
      const hsh = Math.abs(Math.sin((li * 73.1 + i * 19.7) * 12.9898))
      const endFade = Math.min(1, Math.min(u, 1 - u) * 5.2 + 0.35)
      const vIdx = (i + li) % 2
      const segW = (198 + (hsh % 1) * 26) * (0.90 + 0.10 * endFade)
      const segH = (vIdx === 0 ? 74 : 78) * (0.86 + 0.14 * endFade)
      list.push({ x: pt.x, y: pt.y, ang, vIdx, w: segW, h: segH, flipX: ((i * 7 + li) % 3) === 0, alpha: endFade })
    }
  }
  _trenchStamps = list
  return list
}
const groundLayer = document.createElement('canvas'), groundCtx = groundLayer.getContext('2d')
const groundPatternMips = [], groundTiles = new Map()
const groundTilePixels = 384, groundBorder = 2, groundTileLimit = 224
const groundBaseCols = Math.ceil(MW / groundTilePixels), groundBaseRows = Math.ceil(MH / groundTilePixels)
const groundBaseTotal = groundBaseCols * groundBaseRows
const groundBaseD1 = new Array(groundBaseTotal)
const _mobilePrebakeCols = Math.ceil((MW >> 1) / groundTilePixels), _mobilePrebakeRows = Math.ceil((MH >> 1) / groundTilePixels)
const _mobilePrebakeTotal = _mobilePrebakeCols * _mobilePrebakeRows
let _mobileGroundMode = false, _mobileScratchTile = null, _mobileMip05Ctx = null
let groundMip05 = null, groundMip025 = null
let groundPrebakeIdx = 0, groundPrebakeDone = false, groundPending = false, _worldLoading = true, _awaitingStartMenu = true, startSelectedMode = 'mordor', startSelectedScenario = 'standard'
const GROUND_MASK_W = 72, GROUND_MASK_H = 40
let groundBiomeBits = null, groundRoadCache = null

function rutHash(a, b) {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123
  return h - Math.floor(h)
}

function prepareGroundRoads() {
  if (groundRoadCache) return groundRoadCache
  groundRoadCache = []
  if (typeof GROUND_ROADS === 'undefined' || !GROUND_ROADS.length) return groundRoadCache
  // Pelennor sunlight shines from WNW (-0.90, -0.44); concave wheel-rut NW inner walls fall in shadow
  // while SE inner walls rise into crisp warm golden sunlight.
  const SUN_X = -0.90, SUN_Y = -0.44
  for (let ri = 0; ri < GROUND_ROADS.length; ri++) {
    const r = GROUND_ROADS[ri], cpts = r.pts
    if (!cpts || cpts.length < 2) continue
    // 1. Sample Catmull-Rom centerline every ~16 world px
    const spine = []
    let totalLen = 0
    for (let i = 0; i < cpts.length - 1; i++) {
      const p0 = cpts[Math.max(0, i - 1)], p1 = cpts[i]
      const p2 = cpts[i + 1], p3 = cpts[Math.min(cpts.length - 1, i + 2)]
      const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
      const steps = Math.max(2, Math.ceil(dist / 16))
      for (let k = 0; k < steps; k++) {
        const t = k / steps, t2 = t * t, t3 = t2 * t
        const px = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
        const py = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        if (spine.length) totalLen += Math.hypot(px - spine[spine.length - 1].x, py - spine[spine.length - 1].y)
        spine.push({ x: px, y: py, s: totalLen, nx: 0, ny: 0, sx: 0, sy: 0, relief: 1, taper: 1 })
      }
    }
    const lastP = cpts[cpts.length - 1]
    totalLen += Math.hypot(lastP[0] - spine[spine.length - 1].x, lastP[1] - spine[spine.length - 1].y)
    spine.push({ x: lastP[0], y: lastP[1], s: totalLen, nx: 0, ny: 0, sx: 0, sy: 0, relief: 1, taper: 1 })

    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, avgNx = 0, avgNy = 0
    for (let i = 0; i < spine.length; i++) {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)]
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1
      const nx = -dy / l, ny = dx / l
      spine[i].nx = nx; spine[i].ny = ny
      avgNx += nx; avgNy += ny
      if (spine[i].x < x0) x0 = spine[i].x; if (spine[i].x > x1) x1 = spine[i].x
      if (spine[i].y < y0) y0 = spine[i].y; if (spine[i].y > y1) y1 = spine[i].y
      let tap = 1
      if (r.ts > 0 && spine[i].s < r.ts) { const u = spine[i].s / r.ts; tap *= u * u * (3 - 2 * u) }
      if (r.te > 0 && totalLen - spine[i].s < r.te) { const u = (totalLen - spine[i].s) / r.te; tap *= u * u * (3 - 2 * u) }
      spine[i].taper = tap
    }
    const sunSide = (avgNx * SUN_X + avgNy * SUN_Y) >= 0 ? 1 : -1
    for (let i = 0; i < spine.length; i++) {
      const sp = spine[i]
      sp.sx = sp.nx * sunSide; sp.sy = sp.ny * sunSide
      const dot = Math.abs(sp.nx * SUN_X + sp.ny * SUN_Y)
      sp.relief = Math.max(0.68, Math.min(1.0, 0.38 + 0.72 * dot))
    }

    // 2. Build natural, organically wandering wagon axle pairs (avoiding rigid railroad-track look!)
    const pairSpecs = r.pairs === 1
      ? [[0, 12.2, 0.92, 5.2]]
      : r.pairs === 2
        ? [[-6.5, 13.8, 0.95, 7.5], [11.5, 13.2, 0.54, 11.5]]
        : [[-12.5, 14.6, 0.96, 8.2], [14.0, 14.2, 0.78, 10.5], [1.5, 13.5, 0.42, 14.5]]
    const tracks = []
    const maxLat = r.hw * 0.92
    for (let pi = 0; pi < pairSpecs.length; pi++) {
      const [bias, halfGauge, wt, wanderAmp] = pairSpecs[pi]
      const ph1 = ri * 3.17 + pi * 2.41, ph2 = ri * 5.73 + pi * 1.87
      for (let side = -1; side <= 1; side += 2) {
        const seed = ri * 37 + pi * 11 + (side > 0 ? 5 : 1)
        const ph3 = seed * 1.93, ph4 = seed * 3.29, ph5 = seed * 5.11
        const wpts = new Array(spine.length)
        for (let i = 0; i < spine.length; i++) {
          const sp = spine[i], s = sp.s
          // Coherent multi-octave cart-swerve + organic per-wheel drift around stones & mud
          const sway = Math.sin(s * 0.0031 + ph1) * wanderAmp + Math.sin(s * 0.0087 + ph2) * wanderAmp * 0.52 + Math.cos(s * 0.019 + ph5) * 2.4
          const wobble = Math.sin(s * 0.037 + ph3) * 1.85 + Math.cos(s * 0.071 + ph4) * 1.15
          const lat = clamp(bias + sway + side * halfGauge + wobble, -maxLat, maxLat)
          const wx = sp.x + sp.nx * lat, wy = sp.y + sp.ny * lat
          // Strong natural organic depth modulation so ruts deepen in soft mud and shallow out over dry clay!
          const nRaw = 0.50 + 0.30 * Math.sin(s * 0.0105 + ph3) + 0.22 * Math.sin(s * 0.0265 + ph4) + 0.14 * Math.cos(s * 0.059 + ph5)
          const u = clamp((nRaw - 0.12) / 0.76, 0, 1)
          const depthNoise = 0.20 + 0.80 * (u * u * (3 - 2 * u))
          const dep = depthNoise * wt * sp.taper
          const gw = (3.6 + 1.55 * (0.5 + 0.5 * Math.sin(s * 0.023 + ph4))) * (0.85 + 0.20 * wt)
          wpts[i] = { x: wx, y: wy, sx: sp.sx, sy: sp.sy, relief: sp.relief, dep, gw, tap: sp.taper, s }
        }
        tracks.push({ seed, wt, pts: wpts })
      }
    }
    const pad = r.hw + 52
    groundRoadCache.push({ id: r.id, hw: r.hw, pairs: r.pairs, x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad, spine, tracks })
  }
  return groundRoadCache
}

function drawRoadBedsOnTile(g, roads, x, y, sw, side, density, mudPat) {
  const pad = 84
  const bx0 = x - pad, by0 = y - pad, bx1 = x + sw + pad, by1 = y + sw + pad
  let any = false
  for (let ri = 0; ri < roads.length; ri++) {
    const rd = roads[ri]
    if (rd.x1 < bx0 || rd.x0 > bx1 || rd.y1 < by0 || rd.y0 > by1) continue
    if (!any) {
      groundCtx.resetTransform()
      groundCtx.clearRect(0, 0, side, side)
      groundCtx.globalCompositeOperation = 'source-over'
      groundCtx.setTransform(density, 0, 0, density, -x * density, -y * density)
      groundCtx.lineCap = 'round'; groundCtx.lineJoin = 'round'
      any = true
    }
    // 1. Broad organic sun-baked dusty roadbed under-wash with billowing irregular width & frayed verge
    if (rd.pairs >= 2) {
      const sp = rd.spine
      for (let i = 0; i < sp.length - 1; i++) {
        const a = sp[i], b = sp[i + 1]
        if ((a.x < bx0 && b.x < bx0) || (a.x > bx1 && b.x > bx1) || (a.y < by0 && b.y < by0) || (a.y > by1 && b.y > by1)) continue
        const al = 0.44 * a.taper
        if (al < 0.02) continue
        const billow = 0.86 + 0.28 * Math.sin(a.s * 0.012 + ri * 2.3) + 0.14 * Math.cos(a.s * 0.031 + ri * 4.1)
        const latShift = Math.sin(a.s * 0.017 + ri * 1.7) * 6.5
        groundCtx.strokeStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')'
        groundCtx.lineWidth = rd.hw * 1.92 * billow
        groundCtx.beginPath()
        groundCtx.moveTo(a.x + a.nx * latShift, a.y + a.ny * latShift)
        groundCtx.lineTo(b.x + b.nx * latShift, b.y + b.ny * latShift)
        groundCtx.stroke()
      }
    }
    // 2. Crisp ragged packed-clay strips along each wheel track (single-pair tracks keep living green grass down the center!)
    for (let ti = 0; ti < rd.tracks.length; ti++) {
      const tr = rd.tracks[ti], pts = tr.pts
      const baseStrip = rd.pairs >= 2 ? 4.4 : 3.2
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]
        if ((a.x < bx0 && b.x < bx0) || (a.x > bx1 && b.x > bx1) || (a.y < by0 && b.y < by0) || (a.y > by1 && b.y > by1)) continue
        const al = Math.min(0.94, (0.48 + 0.44 * a.dep) * a.tap)
        if (al < 0.03) continue
        const rough = 0.78 + 0.44 * rutHash(tr.seed + 71, i)
        // Soft frayed clay shoulder
        groundCtx.strokeStyle = 'rgba(255,255,255,' + (al * 0.42).toFixed(3) + ')'
        groundCtx.lineWidth = a.gw * baseStrip * rough * 1.55
        groundCtx.beginPath(); groundCtx.moveTo(a.x, a.y); groundCtx.lineTo(b.x, b.y); groundCtx.stroke()
        // Crisp inner compacted gravel/clay corridor
        groundCtx.strokeStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')'
        groundCtx.lineWidth = a.gw * baseStrip * 0.86
        groundCtx.beginPath(); groundCtx.moveTo(a.x, a.y); groundCtx.lineTo(b.x, b.y); groundCtx.stroke()
      }
    }
  }
  if (!any) return
  groundCtx.globalCompositeOperation = 'source-in'
  groundCtx.fillStyle = mudPat
  groundCtx.fillRect(x, y, sw, sw)
  // Subtle warm dusty dry-clay lift on the packed roadbed so it reads as sun-baked Pelennor earth
  groundCtx.globalCompositeOperation = 'source-atop'
  groundCtx.fillStyle = 'rgba(218, 194, 144, 0.12)'
  groundCtx.fillRect(x, y, sw, sw)
  groundCtx.resetTransform()
  g.save()
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 0.86
  g.drawImage(groundLayer, 0, 0)
  g.restore()
}

function drawWagonRutsOnTile(g, roads, x, y, sw, density) {
  const pad = 64
  const bx0 = x - pad, by0 = y - pad, bx1 = x + sw + pad, by1 = y + sw + pad
  let active = null
  for (let ri = 0; ri < roads.length; ri++) {
    const rd = roads[ri]
    if (rd.x1 < bx0 || rd.x0 > bx1 || rd.y1 < by0 || rd.y0 > by1) continue
    if (!active) active = []
    active.push(rd)
  }
  if (!active) return

  g.save()
  g.setTransform(density, 0, 0, density, -x * density, -y * density)
  g.lineCap = 'round'; g.lineJoin = 'round'

  // Pass 2A: Warm earthy recessed wheel troughs + crisp NW shadow cut-walls ('multiply' preserves every pebble in pats[3]!)
  g.globalCompositeOperation = 'multiply'
  for (let ri = 0; ri < active.length; ri++) {
    const rd = active[ri]
    for (let ti = 0; ti < rd.tracks.length; ti++) {
      const tr = rd.tracks[ti], pts = tr.pts
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]
        if ((a.x < bx0 && b.x < bx0) || (a.x > bx1 && b.x > bx1) || (a.y < by0 && b.y < by0) || (a.y > by1 && b.y > by1)) continue
        const dep = (a.dep + b.dep) * 0.5
        if (dep < 0.05) continue
        const gw = (a.gw + b.gw) * 0.5, rel = (a.relief + b.relief) * 0.5
        // 1. Soft broad compacted earth trough depression (warm clay-brown, NEVER black ink!)
        g.strokeStyle = 'rgba(118, 94, 64, ' + (0.38 * dep).toFixed(3) + ')'
        g.lineWidth = gw * 2.35
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
        // 2. Crisp NW inner wheel-cut wall shadow (clear sculpted 3D step at mid & close zoom!)
        const shOff = gw * 0.46
        g.strokeStyle = 'rgba(72, 52, 32, ' + (0.50 * dep * rel).toFixed(3) + ')'
        g.lineWidth = gw * 0.80
        g.beginPath()
        g.moveTo(a.x + a.sx * shOff, a.y + a.sy * shOff)
        g.lineTo(b.x + b.sx * shOff, b.y + b.sy * shOff)
        g.stroke()
        // 3. Fine crisp wheel-rim crease in deeper muddy stretches (breaks up organically over firm dry spots)
        if (dep > 0.42) {
          const scAl = ((dep - 0.42) / 0.58) * 0.34
          const scOff = gw * 0.16
          g.strokeStyle = 'rgba(54, 38, 22, ' + scAl.toFixed(3) + ')'
          g.lineWidth = Math.max(1.3, gw * 0.34)
          g.beginPath()
          g.moveTo(a.x + a.sx * scOff, a.y + a.sy * scOff)
          g.lineTo(b.x + b.sx * scOff, b.y + b.sy * scOff)
          g.stroke()
        }
      }
    }
  }

  // Pass 2B: Sun-facing SE inner wall bevel highlight & outer NW pushed-up clay berm crest ('overlay' preserves grain & auto-darkens over scorched craters!)
  g.globalCompositeOperation = 'overlay'
  for (let ri = 0; ri < active.length; ri++) {
    const rd = active[ri]
    for (let ti = 0; ti < rd.tracks.length; ti++) {
      const tr = rd.tracks[ti], pts = tr.pts
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]
        if ((a.x < bx0 && b.x < bx0) || (a.x > bx1 && b.x > bx1) || (a.y < by0 && b.y < by0) || (a.y > by1 && b.y > by1)) continue
        const dep = (a.dep + b.dep) * 0.5
        if (dep < 0.08) continue
        const gw = (a.gw + b.gw) * 0.5, rel = (a.relief + b.relief) * 0.5
        // Sun-facing inner rut bevel lip catching golden Pelennor sunlight
        const hiOff = -gw * 0.66
        g.strokeStyle = 'rgba(255, 238, 190, ' + (0.50 * dep * rel).toFixed(3) + ')'
        g.lineWidth = gw * 0.94
        g.beginPath()
        g.moveTo(a.x + a.sx * hiOff, a.y + a.sy * hiOff)
        g.lineTo(b.x + b.sx * hiOff, b.y + b.sy * hiOff)
        g.stroke()
        // Subtle outer pushed-up dry clay shoulder ridge on the sun side
        const bmOff = gw * 1.12
        g.strokeStyle = 'rgba(248, 228, 176, ' + (0.30 * dep * rel).toFixed(3) + ')'
        g.lineWidth = gw * 0.78
        g.beginPath()
        g.moveTo(a.x + a.sx * bmOff, a.y + a.sy * bmOff)
        g.lineTo(b.x + b.sx * bmOff, b.y + b.sy * bmOff)
        g.stroke()
      }
    }
  }
  g.restore()
}

function groundAssetsReady() {
  return groundMaterials.complete && groundMaterials.naturalWidth > 0 &&
    groundCoverage.complete && groundCoverage.naturalWidth > 0 &&
    groundMacro.complete && groundMacro.naturalWidth > 0 &&
    groundPropsArt.complete && groundPropsArt.naturalWidth > 0 &&
    groundCratersArt.complete && groundCratersArt.naturalWidth > 0 &&
    mindolluinArt.complete && mindolluinArt.naturalWidth > 0 &&
    (typeof mtArt === 'undefined' || (mtArt.base.complete && mtArt.base.naturalWidth > 0))
}

function prepareGroundPatterns() {
  if (groundPatternMips.length) return
  const mob = typeof isMobilePerf === 'function' && isMobilePerf()
  const cols = typeof GROUND_ATLAS_COLS !== 'undefined' ? GROUND_ATLAS_COLS : 5
  const rows = typeof GROUND_ATLAS_ROWS !== 'undefined' ? GROUND_ATLAS_ROWS : 2
  const w = groundMaterials.naturalWidth / cols
  const h = groundMaterials.naturalHeight / rows
  const nBiomes = cols * rows
  // Pre-filter power-of-two mip tiers per biome; on mobile, skip the 768px tier-0 canvases (~23MB RAM saved!)
  const mipScales = [1, 2, 4, 8]
  for (let m = 0; m < mipScales.length; m++) groundPatternMips.push([])
  for (let i = 0; i < nBiomes; i++) {
    const col = i % cols, row = (i / cols) | 0
    const [sx, sy] = GROUND_BIOME_SCALES[i]
    let src = document.createElement('canvas')
    if (mob) {
      src.width = Math.max(64, w >> 1); src.height = Math.max(64, h >> 1)
      const sg = src.getContext('2d')
      sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'medium'
      sg.drawImage(groundMaterials, col * w, row * h, w, h, 0, 0, src.width, src.height)
      const p1 = groundCtx.createPattern(src, 'repeat')
      p1.setTransform(new DOMMatrix().scale(sx * 2, sy * 2))
      groundPatternMips[0].push(p1)
      groundPatternMips[1].push(p1)
    } else {
      src.width = w; src.height = h
      src.getContext('2d').drawImage(groundMaterials, col * w, row * h, w, h, 0, 0, w, h)
    }
    const startM = mob ? 2 : 0
    for (let m = startM; m < mipScales.length; m++) {
      if (m > (mob ? 1 : 0)) {
        const next = document.createElement('canvas')
        next.width = Math.max(32, src.width >> 1)
        next.height = Math.max(32, src.height >> 1)
        const ng = next.getContext('2d')
        ng.imageSmoothingEnabled = true
        ng.imageSmoothingQuality = 'high'
        ng.drawImage(src, 0, 0, src.width, src.height, 0, 0, next.width, next.height)
        src = next
      }
      const pattern = groundCtx.createPattern(src, 'repeat')
      const mul = mipScales[m]
      pattern.setTransform(new DOMMatrix().scale(sx * mul, sy * mul))
      groundPatternMips[m].push(pattern)
    }
  }
  // Build fast 72x40 active-biome 16-bit bitmask ONCE so makeGroundTile skips empty biomes in O(1)!
  const probe = document.createElement('canvas')
  probe.width = GROUND_MASK_W; probe.height = GROUND_MASK_H
  const pg = probe.getContext('2d', { willReadFrequently: true })
  const mw = groundCoverage.naturalWidth / cols
  const mh = groundCoverage.naturalHeight / rows
  groundBiomeBits = new Uint16Array(GROUND_MASK_W * GROUND_MASK_H)
  for (let i = 0; i < nBiomes; i++) {
    const col = i % cols, row = (i / cols) | 0
    pg.clearRect(0, 0, GROUND_MASK_W, GROUND_MASK_H)
    pg.drawImage(groundCoverage, col * mw, row * mh, mw, mh, 0, 0, GROUND_MASK_W, GROUND_MASK_H)
    const data = pg.getImageData(0, 0, GROUND_MASK_W, GROUND_MASK_H).data
    const bit = 1 << i
    for (let p = 0; p < groundBiomeBits.length; p++) {
      if (data[p * 4 + 3] > 5) groundBiomeBits[p] |= bit
    }
  }
  probe.width = 0
  groundLayer.width = groundLayer.height = groundTilePixels + 2 * groundBorder
}

function makeGroundTile(col, row, density, outCanvas = null) {
  const cols = GROUND_ATLAS_COLS, rows = GROUND_ATLAS_ROWS
  const side = groundLayer.width
  const tile = outCanvas || document.createElement('canvas')
  if (tile.width !== side || tile.height !== side) { tile.width = tile.height = side }
  const g = tile.getContext('2d'), sw = side / density
  g.resetTransform()
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  if (outCanvas) g.clearRect(0, 0, side, side)
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low'
  groundCtx.imageSmoothingEnabled = true; groundCtx.imageSmoothingQuality = 'low'
  const pats = density <= 0.5 ? groundPatternMips[3] : density <= 1 ? groundPatternMips[2] : density <= 2 ? groundPatternMips[1] : groundPatternMips[0]
  const x = (col * groundTilePixels - groundBorder) / density, y = (row * groundTilePixels - groundBorder) / density
  const mw = groundCoverage.naturalWidth / cols
  const mh = groundCoverage.naturalHeight / rows

  // 1. Lookup active biome bitmask across this tile's world footprint (typically only 2-4 of 10 biomes!)
  let activeBits = 0
  if (groundBiomeBits) {
    const gx0 = clamp(Math.floor(x / MW * GROUND_MASK_W) - 1, 0, GROUND_MASK_W - 1)
    const gx1 = clamp(Math.ceil((x + sw) / MW * GROUND_MASK_W), 0, GROUND_MASK_W - 1)
    const gy0 = clamp(Math.floor(y / MH * GROUND_MASK_H) - 1, 0, GROUND_MASK_H - 1)
    const gy1 = clamp(Math.ceil((y + sw) / MH * GROUND_MASK_H), 0, GROUND_MASK_H - 1)
    for (let gy = gy0; gy <= gy1; gy++) {
      const off = gy * GROUND_MASK_W
      for (let gx = gx0; gx <= gx1; gx++) activeBits |= groundBiomeBits[off + gx]
    }
  } else activeBits = (1 << pats.length) - 1

  const cx0 = clamp(x, 0, MW), cy0 = clamp(y, 0, MH)
  const cx1 = clamp(x + sw, 0, MW), cy1 = clamp(y + sw, 0, MH)
  const dx0 = (cx0 - x) / sw * side, dy0 = (cy0 - y) / sw * side
  const dw = (cx1 - cx0) / sw * side, dh = (cy1 - cy0) / sw * side

  function mask(i) {
    if (cx1 <= cx0 || cy1 <= cy0) return
    const bc = i % cols, br = (i / cols) | 0
    groundCtx.drawImage(
      groundCoverage,
      bc * mw + (cx0 / MW) * mw, br * mh + (cy0 / MH) * mh,
      ((cx1 - cx0) / MW) * mw, ((cy1 - cy0) / MH) * mh,
      dx0, dy0, dw, dh
    )
  }
  function clearLayer() {
    groundCtx.resetTransform(); groundCtx.clearRect(0, 0, side, side)
    groundCtx.globalCompositeOperation = 'source-over'
  }

  // 2. Exact linear multi-biome full-color splat sum via premultiplied 'lighter' (sum(w_i) === 1.000 everywhere!)
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < pats.length; i++) {
    if (!(activeBits & (1 << i))) continue
    clearLayer()
    groundCtx.setTransform(density, 0, 0, density, -x * density, -y * density)
    groundCtx.fillStyle = pats[i]; groundCtx.fillRect(x, y, sw, sw)
    groundCtx.resetTransform(); groundCtx.globalCompositeOperation = 'destination-in'; mask(i)
    g.drawImage(groundLayer, 0, 0)
  }

  // 2b. Crisp pebbled clay roadbeds along Pelennor wagon tracks (before macro multiply so hills & craters shade them naturally!)
  const roads = prepareGroundRoads()
  if (roads.length && pats[3]) drawRoadBedsOnTile(g, roads, x, y, sw, side, density, pats[3])

  // 3. Multiply by crisp 2880x1600 macro sunlight, valley shadow, crater & river-depth lightmap!
  if (cx1 > cx0 && cy1 > cy0) {
    const macW = groundMacro.naturalWidth, macH = groundMacro.naturalHeight
    g.globalCompositeOperation = 'multiply'
    g.drawImage(
      groundMacro,
      (cx0 / MW) * macW, (cy0 / MH) * macH,
      ((cx1 - cx0) / MW) * macW, ((cy1 - cy0) / MH) * macH,
      dx0, dy0, dw, dh
    )
  }

  // 3b. Carve infinite-resolution 3D sun-lit sculpted wagon wheel ruts & berm gravel directly at native tile density!
  if (roads.length) drawWagonRutsOnTile(g, roads, x, y, sw, density)

  // 3c. Stamp razor-sharp 3D ray-marched PBR Pelennor siege craters (replacing legacy blurry spider smudges!)
  g.globalCompositeOperation = 'source-over'
  if (typeof GROUND_CRATERS !== 'undefined' && groundCratersArt.complete && groundCratersArt.naturalWidth > 0) {
    const cCell = groundCratersArt.naturalWidth / 2
    g.save()
    g.setTransform(density, 0, 0, density, -x * density, -y * density)
    for (let ci = 0; ci < GROUND_CRATERS.length; ci++) {
      const cr = GROUND_CRATERS[ci]
      const cx = cr[0], cy = cr[1], vidx = cr[2], cw = cr[3], ch = cr[4], rotDeg = cr[5] || 0
      const hr = Math.max(cw, ch) * 0.72
      if (cx + hr < x || cx - hr > x + sw || cy + hr < y || cy - hr > y + sw) continue
      const scol = vidx % 2, srow = (vidx / 2) | 0
      g.save()
      g.translate(cx, cy)
      if (rotDeg) g.rotate(rotDeg * Math.PI / 180)
      g.drawImage(groundCratersArt, scol * cCell, srow * cCell, cCell, cCell, -cw * 0.5, -ch * 0.5, cw, ch)
      g.restore()
    }
    g.restore()
  }

  // 3d. Stamp razor-sharp seamless earthwork trench sprites along all 5 Pelennor trenchLines at native tile density!
  if (trenchDecals[0]?.naturalWidth > 0 && trenchDecals[1]?.naturalWidth > 0) {
    const stamps = prepareTrenchStamps()
    if (stamps.length) {
      g.save()
      g.setTransform(density, 0, 0, density, -x * density, -y * density)
      // Pass A: Soft Pelennor olive-mud & sunlit grass transition under the banks
      g.lineCap = 'round'; g.lineJoin = 'round'
      for (let li = 0; li < trenchLines.length; li++) {
        const line = trenchLines[li]
        if (line.x1 + 90 < x || line.x0 - 90 > x + sw || line.y1 + 90 < y || line.y0 - 90 > y + sw) continue
        g.beginPath()
        for (let pi = 0; pi < line.parts.length; pi++) {
          const p = line.parts[pi]
          if (pi === 0) g.moveTo(p.ax, p.ay)
          g.lineTo(p.ax + p.tx * p.len, p.ay + p.ty * p.len)
        }
        g.strokeStyle = 'rgba(116, 106, 38, 0.24)'; g.lineWidth = 76; g.stroke()
        g.strokeStyle = 'rgba(72, 64, 31, 0.36)'; g.lineWidth = 40; g.stroke()
      }
      // Pass B: Heavily overlapped, feathered-end grass-lined trench decals matching Pelennor mud!
      for (let ti = 0; ti < stamps.length; ti++) {
        const st = stamps[ti]
        const hr = st.w * 0.72
        if (st.x + hr < x || st.x - hr > x + sw || st.y + hr < y || st.y - hr > y + sw) continue
        g.save()
        g.globalAlpha = st.alpha ?? 1
        g.translate(st.x, st.y)
        g.rotate(st.ang)
        if (st.flipX) g.scale(-1, 1)
        g.drawImage(trenchDecals[st.vIdx], -st.w * 0.5, -st.h * 0.5, st.w, st.h)
        g.restore()
      }
      // Pass C: Subtle continuous tapered floor crease unifying adjacent segments (no segmented cap blobs)
      for (let li = 0; li < trenchLines.length; li++) {
        const line = trenchLines[li]
        if (line.x1 + 45 < x || line.x0 - 45 > x + sw || line.y1 + 45 < y || line.y0 - 45 > y + sw) continue
        const steps = Math.max(8, Math.round(line.length / 24))
        const pts = []
        for (let si = 0; si <= steps; si++) {
          const u = si / steps
          const tap = Math.sin(Math.min(1, Math.min(u, 1 - u) * 5.0) * Math.PI * 0.5)
          const p = alongTrench(li, u * line.length)
          pts.push({ x: p.x, y: p.y, nx: -p.ty, ny: p.tx, tap })
        }
        const fillRibbon = (halfW, color) => {
          g.beginPath()
          for (let si = 0; si < pts.length; si++) {
            const p = pts[si], w = halfW * p.tap
            const rx = p.x + p.nx * w, ry = p.y + p.ny * w
            if (si === 0) g.moveTo(rx, ry); else g.lineTo(rx, ry)
          }
          for (let si = pts.length - 1; si >= 0; si--) {
            const p = pts[si], w = halfW * p.tap
            g.lineTo(p.x - p.nx * w, p.y - p.ny * w)
          }
          g.closePath()
          g.fillStyle = color
          g.fill()
        }
        fillRibbon(13, 'rgba(56, 48, 24, 0.22)')
        fillRibbon(7.5, 'rgba(26, 21, 11, 0.30)')
      }
      g.restore()
    }
  }

  // 4. Stamp photorealistic Pelennor field props into the cached tile (earthwork trenches stamped crisply in step 3d!)
  g.globalCompositeOperation = 'source-over'
  if (typeof GROUND_PROPS !== 'undefined' && groundPropsArt.complete && groundPropsArt.naturalWidth > 0) {
    const pCell = groundPropsArt.naturalWidth / 4, pH = groundPropsArt.naturalHeight
    g.save()
    g.setTransform(density, 0, 0, density, -x * density, -y * density)
    for (let pi = 0; pi < GROUND_PROPS.length; pi++) {
      const pr = GROUND_PROPS[pi]
      const px = pr[0], py = pr[1], kind = pr[2], sz = pr[3], flip = pr[4]
      const hr = sz * 1.15
      if (px + hr < x || px - hr > x + sw || py + hr < y || py - hr > y + sw) continue
      // Grounded isometric soft contact shadow cast slightly WNW matching Pelennor sunlight!
      g.fillStyle = 'rgba(20, 24, 14, 0.28)'
      g.beginPath()
      g.ellipse(px - sz * 0.08, py + sz * 0.06, sz * 0.44, sz * 0.22, 0, 0, Math.PI * 2)
      g.fill()
      g.save()
      g.translate(px, py + sz * 0.14)
      if (flip) g.scale(-1, 1)
      g.drawImage(groundPropsArt, kind * pCell, 0, pCell, pH, -sz * 0.5, -sz, sz, sz)
      g.restore()
    }
    g.restore()
  }
  // 5. Pre-bake static Mount Mindolluin granite ridge & Minas Tirith stone base directly into tile pyramid!
  // Eliminates 100% of full-screen Minas Tirith alpha overdraw during panning & zooming (0.00ms runtime cost!).
  if (mindolluinArt.complete && mindolluinArt.naturalWidth > 0 && typeof MT_MINDOLLUIN_META !== 'undefined') {
    const mm = MT_MINDOLLUIN_META
    const ix0 = Math.max(mm.wx, x), iy0 = Math.max(mm.wy, y)
    const ix1 = Math.min(mm.wx + mm.ww, x + sw), iy1 = Math.min(mm.wy + mm.wh, y + sw)
    if (ix1 > ix0 && iy1 > iy0) {
      const mSw = mindolluinArt.naturalWidth, mSh = mindolluinArt.naturalHeight
      g.save()
      g.setTransform(density, 0, 0, density, -x * density, -y * density)
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
      g.drawImage(mindolluinArt, (ix0 - mm.wx) / mm.ww * mSw, (iy0 - mm.wy) / mm.wh * mSh, (ix1 - ix0) / mm.ww * mSw, (iy1 - iy0) / mm.wh * mSh, ix0, iy0, ix1 - ix0, iy1 - iy0)
      g.restore()
    }
  }
  if (typeof mtArt !== 'undefined' && mtArt.base.complete && mtArt.base.naturalWidth > 0 && typeof MT !== 'undefined') {
    const bx = MT.x - MT_OX, by = MT.y - MT_OY
    const ix0 = Math.max(bx, x), iy0 = Math.max(by, y)
    const ix1 = Math.min(bx + MT_BW, x + sw), iy1 = Math.min(by + MT_BH, y + sw)
    if (ix1 > ix0 && iy1 > iy0) {
      const bSw = mtArt.base.naturalWidth, bSh = mtArt.base.naturalHeight
      g.save()
      g.setTransform(density, 0, 0, density, -x * density, -y * density)
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
      g.drawImage(mtArt.base, (ix0 - bx) / MT_BW * bSw, (iy0 - by) / MT_BH * bSh, (ix1 - ix0) / MT_BW * bSw, (iy1 - iy0) / MT_BH * bSh, ix0, iy0, ix1 - ix0, iy1 - iy0)
      g.restore()
    }
  }
  return tile
}

function blitGroundTile(g, camera, tile, x, y, span, density) {
  const left = x * span * camera.a + camera.e, top = y * span * camera.d + camera.f
  const px = Math.round(left), py = Math.round(top)
  const pw = Math.round((x + 1) * span * camera.a + camera.e) - px
  const ph = Math.round((y + 1) * span * camera.d + camera.f) - py
  if (pw <= 0 || ph <= 0) return
  const u = density / camera.a, v = density / camera.d
  g.drawImage(tile, groundBorder + (px - left) * u, groundBorder + (py - top) * v, pw * u, ph * v, px, py, pw, ph)
}

function getBaseTileD1(col, row) {
  if (col < 0 || row < 0 || col >= groundBaseCols || row >= groundBaseRows) return null
  const idx = row * groundBaseCols + col
  let tile = groundBaseD1[idx]
  if (!tile) {
    tile = makeGroundTile(col, row, 1)
    groundBaseD1[idx] = tile
  }
  return tile
}

function buildGroundMipsFromBase() {
  if (groundMip05 && groundMip025) return
  const w05 = MW >> 1, h05 = MH >> 1
  const c05 = document.createElement('canvas')
  c05.width = w05; c05.height = h05
  const g05 = c05.getContext('2d', { alpha: false })
  g05.imageSmoothingEnabled = true; g05.imageSmoothingQuality = 'high'
  const dstStep = groundTilePixels >> 1
  for (let r = 0; r < groundBaseRows; r++) {
    for (let col = 0; col < groundBaseCols; col++) {
      const tile = groundBaseD1[r * groundBaseCols + col]
      if (!tile) continue
      const sx = col * groundTilePixels, sy = rowClipY(r)
      const sw = Math.min(groundTilePixels, MW - sx), sh = Math.min(groundTilePixels, MH - sy)
      if (sw <= 0 || sh <= 0) continue
      g05.drawImage(tile, groundBorder, groundBorder, sw, sh, col * dstStep, r * dstStep, sw * 0.5, sh * 0.5)
    }
  }
  groundMip05 = c05

  const c025 = document.createElement('canvas')
  c025.width = MW >> 2; c025.height = MH >> 2
  const g025 = c025.getContext('2d', { alpha: false })
  g025.imageSmoothingEnabled = true; g025.imageSmoothingQuality = 'high'
  g025.drawImage(c05, 0, 0, c025.width, c025.height)
  groundMip025 = c025
}
function rowClipY(r) { return r * groundTilePixels }

function updateLoaderUI(pct, text) {
  const fill = $('loadFill'), st = $('loadStatus')
  if (fill) fill.style.width = clamp(pct, 0, 100) + '%'
  if (st) st.textContent = text
}

function setStartMenuReady(ready) {
  const btn = $('startBattleBtn')
  if (!btn) return
  btn.disabled = !ready
  btn.classList.toggle('ready', !!ready)
  btn.textContent = ready
    ? (startSelectedScenario === 'midbattle' ? '⚔  Enter the Siege' : '⚔  Begin Battle')
    : 'Preparing Battlefield…'
}

function syncStartMenuScenario() {
  const ldr = $('loader')
  if (!ldr) return
  for (const b of ldr.querySelectorAll('[data-start-scenario]')) {
    b.classList.toggle('active', b.dataset.startScenario === startSelectedScenario)
  }
  const scHint = $('startScenarioHint')
  if (scHint) {
    scHint.textContent = startSelectedScenario === 'midbattle'
      ? 'Pelennor Fields arrayed for war · All ramparts armed · GROND & 16 Mûmakil · Balrog disabled'
      : 'Standard campaign start · Cross the Anduin & build up your stronghold'
  }
  setStartMenuReady(groundPrebakeDone)
}

function syncStartMenuMode() {
  const ldr = $('loader')
  if (!ldr) return
  ldr.classList.toggle('gondorTheme', startSelectedMode === 'gondor')
  ldr.classList.toggle('versusTheme', startSelectedMode === 'versus')
  for (const b of ldr.querySelectorAll('[data-start-mode]')) {
    b.classList.toggle('active', b.dataset.startMode === startSelectedMode)
  }
  const crest = $('startCrest')
  if (crest) {
    if (startSelectedMode === 'gondor') {
      crest.innerHTML = '<circle cx="50" cy="50" r="46" fill="#111d2b" stroke="#d8e3ee" stroke-width="3.5"/><path d="M50 82V42M50 64Q34 56 26 42M50 64Q66 56 74 42M50 52Q38 42 33 29M50 52Q62 42 67 29M50 42L50 26" stroke="#f0f5fa" stroke-width="3.4" stroke-linecap="round" fill="none"/><g fill="#ffe28a"><circle cx="50" cy="17" r="2.6"/><circle cx="34" cy="21" r="2.2"/><circle cx="66" cy="21" r="2.2"/><circle cx="23" cy="32" r="2.1"/><circle cx="77" cy="32" r="2.1"/></g>'
    } else if (startSelectedMode === 'versus') {
      crest.innerHTML = '<circle cx="50" cy="50" r="46" fill="#18161a" stroke="#e4bc72" stroke-width="3.5"/><path d="M24 76L76 24M76 76L24 24" stroke="#f0d290" stroke-width="5" stroke-linecap="round"/><path d="M18 66L34 82M82 66L66 82" stroke="#c89448" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="50" r="10" fill="#e84b1c" stroke="#ffe09e" stroke-width="2.5"/>'
    } else {
      crest.innerHTML = '<circle cx="50" cy="50" r="46" fill="#180a0b" stroke="#ff8234" stroke-width="3.5"/><path d="M12 50Q50 14 88 50Q50 86 12 50Z" fill="#e84214"/><path d="M24 50Q50 26 76 50Q50 74 24 50Z" fill="#ffb838"/><ellipse cx="50" cy="50" rx="6" ry="22" fill="#140607"/>'
    }
  }
  const hints = {
    mordor: 'Command War Barges, Siege Towers, GROND, Nazgûl & the Witch-king',
    gondor: 'Defend Minas Tirith with Archers, Trebuchets, Rohirrim, Eagles & Heroes',
    versus: 'Local 2-Player battle · Press Tab to switch between Sauron & Gondor'
  }
  if ($('startModeHint')) $('startModeHint').textContent = hints[startSelectedMode] || hints.mordor
  const diffSec = $('startDiffSection')
  if (diffSec) diffSec.classList.toggle('disabled', startSelectedMode === 'versus')
  syncDifficultyUI()
}

function syncDifficultyUI() {
  const cfg = typeof aiDiffCfg === 'function' ? aiDiffCfg() : { id: 'normal', label: 'Normal', desc: '' }
  for (const b of document.querySelectorAll('[data-diff]')) {
    b.classList.toggle('active', b.dataset.diff === cfg.id)
  }
  const sHint = $('startDiffHint')
  if (sHint) sHint.textContent = startSelectedMode === 'versus' ? 'AI disabled in 2-Player Human Battle' : cfg.desc
  const pHint = $('panelDiffHint')
  if (pHint) pHint.textContent = cfg.desc
}

function initStartMenu() {
  const ldr = $('loader')
  if (!ldr) return
  for (const b of ldr.querySelectorAll('[data-start-mode]')) {
    b.onclick = () => {
      startSelectedMode = b.dataset.startMode || 'mordor'
      if (typeof SFX !== 'undefined') SFX.ui('click')
      syncStartMenuMode()
    }
  }
  for (const b of ldr.querySelectorAll('[data-start-scenario]')) {
    b.onclick = () => {
      startSelectedScenario = b.dataset.startScenario || 'standard'
      if (typeof SFX !== 'undefined') SFX.ui('click')
      syncStartMenuScenario()
    }
  }
  for (const b of ldr.querySelectorAll('[data-diff]')) {
    b.onclick = () => {
      if (typeof setAIDifficulty === 'function') setAIDifficulty(b.dataset.diff, true)
      if (typeof SFX !== 'undefined') SFX.ui('click')
    }
  }
  const btn = $('startBattleBtn')
  if (btn) {
    btn.onclick = () => {
      if (!groundPrebakeDone) return
      if (typeof SFX !== 'undefined') SFX.ui('click')
      startMatch(startSelectedMode, { fade: true, midBattle: startSelectedScenario === 'midbattle' })
      if (isCompactScreen() && !document.body.classList.contains('aside-collapsed')) {
        document.body.classList.add('aside-collapsed')
        if ($('objToggle')) { $('objToggle').setAttribute('aria-expanded', 'false'); $('objToggle').textContent = '▸' }
      }
    }
  }
  syncStartMenuMode()
  syncStartMenuScenario()
  setStartMenuReady(groundPrebakeDone)
}

function dismissLoader(instant = false) {
  const el = $('loader')
  if (!el) return
  if (instant) { el.classList.add('done'); el.hidden = true; return }
  el.classList.add('done')
  setTimeout(() => { if (!_awaitingStartMenu) el.hidden = true }, 340)
}

function stepGroundPrebake(budgetMs = 26) {
  if (groundPrebakeDone) return true
  if (!groundAssetsReady()) {
    updateLoaderUI(4, 'Loading terrain & biome textures…')
    return false
  }
  if (groundPrebakeIdx === 0) _mobileGroundMode = isMobilePerf()
  prepareGroundPatterns()
  const deadline = budgetMs > 0 ? performance.now() + budgetMs : Infinity
  let did = 0

  if (_mobileGroundMode) {
    // Mobile fast-prebake: bake 60 half-res tiles directly into groundMip05 via 1 reused scratch canvas (~4x faster & saves 126MB GPU RAM!)
    const w05 = MW >> 1, h05 = MH >> 1
    if (!groundMip05) {
      groundMip05 = document.createElement('canvas')
      groundMip05.width = w05; groundMip05.height = h05
      _mobileMip05Ctx = groundMip05.getContext('2d', { alpha: false })
      _mobileScratchTile = document.createElement('canvas')
      _mobileScratchTile.width = _mobileScratchTile.height = groundLayer.width
    }
    while (groundPrebakeIdx < _mobilePrebakeTotal) {
      if (did > 0 && performance.now() >= deadline) break
      const col = groundPrebakeIdx % _mobilePrebakeCols
      const row = (groundPrebakeIdx / _mobilePrebakeCols) | 0
      makeGroundTile(col, row, 0.5, _mobileScratchTile)
      const dx = col * groundTilePixels, dy = row * groundTilePixels
      const dw = Math.min(groundTilePixels, w05 - dx), dh = Math.min(groundTilePixels, h05 - dy)
      if (dw > 0 && dh > 0) _mobileMip05Ctx.drawImage(_mobileScratchTile, groundBorder, groundBorder, dw, dh, dx, dy, dw, dh)
      groundPrebakeIdx++
      did++
    }
    if (groundPrebakeIdx >= _mobilePrebakeTotal) {
      const c025 = document.createElement('canvas')
      c025.width = MW >> 2; c025.height = MH >> 2
      const g025 = c025.getContext('2d', { alpha: false })
      g025.imageSmoothingEnabled = true; g025.imageSmoothingQuality = 'high'
      g025.drawImage(groundMip05, 0, 0, c025.width, c025.height)
      groundMip025 = c025
      if (_mobileScratchTile) { _mobileScratchTile.width = 0; _mobileScratchTile = null }
      _mobileMip05Ctx = null
      groundPrebakeDone = true
      _worldLoading = false
      _bgKey = ''; _bgCachedKey = ''
      updateLoaderUI(100, 'Pelennor Fields forged · Ready for battle!')
      setStartMenuReady(true)
      if (!_awaitingStartMenu || budgetMs <= 0) dismissLoader(budgetMs <= 0)
      return true
    }
    const pct = 5 + Math.round((groundPrebakeIdx / _mobilePrebakeTotal) * 92)
    updateLoaderUI(pct, 'Forging detailed Pelennor terrain… ' + pct + '%')
    return false
  }

  while (groundPrebakeIdx < groundBaseTotal) {
    if (did > 0 && performance.now() >= deadline) break
    const col = groundPrebakeIdx % groundBaseCols
    const row = (groundPrebakeIdx / groundBaseCols) | 0
    if (!groundBaseD1[groundPrebakeIdx]) {
      groundBaseD1[groundPrebakeIdx] = makeGroundTile(col, row, 1)
    }
    groundPrebakeIdx++
    did++
  }
  if (groundPrebakeIdx >= groundBaseTotal) {
    buildGroundMipsFromBase()
    groundPrebakeDone = true
    _worldLoading = false
    _bgKey = ''; _bgCachedKey = ''
    updateLoaderUI(100, 'Pelennor Fields forged · Ready for battle!')
    setStartMenuReady(true)
    if (!_awaitingStartMenu || budgetMs <= 0) dismissLoader(budgetMs <= 0)
    return true
  }
  const pct = 5 + Math.round((groundPrebakeIdx / groundBaseTotal) * 92)
  updateLoaderUI(pct, 'Forging detailed Pelennor terrain… ' + pct + '%')
  return false
}

function ensureGroundPrebakedSync() {
  if (groundPrebakeDone) return true
  if (!groundAssetsReady()) {
    _worldLoading = false
    setStartMenuReady(true)
    if (!_awaitingStartMenu) dismissLoader(true)
    return false
  }
  return stepGroundPrebake(0)
}

function drawGroundBaseD1(g, rect, camera) {
  const span = groundTilePixels
  const x0 = clamp(Math.floor(rect.x0 / span), 0, groundBaseCols - 1)
  const x1 = clamp(Math.ceil(rect.x1 / span), 0, groundBaseCols)
  const y0 = clamp(Math.floor(rect.y0 / span), 0, groundBaseRows - 1)
  const y1 = clamp(Math.ceil(rect.y1 / span), 0, groundBaseRows)
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const tile = getBaseTileD1(x, y)
      if (tile) blitGroundTile(g, camera, tile, x, y, span, 1)
    }
  }
}

function drawGroundDetail(g, rect, scale, camMoved = false, sync = false) {
  groundPending = false
  if (!groundAssetsReady()) return
  prepareGroundPatterns()
  const camera = g.getTransform()

  // 1. Pre-baked strategic & mid-zoom pyramid: ZERO tile generation, ZERO blur, locked 60 FPS across the full 7200x4000 map!
  if (groundPrebakeDone && scale <= 0.38 && groundMip025) {
    const vx0 = clamp(rect.x0, 0, MW), vy0 = clamp(rect.y0, 0, MH)
    const vw = clamp(rect.x1, 0, MW) - vx0, vh = clamp(rect.y1, 0, MH) - vy0
    if (vw > 0 && vh > 0) g.drawImage(groundMip025, vx0 * 0.25, vy0 * 0.25, vw * 0.25, vh * 0.25, vx0, vy0, vw, vh)
    return
  }
  if (groundPrebakeDone && scale <= (_mobileGroundMode ? 1.15 : 0.74) && groundMip05) {
    const vx0 = clamp(rect.x0, 0, MW), vy0 = clamp(rect.y0, 0, MH)
    const vw = clamp(rect.x1, 0, MW) - vx0, vh = clamp(rect.y1, 0, MH) - vy0
    if (vw > 0 && vh > 0) g.drawImage(groundMip05, vx0 * 0.5, vy0 * 0.5, vw * 0.5, vh * 0.5, vx0, vy0, vw, vh)
    return
  }

  // On mobile deep close-up pinch (scale > 1.15), draw groundMip05 base & lazily refine <= 20 d=1 LRU tiles!
  if (_mobileGroundMode && groundMip05) {
    const vx0 = clamp(rect.x0, 0, MW), vy0 = clamp(rect.y0, 0, MH)
    const vw = clamp(rect.x1, 0, MW) - vx0, vh = clamp(rect.y1, 0, MH) - vy0
    if (vw > 0 && vh > 0) g.drawImage(groundMip05, vx0 * 0.5, vy0 * 0.5, vw * 0.5, vh * 0.5, vx0, vy0, vw, vh)
  }

  g.save(); g.resetTransform(); g.globalAlpha = 1

  // 2. On desktop, always render the permanent 1:1 (7200x4000) base tiles across the entire viewport FIRST!
  if (!_mobileGroundMode) {
    drawGroundBaseD1(g, rect, camera)
    if (scale <= 1.45) {
      g.restore()
      return
    }
  }

  // 3. Close-up sharp refinement (capped at density 1 & 20 LRU tiles on mobile; density 2/4/6 on desktop!)
  const tileCap = _mobileGroundMode ? 20 : groundTileLimit
  let density = _mobileGroundMode ? 1 : (scale < 2.65 ? 2 : scale < 4.5 ? 4 : 6)
  const width = rect.x1 - rect.x0, height = rect.y1 - rect.y0
  if (!_mobileGroundMode) {
    while (density > 1 && (Math.ceil(width * density / groundTilePixels) + 1) * (Math.ceil(height * density / groundTilePixels) + 1) > tileCap - 24) {
      density /= 2
    }
    if (density <= 1) { g.restore(); return }
  }

  const span = groundTilePixels / density
  const maxC = Math.ceil(MW / span), maxR = Math.ceil(MH / span)
  const x0 = clamp(Math.floor(rect.x0 / span), 0, maxC - 1), x1 = clamp(Math.ceil(rect.x1 / span), 0, maxC)
  const y0 = clamp(Math.floor(rect.y0 / span), 0, maxR - 1), y1 = clamp(Math.ceil(rect.y1 / span), 0, maxR)
  const cxTile = (rect.x0 + rect.x1) * 0.5 / span, cyTile = (rect.y0 + rect.y1) * 0.5 / span

  const visibleKeys = new Set()
  const missing = []
  const cached = []
  // Pass 2b: If zooming into density 4, layer any cached density 2 parent tiles first so sharp d=4 tiles always win on top!
  if (density === 4) {
    const pSeen = new Set()
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const px = x >> 1, py = y >> 1, pKey = '2:' + px + ':' + py
        if (pSeen.has(pKey)) continue
        pSeen.add(pKey)
        const pTile = groundTiles.get(pKey)
        if (pTile) blitGroundTile(g, camera, pTile, px, py, groundTilePixels / 2, 2)
      }
    }
  }
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const key = density + ':' + x + ':' + y
      visibleKeys.add(key)
      const tile = groundTiles.get(key)
      if (tile) {
        groundTiles.delete(key); groundTiles.set(key, tile)
        cached.push([tile, x, y])
      } else {
        const dx = (x + 0.5) - cxTile, dy = (y + 0.5) - cyTile
        missing.push({ x, y, key, d2: dx * dx + dy * dy })
      }
    }
  }
  for (let i = 0; i < cached.length; i++) {
    blitGroundTile(g, camera, cached[i][0], cached[i][1], cached[i][2], span, density)
  }

  function evictIfNeeded() {
    if (groundTiles.size < tileCap) return
    for (const k of groundTiles.keys()) {
      if (!visibleKeys.has(k)) {
        groundTiles.get(k).width = 0
        groundTiles.delete(k)
        return
      }
    }
  }

  // Build missing visible close-up tiles center-out ONLY after panning settles (zero mid-pan frame drops!)
  if (missing.length) {
    if (camMoved && !sync) {
      groundPending = true
    } else if (!sync && performance.now() - _lastCamMoveMs < 95) {
      groundPending = true
    } else {
      missing.sort((a, b) => a.d2 - b.d2)
      const deadline = sync ? Infinity : performance.now() + 4.5
      let built = 0
      for (let i = 0; i < missing.length; i++) {
        if (!sync && built >= 1 && performance.now() >= deadline) {
          groundPending = true
          break
        }
        const m = missing[i]
        const tile = makeGroundTile(m.x, m.y, density)
        evictIfNeeded()
        groundTiles.set(m.key, tile)
        blitGroundTile(g, camera, tile, m.x, m.y, span, density)
        built++
      }
    }
  }
  g.restore()
}

// Pure cache-only 1-tile border prefetch when camera is resting idle at close zoom (NEVER touches bgCtx!)
function prefetchGroundBorder(rect, scale) {
  if (_mobileGroundMode || !groundPrebakeDone || groundPending || scale <= 1.45 || !groundAssetsReady()) return
  if (performance.now() - _lastCamMoveMs < 240) return
  let density = scale < 2.65 ? 2 : scale < 4.5 ? 4 : 6
  const width = rect.x1 - rect.x0, height = rect.y1 - rect.y0
  while (density > 1 && (Math.ceil(width * density / groundTilePixels) + 1) * (Math.ceil(height * density / groundTilePixels) + 1) > groundTileLimit - 24) {
    density /= 2
  }
  if (density <= 1) return
  const span = groundTilePixels / density
  const maxC = Math.ceil(MW / span), maxR = Math.ceil(MH / span)
  const x0 = clamp(Math.floor(rect.x0 / span), 0, maxC - 1), x1 = clamp(Math.ceil(rect.x1 / span), 0, maxC)
  const y0 = clamp(Math.floor(rect.y0 / span), 0, maxR - 1), y1 = clamp(Math.ceil(rect.y1 / span), 0, maxR)
  const px0 = Math.max(0, x0 - 1), px1 = Math.min(maxC, x1 + 1)
  const py0 = Math.max(0, y0 - 1), py1 = Math.min(maxR, y1 + 1)
  for (let y = py0; y < py1; y++) {
    for (let x = px0; x < px1; x++) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) continue
      const key = density + ':' + x + ':' + y
      if (!groundTiles.has(key)) {
        if (groundTiles.size >= groundTileLimit) {
          for (const k of groundTiles.keys()) {
            const parts = k.split(':'), kd = +parts[0], kx = +parts[1], ky = +parts[2]
            if (kd !== density || kx < x0 || kx >= x1 || ky < y0 || ky >= y1) {
              groundTiles.get(k).width = 0; groundTiles.delete(k); break
            }
          }
        }
        groundTiles.set(key, makeGroundTile(x, y, density))
        return
      }
    }
  }
}
let _bgKey = '', _bgCachedKey = '', _lastCamMoveMs = -999, _lastMiniMs = -999, _lastHudMs = -999, _lastSelId = -1, _lastSelLen = -1, _lastMode = ''

const isCompactScreen = () => innerWidth <= 720 || innerHeight <= 520
const isMobilePerf = () => isCompactScreen() || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) <= 920)
let _lastHdrState = ''
function syncHeaderVars(force = false) {
  const vb = $('versusBar'), ob = $('onlineBadge')
  const stateKey = W + 'x' + H + ':' + (vb ? vb.hidden : 1) + ':' + (ob ? ob.hidden : 1)
  if (!force && stateKey === _lastHdrState) return
  _lastHdrState = stateKey
  const hdr = document.querySelector('header')
  const hh = hdr ? Math.round(hdr.getBoundingClientRect().height || 50) : 50
  document.documentElement.style.setProperty('--header-h', hh + 'px')
  const vh = (vb && !vb.hidden) ? Math.round(vb.getBoundingClientRect().height || 0)
    : (ob && !ob.hidden) ? Math.round(ob.getBoundingClientRect().height || 0) : 0
  document.documentElement.style.setProperty('--versus-h', vh + 'px')
  if (typeof T === 'number' && W && H && T !== hh + vh) {
    T = hh + vh
    _bgKey = ''
    if (typeof view === 'function') view()
  }
}
function resize() {
  W = innerWidth; H = innerHeight
  _lastHdrState = ''
  const hdr = document.querySelector('header')
  const hh = Math.round(hdr?.getBoundingClientRect().height || 62)
  document.documentElement.style.setProperty('--header-h', hh + 'px')
  const vb = $('versusBar'), ob = $('onlineBadge')
  const vh = (vb && !vb.hidden) ? Math.round(vb.getBoundingClientRect().height || 0)
    : (ob && !ob.hidden) ? Math.round(ob.getBoundingClientRect().height || 0) : 0
  document.documentElement.style.setProperty('--versus-h', vh + 'px')
  T = hh + vh
  B = $('info').parentElement.offsetHeight
  if (typeof positionEventBanner === 'function') positionEventBanner()
  // Cap Retina DPR at 1.15x on phones (41% fewer pixels than 1.5x, zero WebKit GPU thrashing) and 1.5x on desktop!
  const d = Math.min(devicePixelRatio || 1, isMobilePerf() ? 1.15 : 1.5)
  field.width = Math.round(W * d); field.height = Math.round(H * d)
  bgCache.width = field.width; bgCache.height = field.height
  _bgKey = ''; _bgCachedKey = ''
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'
  bgCtx.imageSmoothingEnabled = true; bgCtx.imageSmoothingQuality = 'low'
  view()
}
function view() {
  const vh = H - T - B, normal = Math.max(W / 1800, vh / 1100)
  s = Math.max(W / MW, vh / MH, normal * zoom); zoom = s / normal
  const a = W / 2 / s, b = vh / 2 / s
  cam.x = clamp(cam.x, a, MW - a); cam.y = clamp(cam.y, b, MH - b)
}
const rawWorld = e => ({ x: cam.x + (e.clientX - W / 2) / s, y: cam.y + (e.clientY - (H + T - B) / 2) / s })
const world = e => { const r = rawWorld(e); return typeof pickCityPoint === 'function' ? pickCityPoint(r) : r }
function ellipse(x, y, a, b, color, stroke) {
  c.beginPath(); c.ellipse(x, y, Math.max(.1, a), Math.max(.1, b), 0, 0, Math.PI * 2)
  c.fillStyle = color; c.fill()
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2 / s; c.stroke() }
}

const shadows = []
function shadow(u) {
  if (u.ragdoll && typeof drawRagdollShadow === 'function') { drawRagdollShadow(c, u.ragdoll, 1); return }
  if (u.emerge && u.emerge.prog < .76) return
  const k = u.k, a = unitDrawArt(u), w = unitDrawW(u); if (!a?.naturalWidth || k === 37 || k === 38 || k === 1 || k === 40 || (k === 2 && u.wallTowerSlotId)) return
  if (k === 0) {
    // Grounded elliptical contact shadow directly beneath Minas Tirith Citadel (never smears over the Prow garden!)
    c.save()
    c.fillStyle = 'rgba(20, 24, 28, 0.26)'
    c.beginPath(); c.ellipse(u.x - 10, u.y + terrainOffset(u) + 12, w * .44, w * .27, 0, 0, Math.PI * 2); c.fill()
    c.restore(); return
  }
  if (!isFlying(u) && D[k][3] && (isMobilePerf() || (units.length > 110 && (s < 0.85 || (units.length > 260 && s < 1.35 && !isHero(u))))) && (isMobilePerf() || (k !== 28 && k !== 29 && k !== 45))) {
    // Fast crisp single ground shadow disc on mobile & zoomed-out massive battles (saves ~35 shadow canvases & ~6ms/frame!)
    const elOff = terrainOffset(u)
    c.fillStyle = 'rgba(20, 24, 16, 0.28)'
    c.beginPath(); c.ellipse(u.x - w * .08, u.y + elOff + w * .18, w * .38, w * .16, 0, 0, Math.PI * 2); c.fill()
    u._fastShadow = true
    return
  }
  u._fastShadow = false
  if (u._wkExecuting || (k === 43 && typeof heroFX !== 'undefined' && heroFX.some(fx => fx.type === 'wkExecution' && fx.eowynId === u.id))) return
  if (isMountedWitchKing(u) && u.fellbeastGrounded) {
    c.save(); c.fillStyle = 'rgba(18, 22, 18, 0.34)'
    c.beginPath(); c.ellipse(u.x, u.y + terrainOffset(u) + 8, w * .44, w * .18, 0, 0, Math.PI * 2); c.fill()
    c.restore(); return
  }
  if (!isFlying(u) && !shadows[k]) {
    const b = document.createElement('canvas'); b.width = a.width; b.height = a.height
    const g = b.getContext('2d'); g.drawImage(a, 0, 0)
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#151c12'; g.fillRect(0, 0, b.width, b.height)
    shadows[k] = b
  }
  const h = w * a.height / a.width
  if (u._wkExecuting || (k === 43 && typeof heroFX !== 'undefined' && heroFX.some(fx => fx.type === 'wkExecution' && fx.eowynId === u.id))) return
  const dismountDrop = u.dismountAnim ? u.dismountAnim.fromLift * Math.pow(1 - clamp((t - u.dismountAnim.start) / u.dismountAnim.dur, 0, 1), 2) : 0
  const flyLift = isFlying(u) ? 72 + Math.sin(t * 3.4 + u.id) * 10 : dismountDrop
  c.save()
  if (isFlying(u)) {
    c.translate(u.x + 28 + flyLift * .45, u.y + 18 + flyLift * .32)
    c.scale(.92, .42); c.globalAlpha = .25
  } else {
    c.translate(u.x, u.y + h * .25 + terrainOffset(u))
    c.transform(1, 0, -.48, -.33, 0, 0); c.globalAlpha = .28
  }
  const flip = (D[k][3] && (u.enemy ? Math.cos(u.facing) > 0 : Math.cos(u.facing) < 0)) || (k === 38 && Math.cos(u.facing || 0) < 0)
  if (flip) c.scale(-1, 1)
  if (isFlying(u)) paintMotionFrame(c, isMountedWitchKing(u) ? '35_fly' : (u.isNineNazgul ? 30 : 'orc_fellbeast'), t * .91 + u.id * .173, -w / 2, -h, w, h, false, true)
  else if (isMobilePerf()) c.drawImage(shadows[k], -w / 2, -h, w, h)
  else paintSprite(c, shadows[k], -w / 2, -h, w, h)
  c.restore()
}

function sprite(u) {
  const k = u.k, w = unitDrawW(u), a = unitDrawArt(u), h = w * (a?.naturalHeight || 1) / (a?.naturalWidth || 1)
  // Curved Multi-Level Minas Tirith Wall Segment (k=37): render full 3D curved battlements + HP bar!
  if (k === 37 && u.wallSlotId && typeof drawCurvedWallArc === 'function') {
    const sl = wallSlotById(u.wallSlotId)
    if (sl) {
      const prog = u.build ? 1 - u.build / D[37][8] : 1
      const mhW = maxHp(u)
      drawCurvedWallArc(c, sl, {
        progress: prog, hpFrac: u.h / mhW, selected: sel.includes(u),
        archers: typeof wallArchersOn === 'function' ? wallArchersOn(u).length : 0
      })
      if (u.fireBurn && typeof drawFireOverlay === 'function') {
        drawFireOverlay(c, u.x, u.y - sl.elevBase + 12, 148, 86, u.fireBurn, u.id)
      }
      if (sel.includes(u) || u.h < mhW || u.build) {
        const l = 74, barY = u.y - sl.elevTop - 32
        c.fillStyle = '#12171e'; c.fillRect(u.x - l / 2 - 1, barY - 1, l + 2, 6)
        c.fillStyle = u.build ? '#9ce6ff' : '#59e2a4'
        c.fillRect(u.x - l / 2, barY, l * clamp(u.build ? prog : u.h / mhW, 0, 1), 4)
      }
      return
    }
  }
  // Aligned Great Gatehouse with Animated Swinging Twin Doors (k=1)!
  if (k === 1 && typeof drawGreatGate === 'function' && drawGreatGate(c, u)) {
    if (u.fireBurn && typeof drawFireOverlay === 'function') drawFireOverlay(c, u.x, u.y + 22, 195, 130, u.fireBurn, u.id)
    return
  }
  // Seamlessly Wall-Integrated Gondor Watchtowers (Levels 1–3 White Limestone)!
  if (k === 2 && u.wallTowerSlotId && typeof drawWallWatchtower === 'function' && drawWallWatchtower(c, u)) {
    if (u.fireBurn && typeof drawFireOverlay === 'function') drawFireOverlay(c, u.x, u.y + terrainOffset(u) + 12, 92, 128, u.fireBurn, u.id)
    return
  }
  if (u._wkExecuting || (k === 43 && typeof heroFX !== 'undefined' && heroFX.some(fx => fx.type === 'wkExecution' && fx.eowynId === u.id))) return
  const dismountDrop = u.dismountAnim ? u.dismountAnim.fromLift * Math.pow(1 - clamp((t - u.dismountAnim.start) / u.dismountAnim.dur, 0, 1), 2) : 0
  const flyLift = isFlying(u) ? 72 + Math.sin(t * 3.4 + u.id) * 10 : dismountDrop
  if (u.ragdoll && typeof drawArticulatedRagdoll === 'function') {
    const ragZ = Math.max(0, u.ragdoll.z)
    drawArticulatedRagdoll(c, u.ragdoll, 1)
    const mhR = maxHp(u)
    if (k !== 8 && (sel.includes(u) || u.h < mhR || isHero(u))) {
      const l = clamp(w * .62, isHero(u) ? 40 : 28, 120)
      const barY = u.y + h * .24 + terrainOffset(u) - h - ragZ - 11
      c.fillStyle = '#12171e'; c.fillRect(u.x - l / 2 - 1, barY - 1, l + 2, isHero(u) ? 9 : 6)
      if (isHero(u)) { c.strokeStyle = '#f5cf6e'; c.lineWidth = 1 / Math.max(1, s); c.strokeRect(u.x - l / 2 - 1, barY - 1, l + 2, 9) }
      c.fillStyle = u.enemy ? '#f05838' : '#59e2a4'
      c.fillRect(u.x - l / 2, barY, l * clamp(u.h / mhR, 0, 1), 4)
    }
    return
  }
  const y = u.y + h * .26 + terrainOffset(u) - flyLift
  const hideGroundDisc = k === 40 || u._fastShadow || (u.emerge && u.emerge.prog < .72)
  if (!isFlying(u) && !hideGroundDisc) ellipse(u.x, u.y + h * .22 + terrainOffset(u), w * .4, w * .12, 'rgba(18,22,12,.22)')
  if (k === 2 && u.wallTowerSlotId && typeof drawWallTowerPlinth === 'function') drawWallTowerPlinth(c, u)
  if (u.mountedWallId && !u.enemy) {
    // Subtle sky-blue parapet cover ring beneath Gondorian wall defenders!
    ellipse(u.x, u.y + h * .20 + terrainOffset(u), w * .48, w * .20, 'rgba(116,220,255,0.22)', '#8ce8ff')
  }
  if (isHero(u) && !hideGroundDisc && typeof drawHeroUnderlay === 'function') drawHeroUnderlay(u, w, h)
  if (ORC_FRENZY_TYPES.has(k) && (u.frenzyUntil || 0) > t && !hideGroundDisc) {
    const fp = 0.72 + 0.28 * Math.sin(t * 14 + u.id)
    ellipse(u.x, u.y + h * .19 + terrainOffset(u), w * (.54 + .06 * fp), w * (.22 + .03 * fp), 'rgba(255,56,24,' + (0.20 * fp).toFixed(2) + ')', 'rgba(255,96,36,' + (0.78 * fp).toFixed(2) + ')')
  }
  if (sel.includes(u)) {
    ellipse(u.x, u.y + h * .16 + terrainOffset(u), w * .56, w * .25, u.enemy ? '#ff6a2818' : '#70d8ff18', u.enemy ? '#ff7c3a' : '#7ae2ff')
  }
  if (a.naturalWidth) {
    c.save()
    if (u.k === 9 && u.transform) {
      drawTransformingBarge(c, u, u.x - w / 2, y - h, w, h, t)
    } else if (u.k === 9 && typeof drawBargeWithBridge === 'function') {
      c.translate(u.x, u.y + h * .26)
      drawBargeWithBridge(c, w, h, 1, t, u.id)
    } else if (u.build) {
      c.globalAlpha = .38; paintSprite(c, a, u.x - w / 2, y - h, w, h); c.globalAlpha = 1
      c.beginPath(); c.rect(u.x - w / 2, y - h * (1 - u.build / D[k][8]), w, h); c.clip()
      paintSprite(c, a, u.x - w / 2, y - h, w, h)
    } else if (k === 41 && u.emerge) {
      // Dramatic 3D Depth-Masked Chasm Emergence: Balrog rises vertically from the molten abyss behind chasm_front_rim.png!
      const em = u.emerge, prog = em.prog
      const cw = D[40][1], ch = cw * (art[40].naturalHeight || 344) / (art[40].naturalWidth || 400)
      const chasmTopY = em.chasmY + ch * .26 - ch
      if (prog < 0.72) {
        const rise = ease(prog / 0.72)
        const sinkY = h * 0.94 * (1 - rise)
        // Roaring upward volcanic magma light from pit floor onto the emerging Balrog
        if (typeof drawCachedGlow === 'function') {
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.72 * Math.sin(clamp(prog / 0.72, 0, 1) * Math.PI)
          drawCachedGlow(c, em.chasmX, chasmTopY + ch * 0.62, cw * 0.44, '#ff5210', '#fff4ba')
          c.restore()
        }
        // Clip cleanly at the chasm pit depth line so Balrog's lower legs stay hidden down inside the abyss!
        c.save()
        c.beginPath()
        c.rect(em.chasmX - w * 1.4, chasmTopY - h * 1.5, w * 2.8, h * 1.5 + ch * 0.73)
        c.clip()
        drawMobile(c, u, u.x - w / 2, y - h + sinkY, w, h, t)
        c.restore()
        // Composite the jagged front basalt rim OVER the rising Balrog for authentic 3D pit occlusion!
        if (chasmFrontRimArt.naturalWidth) {
          paintSprite(c, chasmFrontRimArt, em.chasmX - cw / 2, chasmTopY, cw, ch)
        }
      } else {
        drawMobile(c, u, u.x - w / 2, y - h, w, h, t)
        if (prog < 0.82 && chasmFrontRimArt.naturalWidth) {
          c.save(); c.globalAlpha = clamp(1 - (prog - 0.72) / 0.10, 0, 1)
          paintSprite(c, chasmFrontRimArt, em.chasmX - cw / 2, chasmTopY, cw, ch)
          c.restore()
        }
      }
    } else if (D[k][3]) {
      drawMobile(c, u, u.x - w / 2, y - h, w, h, t)
    } else if (k === 38) {
      // Wall Trebuchet: heavy counterweight recoil compression & damped timber settle on the stone bastion!
      const swAge = t - (u.swingTime ?? -10)
      let kick = 0, vib = 0
      if (swAge >= 0 && swAge < .78) {
        const env = Math.exp(-swAge * 4.8)
        kick = Math.sin(Math.min(1, swAge / .22) * Math.PI) * env
        vib = Math.sin(swAge * 36) * env * 0.025
      }
      const flipT = Math.cos(u.facing || 0) < 0
      c.translate(u.x, y)
      if (flipT) c.scale(-1, 1)
      c.translate(-kick * 3.5, kick * 2.2)
      c.rotate(kick * .065 + vib)
      c.scale(1 + kick * .038, 1 - kick * .048)
      paintSprite(c, a, -w / 2, -h, w, h)
    } else {
      paintSprite(c, a, u.x - w / 2, y - h, w, h)
      if (typeof structureFX === 'function') structureFX(c, u, u.x - w / 2, y - h, w, h, t)
    }
    c.restore()
    if (k === 28 && typeof drawMumakilCargoVisuals === 'function') drawMumakilCargoVisuals(u, u.x, y - h, w, h)
    if (isHero(u) && typeof drawHeroOverlay === 'function') drawHeroOverlay(u, u.x, y - h * .5, w, h)
    if (u.fireBurn && typeof drawFireOverlay === 'function') drawFireOverlay(c, u.x, y, w, h, u.fireBurn, u.id)
    if (u.stun > 0 && typeof drawStunOverlay === 'function') drawStunOverlay(u, u.x, y - h * .82, w)
    if (u.h < maxHp(u) * .45 && w > 64) smoke(u.x, y - h * .35, u.id)
  }
  const mh = maxHp(u)
  if (k === 44 && (sel.includes(u) || true)) {
    // Spectral emerald infinity bar over Army of the Dead clusters!
    const l = 50, barY = y - h - 11
    c.save()
    c.fillStyle = '#0c1c18'; c.fillRect(u.x - l / 2 - 1, barY - 1, l + 2, 7)
    c.strokeStyle = '#42ff9e'; c.lineWidth = 1 / Math.max(1, s); c.strokeRect(u.x - l / 2 - 1, barY - 1, l + 2, 7)
    c.fillStyle = '#42ff9e'; c.fillRect(u.x - l / 2, barY, l, 5)
    c.fillStyle = '#d8fff0'; c.font = 'bold ' + Math.max(9, 10 / Math.max(1, s * .6)) + 'px Georgia'; c.textAlign = 'center'
    c.fillText('∞', u.x, barY - 3)
    c.restore()
  } else if (k !== 8 && (sel.includes(u) || u.h < mh || k === 28 || k === 29 || isHero(u) || u.build || u.transform)) {
    const wkMounted = isMountedWitchKing(u)
    const l = clamp(w * (wkMounted ? .52 : .62), isHero(u) ? 44 : 28, 120)
    const barH = wkMounted ? 13 : (isHero(u) || k === 28 ? 9 : 6)
    const barY = y - h - (wkMounted ? 14 : 11)
    c.fillStyle = '#12171e'; c.fillRect(u.x - l / 2 - 1, barY - 1, l + 2, barH)
    if (isHero(u)) { c.strokeStyle = '#f5cf6e'; c.lineWidth = 1 / Math.max(1, s); c.strokeRect(u.x - l / 2 - 1, barY - 1, l + 2, barH) }
    const ratio = u.build ? 1 - u.build / D[k][8] : u.transform ? 1 - u.transform.left / u.transform.total : u.h / mh
    c.fillStyle = u.transform ? '#ffb84d' : wkMounted ? '#c848ff' : u.enemy ? '#f05838' : '#59e2a4'
    c.fillRect(u.x - l / 2, barY, l * clamp(ratio, 0, 1), 4)
    if (wkMounted) {
      // Second full crimson ground health bar waiting in reserve once Fellbeast falls!
      c.fillStyle = '#f05838'
      c.fillRect(u.x - l / 2, barY + 5, l, 3)
      if (typeof HERO_INFO !== 'undefined') {
        const info = HERO_INFO[k], charge = 1 - clamp((u.powerCd || 0) / info.cooldown, 0, 1)
        c.fillStyle = charge >= 1 ? '#ffe066' : info.color
        c.fillRect(u.x - l / 2, barY + 9, l * charge, 2.5)
      }
    } else if (isHero(u) && typeof HERO_INFO !== 'undefined') {
      const info = HERO_INFO[k], charge = 1 - clamp((u.powerCd || 0) / info.cooldown, 0, 1)
      c.fillStyle = charge >= 1 ? '#ffe066' : info.color
      c.fillRect(u.x - l / 2, barY + 5, l * charge, 2.5)
    } else if (k === 28) {
      // 6 cargo pips beneath Mûmakil HP bar!
      const n = u.cargo?.length || 0, pipW = (l - 5) / 6
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i < n ? '#ffbe4a' : '#2a2220'
        c.fillRect(u.x - l / 2 + i * (pipW + 1), barY + 5, pipW, 2.5)
      }
    }
  }
}

function draw(forceUI = true) {
  landingCamera(); followTrade(); view()
  const d = field.width / W
  _paintScale = s * d
  const halfW = W / (2 * s), halfH = H / (2 * s)
  const cyOff = (T - B) / (2 * s)
  viewRect.x0 = Math.max(0, cam.x - halfW - 12)
  viewRect.y0 = Math.max(0, cam.y - halfH - cyOff - 12)
  viewRect.x1 = Math.min(MW, cam.x + halfW + 12)
  viewRect.y1 = Math.min(MH, cam.y + halfH - cyOff + 12)

  // Rebuild offscreen static backdrop (pre-baked terrain pyramid + Mount Mindolluin + mt_base.png)
  // whenever camera/zoom changes OR close-up high-res refinement tiles are still finishing!
  const mtReady = (typeof mtArt !== 'undefined' && mtArt.base.naturalWidth) ? 1 : 0
  const groundReady = groundAssetsReady() ? 1 : 0
  const prebaked = groundPrebakeDone ? 1 : 0
  const mtnReady = mindolluinArt.naturalWidth ? 1 : 0
  const propsReady = groundPropsArt.naturalWidth ? 1 : 0
  const miniReady = groundMini.naturalWidth ? 1 : 0
  const bgKey = ((cam.x * 4) | 0) + ',' + ((cam.y * 4) | 0) + ',' + ((s * 10000) | 0) + ',' + field.width + 'x' + field.height + ',' + miniReady + ',' + mtnReady + ',' + propsReady + ',' + mtReady + ',' + groundReady + ',' + prebaked
  const camMoved = _bgKey !== bgKey
  if (camMoved) _lastCamMoveMs = performance.now()
  if (camMoved || groundPending) {
    _bgKey = bgKey
    if (bgCache.width !== field.width || bgCache.height !== field.height) {
      bgCache.width = field.width; bgCache.height = field.height
    }
    bgCtx.setTransform(d, 0, 0, d, 0, 0)
    bgCtx.translate(W / 2, (H + T - B) / 2)
    bgCtx.scale(s, s)
    bgCtx.translate(-cam.x, -cam.y)
    // All ground pyramid, Mount Mindolluin & Minas Tirith base tiles are pre-filtered offline with 'high' quality;
    // GPU bilinear ('low') avoids CPU Lanczos-3 stalls and keeps panning locked at 60 FPS!
    bgCtx.imageSmoothingEnabled = true
    bgCtx.imageSmoothingQuality = 'low'
    const vx0 = viewRect.x0, vy0 = viewRect.y0, vw = viewRect.x1 - vx0, vh = viewRect.y1 - vy0
    if (vw > 0 && vh > 0) {
      if (!groundPrebakeDone) {
        if (groundMini.naturalWidth) {
          const lsw = groundMini.naturalWidth, lsh = groundMini.naturalHeight
          bgCtx.drawImage(groundMini, vx0 / MW * lsw, vy0 / MH * lsh, vw / MW * lsw, vh / MH * lsh, vx0, vy0, vw, vh)
        } else {
          bgCtx.fillStyle = '#4a542c'
          bgCtx.fillRect(vx0, vy0, vw, vh)
        }
      }
      drawGroundDetail(bgCtx, viewRect, _paintScale, camMoved, !!forceUI)
    }
    // Fallback draw only before terrain pre-bake completes (once pre-baked, both are fused into ground pyramid with 0 overdraw!)
    if (!groundPrebakeDone) {
      if (mindolluinArt.naturalWidth && typeof MT_MINDOLLUIN_META !== 'undefined') {
        const mm = MT_MINDOLLUIN_META
        if (viewRect.x0 < mm.wx + mm.ww && viewRect.x1 > mm.wx && viewRect.y0 < mm.wy + mm.wh && viewRect.y1 > mm.wy) {
          const mSrc = typeof getMipLevel === 'function' ? getMipLevel(mindolluinArt, mm.ww * _paintScale, mm.wh * _paintScale) : mindolluinArt
          bgCtx.drawImage(mSrc, mm.wx, mm.wy, mm.ww, mm.wh)
        }
      }
      if (typeof drawMinasTirithBase === 'function') drawMinasTirithBase(bgCtx, viewRect, _paintScale)
    }
  } else if (groundPrebakeDone && _paintScale > 1.45) {
    // Opportunistically prefetch 1 offscreen border tile into cache while idle at close zoom!
    prefetchGroundBorder(viewRect, _paintScale)
  }

  // 1:1 unscaled integer device-pixel copy of the static world + Minas Tirith base!
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.drawImage(bgCache, 0, 0)

  // Restore world camera transform & fast hardware-bilinear filtering for dynamic entities!
  const _shk = typeof getCameraShakeOffset === 'function' ? getCameraShakeOffset() : { x: 0, y: 0 }
  c.setTransform(d, 0, 0, d, 0, 0); c.translate(W / 2 + _shk.x, (H + T - B) / 2 + _shk.y); c.scale(s, s); c.translate(-cam.x, -cam.y)
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'
  if (typeof drawLakeSparkles === 'function') drawLakeSparkles()
  drawTracks()
  if (typeof drawCraters === 'function') drawCraters()
  if (typeof drawBattlefieldWrecks === 'function') drawBattlefieldWrecks(c)
  drawWorkOrders()

  // Show Minas Tirith multi-level terrace highlights when placing a Good city building!
  if (buildingMode() && GOOD_CITY_BUILDINGS.has(+mode)) {
    const ct = MT || MINAS_TIRITH_CENTER
    c.save(); c.setLineDash([10 / s, 7 / s]); c.strokeStyle = '#ffe8a8aa'; c.lineWidth = 2.2 / s
    for (const [r, el] of [[642, 38], [452, 118], [274, 194]]) {
      c.beginPath(); c.ellipse(ct.x, ct.y - el, r, r * .72, 0, -0.80, 2.70); c.stroke()
    }
    c.restore()
  }

  // Draw Minas Tirith protective Great Gate Bulwark aura around Summit Citadel when Gate stands
  const hasMtInView = viewRect.x0 < 3050 && viewRect.x1 > 950 && viewRect.y0 < 2000
  if (hasMtInView && greatGates().length > 0 && citadel()) {
    const ct = citadel(), p = .6 + .4 * Math.sin(t * 2.2)
    c.save(); c.globalAlpha = .16 * p; c.strokeStyle = '#e8f4ff'; c.lineWidth = 3.5 / s
    c.beginPath(); c.ellipse(ct.x, ct.y - 252, 178, 108, 0, 0, Math.PI * 2); c.stroke(); c.restore()
  }

  const mobCull = isMobilePerf()
  const halfVisY = (H - T - B) / (2 * s)
  const bigVisX = halfW + (mobCull ? 360 : 540), bigVisY = halfVisY + (mobCull ? 360 : 540)
  const smVisX = halfW + (mobCull ? 115 : 220), smVisY = halfVisY + (mobCull ? 145 : 240)
  const visible = [], wallYMap = new Map()
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    const big = u.k === 37 || !D[u.k][3] || D[u.k][1] >= 120
    const vx = big ? bigVisX : smVisX, vy = big ? bigVisY : smVisY
    if (Math.abs(u.x - cam.x) < vx && Math.abs(u.y - cam.y) < vy) {
      visible.push(u)
      if (u.k === 37 && u.wallSlotId) wallYMap.set(u.wallSlotId, u.y)
    }
  }
  const gateCentre = mtPt(746, MT_STAIRS[0].aCenter)
  const mainGate = visible.find(u => u.k === 1 && !u.archSlotId && Math.hypot(u.x - gateCentre.x, u.y - gateCentre.y) < 42)
  const activeArches = hasMtInView && typeof MT_ARCH_SLOTS !== 'undefined' ? MT_ARCH_SLOTS.filter(sl => isArchActive(sl)) : []
  const hasMtLvl = typeof mtLevelAt === 'function'
  const lowerItems = [], summitItems = [], flyingVisible = [], airborneRagUnits = []
  for (let i = 0; i < visible.length; i++) {
    const u = visible[i]
    if (isFlying(u)) { shadow(u); flyingVisible.push(u); continue }
    if (u.ragdoll && u.ragdoll.z >= 10) { shadow(u); airborneRagUnits.push(u); continue }
    const lvl4 = hasMtLvl && mtLevelAt(u) === 4
    if (lvl4) { summitItems.push(u); continue }
    shadow(u)
    // Precompute painter's sort Y once in O(1) using _unitMap (zero units.find inside .sort()!)
    let sy = u.y
    if (u.mountedWallId) {
      const wu = _unitMap.get(u.mountedWallId)
      const ar = u.mountedArchId && typeof archSlotById === 'function' ? archSlotById(u.mountedArchId) : null
      sy = Math.max(u.y, wu ? wu.y : u.y, ar ? ar.y + 4 : -1e9) + 36
    } else if (u.k === 38 && u.trebSlotId && typeof trebSlotById === 'function') {
      const ts = trebSlotById(u.trebSlotId)
      const wy = ts ? (wallYMap.get(ts.wallSlotId) ?? u.y) : u.y
      sy = Math.max(u.y, wy) + 36
    } else if (u.k === 2 && u.wallTowerSlotId && typeof towerSlotById === 'function') {
      const ts = towerSlotById(u.wallTowerSlotId)
      let wy = u.y
      if (ts && ts.wallIds) for (let wi = 0; wi < ts.wallIds.length; wi++) wy = Math.max(wy, wallYMap.get(ts.wallIds[wi]) ?? -1e9)
      sy = Math.max(u.y, wy) + 44
    } else if (u.k === 45 && u.dockedWallId) {
      const wu = _unitMap.get(u.dockedWallId)
      sy = Math.max(u.y, wu ? wu.y : u.y) + 28
    } else if (u.k === 1) {
      sy = u.archSlotId ? u.y + 4 : u.y + 24
    }
    if (mainGate && D[u.k][3] && !u.mountedWallId && Math.abs(u.x - mainGate.x) < 130 && Math.abs(u.y - mainGate.y) < 140) {
      const pos = mtPolar(u)
      if (Math.abs(angDiff(pos.a, MT_STAIRS[0].aCenter)) < .17) {
        const order = mainGate.y + 24
        sy = pos.r < MT_WALLS[0].rOut + 5 ? Math.min(sy, order - 1) : Math.max(sy, order + 1)
      }
    }
    // Depth-sort units passing beneath active Level 2 & Level 3 curved stairway archways!
    if (activeArches.length && D[u.k][3] && !u.mountedWallId) {
      for (let ai = 0; ai < activeArches.length; ai++) {
        const sl = activeArches[ai]
        if (Math.abs(u.x - sl.x) > 130 || Math.abs(u.y - sl.y) > 130) continue
        const pos = mtPolar(u)
        const halfA = (sl.stair ? sl.stair.halfSpan : 0.145) + 0.04
        if (Math.abs(angDiff(pos.a, sl.aCenter)) < halfA) {
          const aOrder = sl.y + 4
          if (sl.id === 'arch_s12_e') {
            if (pos.r >= sl.rIn - 6 && pos.r <= sl.rOut + 6) sy = Math.min(sy, aOrder - 1)
          } else {
            sy = pos.r < sl.rOut + 4 ? Math.min(sy, aOrder - 1) : Math.max(sy, aOrder + 1)
          }
        }
      }
    }
    u._sortY = (typeof osgBridgeLift === 'function' && osgBridgeLift(u) > 4) ? Math.max(sy, 2075) : sy
    lowerItems.push(u)
  }
  // Push standalone active curved stone stairway archways (skipping any slot drawn by a built/building Archway Gate!)
  for (let ai = 0; ai < activeArches.length; ai++) {
    const sl = activeArches[ai]
    if (!archGateUnitOnSlot(sl.id)) lowerItems.push({ isArch: true, slot: sl, y: sl.y, _sortY: sl.y + 4 })
  }
  if (typeof drawDeathFalls === 'function') drawDeathFalls()
  if (typeof drawRagdollsGround === 'function') drawRagdollsGround()

  for (const route of activeRoutesAll()) {
    const p = tradePosition(route)
    if (!p) continue
    const tr = { ...p, route, _sortY: p.y }
    if (tr.air) flyingVisible.push(tr)
    else lowerItems.push(tr)
  }
  if (typeof OSGILIATH_RUINS !== 'undefined') {
    const rVisX = halfW + 380, rVisY = (H - T - B) / (2 * s) + 380
    for (let i = 0; i < OSGILIATH_RUINS.length; i++) {
      const r = OSGILIATH_RUINS[i]
      if (Math.abs(r.x - cam.x) < rVisX && Math.abs(r.y - cam.y) < rVisY) {
        lowerItems.push({ ...r, isRuin: true, _sortY: r.y })
      }
    }
  }
  if (typeof FLAMING_HOMESTEADS !== 'undefined') {
    const hVisX = halfW + 420, hVisY = (H - T - B) / (2 * s) + 460
    for (let i = 0; i < FLAMING_HOMESTEADS.length; i++) {
      const hs = FLAMING_HOMESTEADS[i]
      if (Math.abs(hs.x - cam.x) < hVisX && Math.abs(hs.y - cam.y) < hVisY) {
        lowerItems.push({ ...hs, isHomestead: true, _sortY: hs.y })
      }
    }
  }
  if (hasMtInView && typeof drawMinasTirithProw === 'function') {
    const py = (typeof MT !== 'undefined' ? MT.y : 1070) + 240
    lowerItems.push({ isProw: true, y: py, _sortY: py })
    if (typeof drawWhiteTreeOfGondor === 'function') {
      const tx = MT.x + Math.cos(MT.prowAng) * 194
      const ty = MT.y + Math.sin(MT.prowAng) * 194 * MT.ry
      summitItems.push({ isWhiteTree: true, x: tx, y: ty })
    }
  }

  lowerItems.sort((a, b) => a._sortY - b._sortY)
  if (summitItems.length > 1) summitItems.sort((a, b) => a.y - b.y)
  if (flyingVisible.length > 1) flyingVisible.sort((a, b) => a.y - b.y)

  for (let i = 0; i < landings.length; i++) drawLandingOne(landings[i])
  if (typeof drawBlackShip === 'function') drawBlackShip()
  if (typeof drawOsgiliathBridgeSpan === 'function') drawOsgiliathBridgeSpan(c)
  for (let i = 0; i < lowerItems.length; i++) {
    const o = lowerItems[i]
    if (o.isProw) drawMinasTirithProw()
    else if (o.isArch) drawStairArchway(c, o.slot)
    else if (o.isRuin) drawOsgiliathRuin(o)
    else if (o.isHomestead) drawFlamingHomestead(o)
    else if (o.route) drawTrader(o.route, o)
    else sprite(o)
  }
  if (typeof drawGrondChains === 'function') drawGrondChains(c)
  if (typeof drawWallAndTrebGuides === 'function') drawWallAndTrebGuides()

  // Draw Level 4 Citadel Summit (Tower of Ecthelion + White Tree of Gondor + heroes/troops on Summit & Jutting Prow Deck!)
  for (let i = 0; i < summitItems.length; i++) if (!summitItems[i].isWhiteTree) shadow(summitItems[i])
  for (let i = 0; i < summitItems.length; i++) {
    if (summitItems[i].isWhiteTree) drawWhiteTreeOfGondor()
    else sprite(summitItems[i])
  }
  if (typeof drawDenethorSpireRun === 'function') drawDenethorSpireRun(c, 'summit')

  drawSalvage()
  if (typeof drawProjectiles === 'function') drawProjectiles()
  if (typeof drawRagdollsAir === 'function') drawRagdollsAir()
  if (typeof drawDrummerFalls === 'function') drawDrummerFalls(c)
  for (let i = 0; i < airborneRagUnits.length; i++) sprite(airborneRagUnits[i])
  if (typeof drawExplosions === 'function') drawExplosions()
  if (typeof drawDenethorSpireRun === 'function') drawDenethorSpireRun(c, 'fall')
  for (const o of flyingVisible) { if (o.route) drawTrader(o.route, o); else sprite(o) }
  if (typeof drawHeroFX === 'function') drawHeroFX()
  drawAir()
  drawRallyPoints()
  if (typeof drawEnhancementOverlays === 'function') drawEnhancementOverlays(c)

  if (mark && t - mark.t < .8) ellipse(mark.x, mark.y, 20, 10, 'transparent', activeSide === 'mordor' ? '#ff7a33' : '#70dcff')
  if (formationMarks && t - formationMarks.t < 1.35) {
    const fAge = (t - formationMarks.t) / 1.35
    const fCol = formationMarks.side === 'mordor' ? '#ff8b42' : '#7ae8ff'
    const fFill = formationMarks.side === 'mordor' ? 'rgba(255,122,51,0.22)' : 'rgba(112,220,255,0.22)'
    c.save()
    c.globalAlpha = (1 - fAge) * .85
    for (let i = 0; i < formationMarks.pts.length; i++) {
      const fp = formationMarks.pts[i]
      ellipse(fp.x, fp.y, 8, 4.2, fFill, fCol)
    }
    c.restore()
  }
  if (selectPulse) {
    const age = (performance.now() - selectPulse.t) / 500
    if (age >= 1) selectPulse = null
    else {
      const e = 1 - Math.pow(1 - age, 3), rr = Math.max(24, selectPulse.r * e)
      c.save(); c.globalAlpha = (1 - age) * .42
      ellipse(selectPulse.x, selectPulse.y, rr, rr * .48, selectPulse.side === 'mordor' ? '#ff642814' : '#58d8ff14', selectPulse.side === 'mordor' ? '#ff8548' : '#7ae8ff')
      c.restore()
    }
  }
  if (buildingMode()) {
    const k = +mode
    if (k === 37) {
      // Curved wall ghost already rendered in drawWallAndTrebGuides(); draw clear tier placement label!
      const sl = typeof nearestWallSlot === 'function' ? nearestWallSlot(mouse, 190, true) : null
      const tx = sl ? sl.x : mouse.x, ty = sl ? sl.y - sl.elevTop - 22 : mouse.y - 45
      c.save(); c.translate(tx, ty); c.scale(1 / s, 1 / s)
      c.font = 'bold 12px Arial'; c.textAlign = 'center'
      const lbl = sl ? sl.label + ' (Click to Build)' : 'Move onto any highlighted Level 1–3 Wall Arc'
      c.fillStyle = '#0f1822e4'; c.fillRect(-132, -12, 264, 22)
      c.fillStyle = sl ? '#8ef5be' : '#ffd28a'; c.fillText(lbl, 0, 3); c.restore()
    } else if (k === 38) {
      // Magnetic snap ghost for Wall Trebuchet atop any open Wall Trebuchet Bastion Pad!
      const ts = typeof nearestTrebSlot === 'function' ? nearestTrebSlot(mouse, 175) : null
      const ok = validSite(mouse, 38)
      const pt = ts ? { x: ts.x, y: ts.y, elevation: ts.elev } : mouse
      sprite({ ...pt, k: 38, h: D[38][2], build: D[38][8], enemy: false })
      const elOff = terrainOffset(pt)
      ellipse(pt.x, pt.y + elOff, 46, 28, 'transparent', ok ? '#3be090' : '#ea4035')
      c.save(); c.translate(pt.x, pt.y + elOff - 62); c.scale(1 / s, 1 / s)
      c.font = 'bold 12px Arial'; c.textAlign = 'center'
      const lbl = !hasGoodBuilding(6) ? 'Build Siege Workshop first!' : !ts ? 'Place on a glowing Wall Trebuchet Pad' : !isWallSlotBuilt(ts.wallSlotId) ? 'Build Level ' + ts.lvl + ' Wall here first' : trebUnitOnSlot(ts.id) ? 'Bastion Occupied' : 'Place Wall Trebuchet (Level ' + ts.lvl + ')'
      c.fillStyle = '#0f1822e4'; c.fillRect(-124, -12, 248, 22)
      c.fillStyle = ok ? '#8ef5be' : '#ff8c7a'; c.fillText(lbl, 0, 3); c.restore()
    } else if (k === 2) {
      // Gondor Watchtower: magnetically snap into any open Wall Watchtower Socket on Levels 1, 2 & 3!
      const wt = typeof nearestTowerSlot === 'function' ? nearestTowerSlot(mouse, 128, true) : null
      const ok = validSite(mouse, 2)
      const pt = wt ? { x: wt.x, y: wt.y, elevation: wt.elevBase, wallTowerSlotId: wt.id } : mouse
      sprite({ ...pt, k: 2, h: D[2][2], build: D[2][8], enemy: false })
      const elOff = terrainOffset(pt)
      ellipse(pt.x, pt.y + elOff, 44, 24, 'transparent', ok ? '#3be090' : '#ea4035')
      c.save(); c.translate(pt.x, pt.y + elOff - 85); c.scale(1 / s, 1 / s)
      c.font = 'bold 12px Arial'; c.textAlign = 'center'
      const lbl = wt ? 'Embed Watchtower in Level ' + wt.lvl + ' Wall (+180 HP, +' + (wt.lvl === 3 ? 155 : wt.lvl === 2 ? 105 : 55) + ' range)' : ok ? 'Place Field Watchtower' : 'Snap to a glowing Wall Tower socket or clear ground'
      c.fillStyle = '#0f1822e4'; c.fillRect(-156, -12, 312, 22)
      c.fillStyle = ok ? '#8ef5be' : '#ff8c7a'; c.fillText(lbl, 0, 3); c.restore()
    } else if (k === 1) {
      // Great Gate / Inner Archway Gate: magnetically snap inside ANY active open Stairway Archway!
      const ag = typeof nearestArchGateSlot === 'function' ? nearestArchGateSlot(mouse, 155, true) : null
      const ok = validSite(mouse, 1)
      if (ag && typeof drawArchwayGate === 'function') {
        drawArchwayGate(c, { archSlotId: ag.id }, true)
        const by = ag.y - ag.elevBase - 12
        ellipse(ag.x, by, 48, 25, 'transparent', '#3be090')
        c.save(); c.translate(ag.x, ag.y - ag.elevTop - 28); c.scale(1 / s, 1 / s)
        c.font = 'bold 12px Arial'; c.textAlign = 'center'
        c.fillStyle = '#0f1822e4'; c.fillRect(-150, -12, 300, 22)
        c.fillStyle = '#8ef5be'; c.fillText('Build Level ' + ag.lvl + ' Archway Gate (Blocks enemy ascent)', 0, 3); c.restore()
      } else {
        sprite({ ...mouse, k: 1, h: D[1][2], build: D[1][8], enemy: false })
        const elOff = terrainOffset({ x: mouse.x, y: mouse.y })
        ellipse(mouse.x, mouse.y + elOff, D[1][1] * .46, D[1][1] * .21, 'transparent', ok ? '#3be090' : '#ea4035')
        c.save(); c.translate(mouse.x, mouse.y + elOff - 65); c.scale(1 / s, 1 / s)
        c.font = 'bold 12px Arial'; c.textAlign = 'center'
        const lbl = ok ? 'Place Outer Great Gate' : 'Snap to a glowing Stairway Archway or outer wall'
        c.fillStyle = '#0f1822e4'; c.fillRect(-150, -12, 300, 22)
        c.fillStyle = ok ? '#8ef5be' : '#ff8c7a'; c.fillText(lbl, 0, 3); c.restore()
      }
    } else {
      const ok = validSite(mouse, k)
      sprite({ ...mouse, k, h: D[k][2], build: D[k][8], enemy: MORDOR_TYPES.has(k) })
      const elOff = terrainOffset({ x: mouse.x, y: mouse.y })
      ellipse(mouse.x, mouse.y + elOff, D[k][1] * .46, D[k][1] * .21, 'transparent', ok ? '#3be090' : '#ea4035')
      if (typeof mtLevelAt === 'function' && mtLevelAt(mouse) >= 1) {
        const lv = mtLevelAt(mouse)
        c.save(); c.translate(mouse.x, mouse.y + elOff - 55); c.scale(1 / s, 1 / s)
        c.font = 'bold 12px Arial'; c.textAlign = 'center'
        const lbl = ok ? 'Minas Tirith Level ' + lv + (lv >= 2 ? ' (+' + (lv === 3 ? 105 : 60) + ' range)' : ' — Lower Ward') : 'Blocked (wall / stairs / prow)'
        c.fillStyle = '#0f1822e0'; c.fillRect(-102, -12, 204, 22)
        c.fillStyle = ok ? '#8ef5be' : '#ff8c7a'; c.fillText(lbl, 0, 3); c.restore()
      }
    }
  }
  if (bargeDropMode()) {
    const ok = validBargeSite(mouse)
    c.save(); c.globalAlpha = .62
    const w = D[9][1], h = w * 423 / 438
    c.translate(mouse.x, mouse.y)
    if (typeof drawBargeWithBridge === 'function') drawBargeWithBridge(c, w, h, 1, t, 0)
    c.restore()
    ellipse(mouse.x, mouse.y, 125, 58, ok ? '#ff983820' : '#dc3b3222', ok ? '#ffbe55' : '#e03e34')
  }
  if (powerMode() && typeof drawPowerPreview === 'function') drawPowerPreview()
  if (mode === 'mumakCharge' && typeof drawMumakChargePreview === 'function') drawMumakChargePreview()
  if (drag?.moved && drag.box) {
    const w = rawMouse.x - drag.x, h = rawMouse.y - drag.y
    c.save()
    c.fillStyle = activeSide === 'mordor' ? '#ff642824' : '#58d8ff24'; c.fillRect(drag.x, drag.y, w, h)
    c.strokeStyle = activeSide === 'mordor' ? '#4a1810' : '#0a3852'; c.lineWidth = 3 / s; c.strokeRect(drag.x, drag.y, w, h)
    c.strokeStyle = activeSide === 'mordor' ? '#ff9452' : '#80f0ff'; c.lineWidth = 1.5 / s; c.strokeRect(drag.x, drag.y, w, h)
    for (const u of boxedUnits(drag, rawMouse)) ellipse(u.x, u.y + terrainOffset(u), 7 / s, 4 / s, activeSide === 'mordor' ? '#ff844888' : '#5ce4ff88', '#14181e')
    c.restore()
  }
  drawEmbers(d)
  if (typeof drawWeatherAtmosphere === 'function') drawWeatherAtmosphere(c, W, H)
  drawUnitIcons()
  drawLongPressRing()
  const nowMs = performance.now(), mobPerf = isMobilePerf()
  if (forceUI || (!document.body.classList.contains('mobile-map-hidden') && nowMs - _lastMiniMs >= (mobPerf ? (camMoved ? 120 : 180) : (camMoved ? 75 : 110)))) { _lastMiniMs = nowMs; minimap() }
  const curSelId = sel[0] ? sel[0].id : -1
  if (forceUI || cache === '' || curSelId !== _lastSelId || sel.length !== _lastSelLen || mode !== _lastMode || nowMs - _lastHudMs >= (mobPerf ? 200 : 100)) {
    _lastHudMs = nowMs; _lastSelId = curSelId; _lastSelLen = sel.length; _lastMode = mode
    hud()
  }
}

const miniLand = document.createElement('canvas')
function minimap() {
  if (!miniLand.ready && groundMini.naturalWidth) {
    miniLand.width = 420; miniLand.height = 240
    const g = miniLand.getContext('2d'); g.fillStyle = '#15303d'; g.fillRect(0, 0, 420, 240); g.globalAlpha = .86; g.drawImage(groundMini, 0, 0, 420, 240)
    g.globalAlpha = 1
    if (typeof MT !== 'undefined') {
      g.strokeStyle = '#efeae0'; g.lineWidth = 1.6; g.fillStyle = 'rgba(235,230,218,0.34)'
      g.beginPath(); g.moveTo(MT.x * mx, MT.y * my); g.ellipse(MT.x * mx, MT.y * my, 755 * mx, 755 * .72 * my, 0, -0.80, 2.70); g.closePath(); g.fill(); g.stroke()
      g.beginPath(); g.ellipse(MT.x * mx, MT.y * my, 545 * mx, 545 * .72 * my, 0, -0.80, 2.70); g.stroke()
      g.beginPath(); g.ellipse(MT.x * mx, MT.y * my, 360 * mx, 360 * .72 * my, 0, -0.80, 2.70); g.stroke()
      g.beginPath(); g.ellipse(MT.x * mx, MT.y * my, 190 * mx, 190 * .72 * my, 0, 0, Math.PI * 2); g.stroke()
    }
    miniLand.ready = true
  }
  m.drawImage(miniLand, 0, 0)
  for (const u of units) {
    m.fillStyle = isHero(u) ? '#ffe04d' : u.enemy ? '#ff552e' : u.k === 8 ? '#ffcf58' : '#7ae8ff'
    const r = isHero(u) ? 4.5 : !D[u.k][3] ? 4.8 : u.k === 28 || u.k === 29 ? 4.2 : 2.8
    const x = u.x * mx - r, y = u.y * my - r
    m.lineWidth = 1; m.strokeStyle = '#141a20'; m.fillRect(x, y, 2 * r, 2 * r); m.strokeRect(x, y, 2 * r, 2 * r)
  }
  tradeMarkers(); beacon()
  m.strokeStyle = 'white'; m.lineWidth = 2
  m.strokeRect((cam.x - W / 2 / s) * mx, (cam.y - (H - T - B) / 2 / s) * my, W / s * mx, (H - T - B) / s * my)
}

const icons = [
  '<circle cx="12" cy="12" r="10" fill="#e8be56"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="#8a5f1f" stroke-width="1.5"/><path d="M12 6v12M8.5 9.5Q12 7 15.5 9.5M8.5 14.5Q12 17 15.5 14.5" fill="none" stroke="#704c14" stroke-width="1.5"/>',
  '<path fill="#9eb0be" d="M3 16 7 7l10-3 5 6-4 8-11 3Z"/><path fill="#dde7ef" d="m7 7 10-3 4 5-10 3Z"/><path fill="#5d6f7e" d="m11 12 10-3-3 8-10 3Z"/>',
  '<g fill="#c8d9e8"><circle cx="12" cy="7" r="4"/><path d="M5 21v-4a7 7 0 0 1 14 0v4Z"/><circle cx="20.5" cy="10" r="2.5"/><path d="M19.5 14q4-1 4 6h-4Z"/></g>'
]
$('stock').innerHTML = icons.map((v, i) => '<b title="' + ['Gold · click for Supply Routes', 'Forged Iron & Stone · harvest Supply Stockpiles for more', 'Army Population · build Barracks, War Pits, Stables, or Forges'][i] + '"><svg width="26" height="26" viewBox="0 0 24 24">' + v + '</svg><span id="r' + i + '"></span></b>').join('')
window.addEventListener('load', () => {
  const swap = () => {
    const slot = $('r1')?.previousElementSibling
    if (!ironIconArt.naturalWidth || slot?.tagName === 'IMG') return
    const icon = ironIconArt.cloneNode()
    icon.alt = 'Iron'; icon.className = 'ironIcon'
    slot.replaceWith(icon)
  }
  swap(); ironIconArt.addEventListener('load', swap, { once: true })
})

let cache = ''
function put(id, v) { const el = $(id); if (el && el.textContent !== String(v)) el.textContent = v }
function choosePass() {
  tracking = null
  if (paused) return
  const reason = airReady(activeSide); if (reason) return say(reason)
  tour = null; setBox(false); mode = mode === 'strafe' ? '' : 'strafe'
  if (mode) say(activeSide === 'mordor' ? 'Choose target corridor for Flock of Crows attack' : 'Choose target corridor for Great Eagles strafing run')
}
$('support').onclick = choosePass
for (const mId of ['mordor', 'gondor', 'versus']) {
  const b = $('m-' + mId); if (b) b.onclick = () => startMatch(mId)
}
if ($('v-mordor')) $('v-mordor').onclick = () => switchCommander('mordor')
if ($('v-gondor')) $('v-gondor').onclick = () => switchCommander('gondor')
if ($('swapTab')) $('swapTab').onclick = () => switchCommander(activeSide === 'mordor' ? 'gondor' : 'mordor')
if ($('swapPause')) $('swapPause').onclick = () => {
  pauseOnSwitch = !pauseOnSwitch; $('swapPause').setAttribute('aria-pressed', String(pauseOnSwitch))
}

const UNIT_DESC = [
  'The White City HQ · Gimli at Lv 1 · upgrades unlock Legolas, Gandalf, Rohirrim (Lv 4) & Black Ships (Lv 5)',
  'Shields Citadel (-75% dmg) · +10 cap · vulnerable to GROND',
  'White stone defence tower · Flaming Volley [Q]',
  'Minas Tirith Barracks · unlocks Gondor Soldiers & Pikemen (+16 cap)',
  'Minas Tirith Archery Range · unlocks Gondor Archers & Legolas (+12 cap)',
  'Minas Tirith Stables of Rohan · unlocks Riders of Rohan (+14 cap)',
  'Minas Tirith Siege Workshop · unlocks Gondor Ballistas & Wall Trebuchets',
  'White Beacon · unlocks Great Eagles strafing runs & air couriers',
  'War Supply Stockpile · gather Forged Iron & Stone',
  'Moored Mordor War Barge · fortify with Orc Pioneers into War Camp buildings',
  'Sauron HQ · calls Lake War Barges & upgrades unlock Gothmog & Witch-king',
  'Dark Spire · Fires searing Eye-Fire Beam · trains Nazgûl Fellbeasts & unlocks Winged Terror Raid',
  'Orc War Pits · trains Orc Warriors, Mordor Pikemen & Orc Archers (+16 cap)',
  'Siege & Harad Foundry · trains Trolls, Ballistas, Catapults, Mûmakil, GROND & Siege Towers (+14 cap)',
  'Spiked iron flame tower · Fire-Bolt Barrage [Q]',
  'Mordor War Brazier · protects War Camp (-50% dmg) & +24 cap',
  'Builds Minas Tirith facilities, harvests Iron, repairs buildings & HQs, and extinguishes fires',
  'Armored Gondor sword-and-shield infantry',
  'Silver Gondor phalanx · +120% vs Cavalry, +80% vs Mûmakil & Trolls',
  'Longbowman · arced arrows, mounts Minas Tirith Walls [G] (+range & 45% cover)',
  'Fast Rohirrim cavalry · devastating Lance Charge vs archers & siege',
  'Heavy city siege ballista · 2x damage vs beasts, Grond & buildings',
  'Fortifies War Barges, builds & repairs Mordor structures/HQs, extinguishes fires & gathers Iron',
  'Fierce Mordor scimitar infantry · can board Mûmakil',
  'Black-iron pike infantry · +120% vs Riders of Rohan · can board Mûmakil',
  'Horn-bow skirmisher · fires from atop Mûmakil howdahs when boarded!',
  'Armored Olog-hai battle troll · crushing warhammer cleave',
  'Heavy Mordor siege ballista · 2x piercing damage vs fortifications',
  'Colossal Haradrim war beast (6 howdah slots) · Barbed Tusk-Beam Charge [Q] · [E] Deploy / [R] Board',
  'Hammer of the Underworld · 4.5x siege damage vs Great Gate & Minas Tirith!',
  'Flying Ringwraith on Fellbeast · flies over lakes & weakens nearby foes',
  'Level 1 Dwarf Hero · 40% armor · Axe Leap & Earthshatter [Q]',
  'Level 2 Elven Hero · +65% vs Mûmakil/Nazgûl · Starlight Arrow Volley [Q]',
  'King Elessar · arrives aboard disguised Corsair Warship at Citadel Lv 5 & 12:00 · Royal Aura · Army of the Dead [Q]',
  'Mordor Lieutenant · Siege Rally · Warhorn Barrage [Q]',
  'Lord of the Nazgûl · 2nd full HP bar on foot · Morgul Doom [Q]',
  'Level 3 White Wizard · 2.8x vs Balrog & 2.5x vs Nazgûl (Witch-king impervious!) · Light of Valinor [Q]',
  'Minas Tirith Ring Wall · seals breaches, holds mounted Archers & Wall Trebuchet pads',
  'Wall-Mounted Counterweight Trebuchet · hurls massive AoE boulders across Pelennor Fields!',
  'The Dark Lord in full battle armour · Mace strikes crush nearby enemies.',
  'Abyssal pit of Udûn · required to upgrade Mordor War Camp to Level 4 & summons the Balrog (+12 cap)',
  'Level 4 Demon of Shadow & Flame · emerges from Fiery Chasm · Fire Whip [Q] turns units to flame & burns buildings to ash · vulnerable to Gandalf (2.8x dmg)',
  'Level 4 Marshal of the Riddermark · Cavalry Aura & Forth Eorlingas! [Q] · arrives in northern Pelennor',
  'Level 4 Shieldmaiden of Rohan · 3.0x vs Witch-king & 2.2x vs Nazgûl · I Am No Man! [Q]',
  'Immortal Spectral Oathbreaker Cluster · Infinite Health (∞) · relentless moderate ghostly strikes',
  'Troll-Pushed Mordor Siege Tower · auto-loaded with 15 Orcs · drops spiked drawbridge onto Minas Tirith outer walls!',
  'Mordor Siege Catapult · hurls flaming boulders that set troops briefly alight & ignite buildings after multiple hits · poor accuracy vs small & fast horsemen'
]

function unitDescription(k) {
  if (k === 39) return 'The Dark Lord in full battle armour · Mace strikes crush nearby enemies.'
  if (k !== 17 && k !== 23) return UNIT_DESC[k]
  return UNIT_DESC[k] + ' · Raises shield against frontal archer fire, with a ' +
    Math.round(shieldMissChance * 100) + '% chance of a fatal miss.'
}

function hud() {
  syncHeaderVars(); syncModeState(); cursor(); landingUI(); tradeHUD()
  const side = activeSide, dark = side === 'mordor'
  const airBldK = dark ? 11 : 7
  const hasAirBld = units.some(u => u.k === airBldK && !u.build && u.h > 0)
  const supBtn = $('support')
  supBtn.hidden = !hasAirBld
  if (!hasAirBld && mode === 'strafe') mode = ''
  if (hasAirBld) {
    const cd = airCooldown(side), craft = dark ? 'Flock of Crows' : 'Great Eagles'
    const iconSrc = (dark ? crowArt : eagleArt).src
    const supIcon = $('supportIcon')
    if (supIcon && supIcon.getAttribute('src') !== iconSrc) supIcon.src = iconSrc
    supBtn.classList.toggle('active', mode === 'strafe')
    const title = mode === 'strafe' ? 'Cancel strike' : craft
    const sub = mode === 'strafe' ? 'Click target' : cd ? 'Ready ' + cd + 's' : '◉ 240 · ◈ 95'
    const html = '<b>' + title + '</b><i>' + sub + '</i>'
    if ($('supportTxt').innerHTML !== html) $('supportTxt').innerHTML = html
    supBtn.title = craft + ' strafing attack · 240 gold / 95 iron'
  }
  if ($('objPowers')) $('objPowers').hidden = supBtn.hidden

  if (matchMode === 'versus' && !(typeof MP !== 'undefined' && MP.active)) {
    $('v-mordor').classList.toggle('active', side === 'mordor')
    $('v-gondor').classList.toggle('active', side === 'gondor')
    put('vs-mordor', 'Lv' + eco.mordor.baseLevel + ' · ◉' + Math.floor(eco.mordor.cash) + ' ◈' + Math.floor(eco.mordor.metal))
    put('vs-gondor', 'Lv' + eco.gondor.baseLevel + ' · ◉' + Math.floor(eco.gondor.cash) + ' ◈' + Math.floor(eco.gondor.metal))
  }

  const isOnline = typeof MP !== 'undefined' && MP.active
  const diffTag = typeof aiDiffCfg === 'function' ? ' · ' + aiDiffCfg().label + ' AI' : ''
  put('objLabel', isOnline ? '◆  Online 2P · Room ' + MP.roomCode : matchMode === 'versus' ? '◆  2-Player Human Battle' : (dark ? '◆  Eye of Sauron' : '◆  White City Defence') + diffTag)
  put('objTitle', isOnline ? (dark ? 'Armies of Sauron' : 'Gondor & Rohan') : matchMode === 'versus' ? (dark ? 'P1 · Conquer Minas Tirith' : 'P2 · Hold Minas Tirith') : dark ? 'Conquer Minas Tirith' : 'Defend Minas Tirith')
  if (dark) {
    const chainDone = BARGE_CHAIN.filter(k => units.some(u => u.k === k && !u.build && u.h > 0)).length
    const activeTr = units.find(u => u.k === 9 && u.transform)
    const chainNote = chainDone >= 4 ? 'Full Mordor Host Online' : activeTr ? 'Building ' + D[activeTr.transform.targetK][0] : nextBargeLabel()
    put('shieldStatus', '◈  Mordor Facilities ' + chainDone + '/4 · ' + chainNote)
    $('shieldStatus').style.color = chainDone >= 4 ? '#ff9d5c' : '#ffd28a'
  } else {
    const gc = greatGates().length
    const cityBuilt = [3, 4, 5, 6, 7].filter(hasGoodBuilding).length
    put('shieldStatus', (gc ? '◈  Great Gate Intact (-75% Citadel dmg)' : '◇  Great Gate Breached!') + ' · City ' + cityBuilt + '/5')
    $('shieldStatus').style.color = gc ? '#9ce6ff' : '#ff8c72'
  }
  const upg = eco[side].upgrade
  const maxLvl = typeof maxBaseLevel === 'function' ? maxBaseLevel(side) : (dark ? 4 : 5)
  const bMin = typeof BLACK_SHIPS_MIN_TIME !== 'undefined' ? BLACK_SHIPS_MIN_TIME : 720
  const tierHint = upg
    ? ' · Upgrading (' + Math.ceil(upg.left) + 's)'
    : dark
      ? (eco.mordor.baseLevel === 1 ? ' · Upgrade to unlock Heroes'
        : eco.mordor.baseLevel === 2 ? ' · Lv 3 unlocks Witch-king'
        : eco.mordor.baseLevel === 3 ? (balrogDisabled ? ' · Pelennor Siege (Balrog disabled)' : mordorChasm() ? ' · Lv 4 unlocks Balrog' : ' · Build Fiery Chasm for Lv 4 (Balrog)')
        : eco.mordor.baseLevel === 4 ? ' · Lv 5 rebuilds Osgiliath Bridge'
        : ' · Osgiliath Bridge rebuilt · Steady reinforcements!')
      : (eco.gondor.baseLevel === 1 ? ' · Gimli ready · Lv 2 unlocks Legolas'
        : eco.gondor.baseLevel === 2 ? ' · Lv 3 unlocks Gandalf the White'
        : eco.gondor.baseLevel === 3 ? ' · Lv 4 unlocks Éomer, Éowyn & Rohirrim'
        : eco.gondor.baseLevel === 4 ? ' · Lv 5 & 12:00 summons Aragorn & Dead Army'
        : eco.gondor.blackShipsTriggered ? ' · Return of the King — Black Ships arrived'
        : ' · Black Ships arrive in ' + clock(Math.max(0, bMin - t)))
  put('baseTierStatus', (dark ? 'War Camp' : 'Citadel') + ' Level ' + eco[side].baseLevel + ' / ' + maxLvl + tierHint)

  put('r0', Math.floor(eco[side].cash)); put('r1', Math.floor(eco[side].metal)); put('r2', pop(side) + '/' + cap(side))
  put('time', clock(t)); put('pause', paused ? '▶' : 'Ⅱ')

  if (matchMode === 'gondor') {
    if (!started && !$('launch')) $('wave').innerHTML = 'Build Minas Tirith facilities &nbsp; <button id="launch">Sound the Horn</button>'
    if (!started) { if (!$('launch').onclick) $('launch').onclick = () => { if (!paused) start() } }
    else put('wave', 'Lake Assault ' + Math.min(wave, 4) + ' / 4  ·  ' + (wave < 4 ? 'Next barges in ' + clock(Math.ceil(next - t)) : 'Drive Mordor back into the lakes'))
  } else if (matchMode === 'mordor') {
    const mc = mordorCamp()
    put('wave', mc ? 'Great Gate: ' + (greatGates().length ? 'Standing — bring GROND!' : 'Shattered — storm the Citadel!') : 'Fortify a landed War Barge into Mordor War Camp!')
  } else {
    put('wave', (typeof MP !== 'undefined' && MP.active)
      ? ('Online 2P · ' + (MP.opponentOnline ? 'Opponent live' : 'Waiting for opponent…'))
      : ('Active: ' + (dark ? 'P1 Armies of Sauron' : 'P2 Gondor & Rohan') + ' · Press Tab to switch'))
  }

  const u = sel[0], k = u?.k
  const allInvuln = sel.length > 0 && sel.every(isInvulnerable)
  const total = sel.reduce((a, v) => a + (isInvulnerable(v) ? 0 : maxHp(v)), 0), hp = Math.ceil(sel.reduce((a, v) => a + (isInvulnerable(v) ? 0 : v.h), 0))
  const sameKind = sel.length > 1 && sel.every(v => v.k === k)
  put('name', sel.length > 1 ? (sameKind ? sel.length + ' ' + D[k][0] + (k === 44 ? ' Clusters' : 's') : sel.length + ' units') : u ? (u.k === 1 && u.archSlotId ? 'Level ' + (u.archLvl || 2) + ' Archway Gate' : u.k === 30 && u.isNineNazgul ? 'Nazgûl of the Nine' : isMountedWitchKing(u) ? (u.fellbeastGrounded ? 'Witch-king (Grounded Mount)' : 'Witch-king (Fellbeast)') : D[k][0]) : 'No selection')
  put('side', !u ? (activeSide === 'mordor' ? 'Armies of Sauron' : 'Gondor & Rohan') : u.enemy ? 'Armies of Sauron' : k === 8 ? 'Resources' : 'Gondor & Rohan')
  const showBar = allInvuln || (total > 0 && k !== 8)
  if ($('bar')) $('bar').classList.toggle('empty', !showBar)
  $('hp').style.width = allInvuln ? '100%' : (total ? 100 * hp / total : 0) + '%'
  $('hp').style.background = allInvuln ? '#42ff9e' : (sel.length === 1 && isMountedWitchKing(u)) ? '#c848ff' : '#67ca98'
  put('health', allInvuln ? '∞ / ∞ HP · Immortal Oathbreakers' : (total && k !== 8 ? hp + ' / ' + total + ' HP' + (sel.length === 1 && isMountedWitchKing(u) ? ' · Fellbeast (2nd bar on foot)' : sel.length === 1 && u?.k === 35 ? ' · On Foot (2nd bar)' : '') : ''))

  let det = 'Select a unit, hero, or structure'
  if (u) {
    if (u.k === 9 && u.transform) det = transformStatus(u)
    else if (u.build) det = siteStatus(u)
    else if (u.jobs?.length) det = engineerStatus(u)
    else if (u.target?.k === 8) det = collecting(u) ? 'Gathering +' + yieldRate(u.target, unitSide(u)) + ' iron/s' : 'Marching to Supply Stockpile'
    else if (isEngineer(u) && u.target && !D[u.target.k][3] && u.target.enemy === u.enemy) {
      const tNm = u.target.k === 1 && u.target.archSlotId ? 'Level ' + (u.target.archLvl || 2) + ' Archway Gate' : D[u.target.k][0]
      if (u.repairing === 'douse') det = 'Extinguishing fire on ' + tNm + ' (' + Math.min(99, Math.round((u.target.fireBurn?.douse || 0) * 100)) + '%)'
      else if (u.repairing === 'repair') det = 'Repairing ' + tNm + ' (' + Math.round(100 * u.target.h / maxHp(u.target)) + '%)'
      else det = 'Heading to ' + (u.target.fireBurn ? 'extinguish fire & repair ' : 'repair ') + tNm
    }
    else if (u.k === 28) det = cargoSummary(u)
    else if (u.k === 45 && typeof siegeTowerSummary === 'function') det = siegeTowerSummary(u)
    else if (u.k === 8) det = '+' + yieldRate(u, activeSide) + ' iron/s per worker'
    else if (u.k === 7 || u.k === 11) det = airCooldown(unitSide(u)) ? 'Next air strike in ' + airCooldown(unitSide(u)) + 's' : UNIT_DESC[k]
    else if (u.k === 0 || u.k === 10) det = 'Level ' + eco[unitSide(u)].baseLevel + ' HQ · ' + UNIT_DESC[k]
    else if (u.k === 37) {
      const sl = wallSlotById(u.wallSlotId)
      const nA = wallArchersOn(u).length
      det = (sl ? sl.label : 'Minas Tirith Wall') + ' · ' + nA + '/' + (sl?.maxArchers || 4) + ' Archers Mounted' + (sl?.trebA !== null ? (trebUnitOnSlot('treb_' + sl.id) ? ' · Trebuchet Armed' : ' · Open Trebuchet Pad') : '')
    } else if (u.k === 38) det = 'Level ' + (u.trebLvl || 1) + ' Wall Artillery · Range ' + (D[38][4] + mtRangeBonus(u)) + ' · ' + UNIT_DESC[38]
    else if (u.k === 2 && u.wallTowerSlotId) det = 'Built into Level ' + (u.wallTowerLvl || 1) + ' Wall · ' + maxHp(u) + ' HP · +' + mtRangeBonus(u) + ' range · Flaming Volley [Q]'
    else if (u.k === 1 && u.archSlotId) det = 'Level ' + (u.archLvl || 2) + ' Archway Gate · ' + maxHp(u) + ' HP · Blocks enemy ascent · Auto-opens for Gondor'
    else if (u.mountedWallId) det = 'On Level ' + mtLevelAt(u) + (u.mountedArchId ? ' Archway Bridge' : ' Wall') + (mtRangeBonus(u) ? ' · +' + mtRangeBonus(u) + ' range' : '') + ' · 45% cover · Right-click wall/arch to walk · [G] Dismount'
    else det = unitDescription(k) + (inTrench(u) ? ' · In Cover' : '') + (u.stun > 0 ? ' · Stunned' : '') + (typeof fellowshipTallyText === 'function' ? fellowshipTallyText(u) : '')
  }
  put('details', det)

  const upgText = (u && (u.k === 0 || u.k === 10) && eco[unitSide(u)].upgrade) ? 'Upgrading → Lv ' + eco[unitSide(u)].upgrade.target + ' · ' + Math.ceil(eco[unitSide(u)].upgrade.left) + 's' : ''
  const qText = u?.queue?.length ? D[u.queue[0].k][0] + ' · ' + Math.ceil(u.queue[0].left) + 's · ' + u.queue.length + ' queued' : ''
  put('queue', [upgText, qText].filter(Boolean).join('  |  '))

  const owned = u && isOwned(u, side)
  const chainSig = BARGE_CHAIN.map(ck => units.some(v => v.k === ck && !v.build && v.h > 0) ? 1 : 0).join('') + (mordorChasm() ? '1' : '0')
  const goodSig = [3, 4, 5, 6, 7].map(gk => hasGoodBuilding(gk) ? 1 : 0).join('')
  const heroSig = [31, 32, 33, 34, 35, 36, 41, 42, 43, 44].map(hk => units.some(v => v.k === hk && v.h > 0) ? 1 : 0).join('') + (eco.gondor.rohirrimSummoned ? 'R' : '0') + (eco.gondor.blackShipsTriggered ? 'B' : eco.gondor.baseLevel >= 5 ? String(Math.floor(t)) : '0') + (typeof blackShip !== 'undefined' && blackShip ? (blackShip.moored ? 'M' : blackShip.revealed ? 'R' : 'S') : '')
  const pCd = u && isHero(u) ? heroReady(u) : 0
  const wkStateRef = units.find(v => v.k === 35 && v.h > 0)
  const cargoSig = u?.k === 28 ? ((u.cargo?.length || 0) * 100 + (u.drummerAlive === false ? 5 : 0) + (u.mumakRampage ? 3 : 0) + (u.mumakCharge ? 99 : (typeof mumakChargeReady === 'function' ? mumakChargeReady(u) : 0))) : (u?.k === 19 || u?.k === 32) ? (typeof snipeDrummerReady === 'function' ? snipeDrummerReady(u) : 0) : u?.k === 26 ? ((u.grondId ? 1000 : 0) + (trollWideSwingReady(u) * 10) + (u.wideSwingPose ? 9 : 0)) : u?.k === 29 ? (grondAttachedCount(u) * 10) : u?.k === 45 ? ((u.siegeCrew?.length || 0) * 10 + (u.dockedWallId ? 1 : 0)) : u?.k === 35 ? ((u.mountedFellbeast ? (u.fellbeastGrounded ? 3 : 2) : 1) + ((typeof callNineReady === 'function' ? callNineReady(u) : 0) * 10)) : u?.k === 43 ? (wkStateRef ? (wkStateRef.mountedFellbeast ? (wkStateRef.fellbeastGrounded ? 3 : 2) : 4) : 1) : u?.k === 37 ? (wallArchersOn(u).length * 10 + (trebUnitOnSlot('treb_' + u.wallSlotId) ? 1 : 0) + (adjacentOpenTowerSlot(u.wallSlotId) ? 100 : 0) + (typeof adjacentOpenArchSlot === 'function' && adjacentOpenArchSlot(u.wallSlotId) ? 1000 : 0)) : u?.mountedWallId ? 99 : 0
  const twSig = (u?.k === 2 || u?.k === 14) ? (u.rapidUntil > t ? 'A' : (u.rapidCd || 0) > t ? Math.ceil(u.rapidCd - t) : 'R') : ''
  const rallySig = (u && isProducer(u) && u.rally) ? (u.rally.x + ',' + u.rally.y + ',' + (u.rally.targetId || 0)) : ''
  const selOrcFrenzy = side === 'mordor' ? sel.filter(v => ORC_FRENZY_TYPES.has(v.k) && isOwned(v, 'mordor') && v.h > 0) : []
  const orcFrenzySig = selOrcFrenzy.length ? ((mordorHeroAlive() ? 1 : 0) + ':' + Math.min(...selOrcFrenzy.map(orcFrenzyReady)) + ':' + (selOrcFrenzy.some(v => (v.frenzyUntil || 0) > t) ? 1 : 0)) : ''
  const formSig = (eco[side].formation || 'line') + ':' + (sel.some(v => D[v.k][3] && !isEngineer(v) && !isHero(v) && isOwned(v, side)) ? 1 : 0) + ':' + (sel.find(v => isHero(v) && isOwned(v, side))?.id || 0)
  const key = [sel.map(v => v.id).join(','), mode, !!u?.build, u?.transform?.targetK || 0, side, matchMode, eco[side].baseLevel, !!eco[side].upgrade, chainSig, goodSig, heroSig, pCd, airCooldown(side) > 0 ? 1 : 0, cargoSig, twSig, rallySig, orcFrenzySig, formSig].join('-')
  if (cache === key) return
  cache = key

  $('portrait').style.visibility = u ? 'visible' : 'hidden'
  put('heading', !u ? 'Commands' : !owned ? 'Enemy Intel' : u.transform ? 'Barge Fortification' : u.build ? 'Under Construction' : k === 0 ? 'Minas Tirith Citadel' : k === 10 ? 'Mordor War Camp' : k === 9 ? 'Fortify War Barge' : isEngineer(u) ? 'Build Structures' : k === 28 ? 'Mûmakil Transport' : k === 45 ? 'Mordor Siege Tower' : isHero(u) ? 'Hero Powers & Orders' : !D[k][3] ? D[k][0] : 'Battle Orders')

  const box = $('actions'), prevScroll = box.scrollLeft; box.replaceChildren()
  function btn(html, fn, title, cls = '', disabled = false) {
    const b = document.createElement('button'); b.innerHTML = html; b.title = title; b.className = cls; b.disabled = disabled
    b.onclick = () => { if (!paused && !disabled) { setBox(false); setOrderMode(false); fn(); syncModeState() } }; box.append(b)
    bindUnitPreview(b)
  }

  if (owned) {
    // ---- MINAS TIRITH CITADEL (k=0) ----
    if (k === 0 && !u.build) {
      btn('<img alt="" data-unit="16" src="' + art[16].src + '">Gondor Mason<span>◉ ' + D[16][6] + '</span>', () => train(16, u, 'gondor'), 'Train Gondor Mason to build city structures in Minas Tirith & gather Iron', 'card')
      btn('<img alt="" src="' + wagonArt.src + '">Supply Caravans<span>Earn gold</span>', openTrade, 'Commission Gondor & Rohan supply caravans for recurring gold', 'card')
      addUpgradeAndHeroCards(btn, u, 'gondor')
    }
    // ---- GONDOR MASON (k=16): BUILD, REPAIR BUILDINGS/HQs & EXTINGUISH FIRES! ----
    if (k === 16) {
      btn('<span class="badge">Fix</span><img alt="" data-unit="16" src="' + art[16].src + '">Repair / Douse<span>Buildings &amp; Fires</span>', () => {
        if (!dispatchEngineersToRepair(sel.filter(w => isOwned(w, 'gondor')))) {
          say('All Gondor structures are intact and fire-free! Right-click any damaged or burning building/HQ to repair.')
        }
      }, 'Dispatch selected Masons to extinguish fires & repair damaged buildings, walls, gates, or Minas Tirith Citadel HQ', 'card upgrade')
      for (const i of [3, 4, 5, 6, 7, 37, 38, 2, 1]) {
        const locked = i === 38 && !hasGoodBuilding(6)
        const badge = GOOD_CITY_BUILDINGS.has(i) ? '<span class="badge">City</span>' : i === 37 ? '<span class="badge">Wall</span>' : i === 38 ? '<span class="badge">Bastion</span>' : i === 2 ? '<span class="badge">Wall/Field</span>' : i === 1 ? '<span class="badge">Shield</span>' : ''
        const shortName = i === 3 ? 'Barracks' : i === 4 ? 'Archery' : i === 5 ? 'Rohan Stables' : i === 6 ? 'Siege Works' : i === 7 ? "Eagles' Eyrie" : i === 37 ? 'City Wall' : i === 38 ? 'Trebuchet' : i === 2 ? 'Watchtower' : 'Great Gate'
        btn(badge + '<img alt="" data-unit="' + i + '" src="' + art[i].src + '">' + shortName + '<span>' + (locked ? 'Needs Siege Works' : '◉ ' + D[i][6] + ' &nbsp; ◈ ' + D[i][7]) + '</span>', () => {
          mode = mode == i ? '' : String(i)
          if (mode) say(i === 37 ? 'Tap any highlighted Level 1–3 Minas Tirith Wall arc to fortify' : i === 38 ? 'Tap any glowing Wall Trebuchet Bastion Pad' : i === 2 ? 'Snap into any glowing Wall Tower socket on Levels 1–3 or place on clear ground!' : i === 1 ? 'Snap into any glowing Stairway Archway (Lv2/3) or place along the outer Pelennor wall!' : GOOD_CITY_BUILDINGS.has(i) ? 'Place inside Levels 1–3 of Minas Tirith' : 'Place near Minas Tirith or your Mason')
        }, UNIT_DESC[i] + ' · ' + D[i][8] + 's', 'card' + (mode == i ? ' active' : '') + (locked ? ' locked' : ''), locked)
      }
    }
    // ---- GONDOR CITY PRODUCTION BUILDINGS (3, 4, 5, 6, 7) ----
    if (k === 3 && !u.build) {
      for (const i of [17, 18]) btn('<img alt="" data-unit="' + i + '" src="' + art[i].src + '">' + D[i][0].replace('Gondor ', '') + '<span>◉ ' + D[i][6] + (D[i][7] ? ' &nbsp; ◈ ' + D[i][7] : '') + '</span>', () => train(i, u, 'gondor'), unitDescription(i), 'card')
    }
    if (k === 4 && !u.build) {
      btn('<img alt="" data-unit="19" src="' + art[19].src + '">Gondor Archer<span>◉ ' + D[19][6] + ' &nbsp; ◈ ' + D[19][7] + '</span>', () => train(19, u, 'gondor'), UNIT_DESC[19], 'card')
    }
    if (k === 5 && !u.build) {
      btn('<img alt="" data-unit="20" src="' + art[20].src + '">Rider of Rohan<span>◉ ' + D[20][6] + ' &nbsp; ◈ ' + D[20][7] + '</span>', () => train(20, u, 'gondor'), UNIT_DESC[20], 'card')
    }
    if (k === 6 && !u.build) {
      btn('<img alt="" data-unit="21" src="' + art[21].src + '">Gondor Ballista<span>◉ ' + D[21][6] + ' &nbsp; ◈ ' + D[21][7] + '</span>', () => train(21, u, 'gondor'), UNIT_DESC[21], 'card')
      btn('<span class="badge">Wall Pad</span><img alt="" src="' + art[38].src + '">Wall Trebuchet<span>◉ ' + D[38][6] + ' &nbsp; ◈ ' + D[38][7] + '</span>', () => {
        mode = '38'; say('Click any glowing Wall Trebuchet Bastion Pad on Minas Tirith walls!')
      }, UNIT_DESC[38], 'card' + (mode === '38' ? ' active' : ''))
    }
    // ---- MINAS TIRITH WALL SEGMENT (k=37): MOUNT ARCHERS, BUILD WALL WATCHTOWERS & WALL TREBUCHETS! ----
    if (k === 37 && !u.build) {
      const sl = wallSlotById(u.wallSlotId)
      const nArch = wallArchersOn(u).length, maxA = sl?.maxArchers || 4
      btn('<span class="badge">[R] Man</span><img alt="" data-unit="19" src="' + art[19].src + '">Mount Archers<span>' + nArch + '/' + maxA + ' on wall</span>', () => rallyArchersToWall(u), 'Summon nearby Gondor Archers (or Legolas) to climb onto this wall parapet [R]', 'card' + (nArch >= maxA ? ' locked' : ''), nArch >= maxA)
      btn('<span class="badge">[E] Drop</span><img alt="" data-unit="19" src="' + art[19].src + '">Dismount All<span>' + (nArch ? 'Drop ' + nArch : 'Empty') + '</span>', () => { dismountWallArchers(u, 0); say('Archers dismounted from ' + (sl?.label || 'wall')); cache = '' }, 'Order mounted Archers down from this wall [E]', 'card' + (!nArch ? ' locked' : ''), !nArch)
      const openTower = sl && typeof adjacentOpenTowerSlot === 'function' ? adjacentOpenTowerSlot(sl.id) : null
      if (openTower) {
        btn('<span class="badge">Wall</span><img alt="" src="' + art[2].src + '">Wall Watchtower<span>◉ ' + D[2][6] + ' &nbsp; ◈ ' + D[2][7] + '</span>', () => {
          if (typeof MP !== 'undefined' && MP.isGuest()) {
            MP.sendCommand({ type: 'build', k: 2, slotId: openTower.id, workerIds: [] })
            return
          }
          if (pay(2, 'gondor')) {
            const wt = placeWallTowerOnSlot(openTower, true)
            const mason = units.find(w => w.k === 16 && w.h > 0 && !w.workSite && !w.jobs?.length) || units.find(w => w.k === 16 && w.h > 0)
            if (mason && wt) assignBuild(mason, wt, false)
            if (wt) sel = [wt]
            if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
            say('Building Watchtower into ' + openTower.label + '!')
            cache = ''
          }
        }, 'Embed a fortified Gondor Watchtower directly into this Minas Tirith wall (+180 HP, +range, Flaming Volley [Q])', 'card')
      }
      const openArch = sl && typeof adjacentOpenArchSlot === 'function' ? adjacentOpenArchSlot(sl.id) : null
      if (openArch) {
        btn('<span class="badge">Archway</span><img alt="" src="' + art[1].src + '">Archway Gate<span>◉ ' + D[1][6] + ' &nbsp; ◈ ' + D[1][7] + '</span>', () => {
          if (typeof MP !== 'undefined' && MP.isGuest()) {
            MP.sendCommand({ type: 'build', k: 1, slotId: openArch.id, workerIds: [] })
            return
          }
          if (pay(1, 'gondor')) {
            const g = placeArchGateOnSlot(openArch, true)
            const mason = units.find(w => w.k === 16 && w.h > 0 && !w.workSite && !w.jobs?.length) || units.find(w => w.k === 16 && w.h > 0)
            if (mason && g) assignBuild(mason, g, false)
            if (g) sel = [g]
            if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
            say('Building Gate inside ' + openArch.label + '!')
            cache = ''
          }
        }, 'Build iron-bound oak double gates inside the adjacent stairway archway (blocks Mordor troops, auto-opens for Gondor!)', 'card')
      }
      if (sl && sl.trebA !== null) {
        const ts = trebSlotById('treb_' + sl.id)
        const hasT = ts && trebUnitOnSlot(ts.id)
        const hasWs = hasGoodBuilding(6)
        const locked = !hasWs || !!hasT
        btn('<span class="badge">Bastion</span><img alt="" src="' + art[38].src + '">' + (hasT ? 'Trebuchet Armed' : 'Wall Trebuchet') + '<span>' + (hasT ? 'Built' : !hasWs ? 'Needs Siege Works' : '◉ ' + D[38][6] + ' &nbsp; ◈ ' + D[38][7]) + '</span>', () => {
          if (typeof MP !== 'undefined' && MP.isGuest()) {
            if (ts) MP.sendCommand({ type: 'build', k: 38, slotId: ts.id, workerIds: [] })
            return
          }
          if (ts && pay(38, 'gondor')) {
            const tr = placeTrebuchetOnSlot(ts, true)
            const mason = units.find(w => w.k === 16 && w.h > 0 && !w.workSite && !w.jobs?.length) || units.find(w => w.k === 16 && w.h > 0)
            if (mason && tr) assignBuild(mason, tr, false)
            if (tr) sel = [tr]
            if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
            say('Constructing Wall Trebuchet on ' + sl.label + '!')
            cache = ''
          }
        }, UNIT_DESC[38], 'card' + (locked ? ' locked' : ' active'), locked)
      }
    }
    if (k === 7 && !u.build) {
      btn('<img alt="" data-unit="eagle" src="' + eagleArt.src + '">Great Eagles<span>◉ 240 &nbsp; ◈ 95</span>', choosePass, 'Summon Great Eagles strafing strike across Pelennor Fields (32s cooldown)', 'card' + (mode === 'strafe' ? ' active' : ''))
      btn('<img alt="" src="' + wagonArt.src + '">Supply Caravans<span>Earn gold</span>', openTrade, 'Commission supply routes', 'card')
    }

    // ---- MOORED MORDOR WAR BARGE (k=9): FORTIFY INTO WAR CAMP BUILDINGS! ----
    if (k === 9 && !u.transform) {
      for (const opt of bargeTransformOptions()) {
        const costTxt = opt.gold || opt.iron ? ('◉ ' + opt.gold + (opt.iron ? ' &nbsp; ◈ ' + opt.iron : '')) : 'Free · Step 1'
        btn('<span class="badge">Step ' + opt.step + '</span><img alt="" src="' + art[opt.k].src + '">' + D[opt.k][0].replace('Mordor ', '').replace(' & Harad', '') + '<span>' + (opt.unlocked ? costTxt : opt.lockReason) + '</span>', () => {
          if (startTransform(u, opt.k)) cache = ''
        }, opt.unlocked ? 'Fortify War Barge into ' + D[opt.k][0] : opt.lockReason, 'card' + (opt.unlocked ? (opt.recommended ? ' active' : '') : ' locked'), !opt.unlocked)
      }
    }
    // ---- MORDOR WAR CAMP HQ (k=10) ----
    if (k === 10 && !u.build) {
      btn('<img alt="" data-unit="22" src="' + art[22].src + '">Orc Pioneer<span>◉ ' + D[22][6] + '</span>', () => train(22, u, 'mordor'), UNIT_DESC[22], 'card')
      const bCd = bargeCooldown()
      btn('<span class="badge">Lake</span><img alt="" src="' + art[9].src + '">Call War Barge<span>' + (bCd ? bCd + 's cooldown' : '◉ 140 &nbsp; ◈ 65') + '</span>', () => {
        if (bCd) return say('Next War Barge ready in ' + bCd + 's')
        mode = mode === 'barge' ? '' : 'barge'
        if (mode) say('Click any landing shore along the River Anduin / Ruins of Osgiliath')
      }, 'Send an Orc War Barge across the surrounding lakes with 1 Pioneer, 2 Warriors & 1 Archer', 'card' + (mode === 'barge' ? ' active' : ''), bCd > 0)
      btn('<img alt="" src="' + mordorWagonArt.src + '">War Tribute<span>Earn gold</span>', openTrade, 'Commission Mordor supply trains & Corsair lake tribute routes', 'card')
      addUpgradeAndHeroCards(btn, u, 'mordor')
    }
    // ---- NAZGÛL AERIE (k=11): trains Orc-ridden Fellbeasts & launches Flock of Crows air attack! ----
    if (k === 11 && !u.build) {
      btn('<img alt="" data-unit="30" src="' + orcFellbeastArt.src + '">Orc Fellbeast<span>◉ ' + D[30][6] + ' &nbsp; ◈ ' + D[30][7] + '</span>', () => train(30, u, 'mordor'), 'Flying Fellbeast ridden by an armored Mordor Orc warrior (hooded Ringwraiths are summoned by Witch-king\'s Call the Nine!)', 'card')
      btn('<span class="badge">Air</span><img alt="" data-unit="crow" src="' + crowArt.src + '">Flock of Crows<span>◉ 240 &nbsp; ◈ 95</span>', choosePass, 'Unleash a swirling black storm of Crebain crows across the battlefield (32s cooldown)', 'card' + (mode === 'strafe' ? ' active' : ''))
      btn('<img alt="" src="' + corsairArt.src + '">Black Sails<span>Earn gold</span>', openTrade, 'Commission Corsair lake tribute routes', 'card')
    }
    // ---- ORC WAR PITS (k=12) ----
    if (k === 12 && !u.build) {
      for (const i of [23, 24, 25]) btn('<img alt="" data-unit="' + i + '" src="' + art[i].src + '">' + D[i][0].replace('Mordor ', '') + '<span>◉ ' + D[i][6] + (D[i][7] ? ' &nbsp; ◈ ' + D[i][7] : '') + '</span>', () => train(i, u, 'mordor'), unitDescription(i), 'card')
    }
    // ---- SIEGE & HARAD FOUNDRY (k=13) ----
    if (k === 13 && !u.build) {
      for (const i of [26, 27, 28, 29, 45, 46]) {
        const nm = i === 46 ? 'Catapult' : i === 45 ? 'Siege Tower' : i === 29 ? 'GROND Ram' : i === 28 ? 'Mûmakil' : i === 26 ? 'Battle Troll' : 'Ballista'
        const bdg = i === 46 ? '<span class="badge">Fire AoE</span>' : i === 45 ? '<span class="badge">15 Orcs</span>' : i === 28 ? '<span class="badge">Transport</span>' : i === 29 ? '<span class="badge">Siege 4.5x</span>' : ''
        btn(bdg + '<img alt="" data-unit="' + i + '" src="' + art[i].src + '">' + nm + '<span>◉ ' + D[i][6] + ' &nbsp; ◈ ' + D[i][7] + '</span>', () => train(i, u, 'mordor'), UNIT_DESC[i], 'card')
      }
    }
    // ---- FIERY CHASM (k=40): SUMMON BALROG (Lv 4) + QUICK UPGRADE LV 4 ----
    if (k === 40 && !u.build) {
      const mLvl = eco.mordor.baseLevel, mUpg = eco.mordor.upgrade
      if (mLvl === 3 && typeof baseUpgradeConfig === 'function') {
        const cfg4 = baseUpgradeConfig('mordor', 4)
        btn('<span class="badge">Lv 4</span><img alt="" src="' + art[10].src + '">' + (mUpg ? 'Upgrading...' : 'Upgrade Lv 4') + '<span>' + (mUpg ? Math.ceil(mUpg.left) + 's left' : '◉ ' + cfg4.gold + ' &nbsp; ◈ ' + cfg4.iron) + '</span>', () => startBaseUpgrade('mordor'), 'Upgrade Mordor War Camp to Level 4: +' + cfg4.hpBonus + ' HP, faster tribute & unlocks the Balrog!', 'card upgrade', !!mUpg)
      }
      const aliveB = units.find(v => v.k === 41 && v.h > 0)
      const inQB = units.some(v => v.enemy && v.queue?.some(q => q.k === 41))
      const lockB = canTrainHero('mordor', 41)
      const okB = !lockB || !!aliveB
      const stB = aliveB ? 'Active · Locate' : inQB ? 'Awakening...' : lockB ? (mLvl < 4 ? 'Needs Lv 4' : lockB) : '◉ ' + D[41][6] + ' &nbsp; ◈ ' + D[41][7]
      btn('<span class="badge">Hero Lv4</span><img alt="" data-unit="41" src="' + art[41].src + '">Balrog<span>' + stB + '</span>', () => {
        if (aliveB) { cam = { x: aliveB.x, y: aliveB.y }; sel = [aliveB]; view() }
        else train(41, u, 'mordor')
      }, UNIT_DESC[41], 'card hero' + (!okB ? ' locked' : ''), !okB || inQB)
    }
    // ---- ORC PIONEER (k=22) ----
    if (k === 22) {
      btn('<span class="badge">Fix</span><img alt="" data-unit="22" src="' + art[22].src + '">Repair / Douse<span>Buildings &amp; Fires</span>', () => {
        if (!dispatchEngineersToRepair(sel.filter(w => isOwned(w, 'mordor')))) {
          say('All Mordor structures are intact and fire-free! Right-click any damaged or burning building/HQ to repair.')
        }
      }, 'Dispatch selected Orc Pioneers to extinguish fires & repair damaged Mordor buildings or War Camp HQ', 'card upgrade')
      const freeBarge = units.find(v => v.k === 9 && v.h > 0 && !v.transform)
      const nextK = nextBargeTarget()
      if (freeBarge && nextK) {
        btn('<span class="badge">Barge</span><img alt="" data-unit="' + nextK + '" src="' + art[nextK].src + '">Make ' + D[nextK][0].replace('Mordor ', '').replace(' & Harad', '') + '<span>Fortify</span>', () => {
          if (startTransform(freeBarge, nextK, u)) sel = [freeBarge]
        }, 'Send Orc Pioneers to fortify moored War Barge into ' + D[nextK][0], 'card active')
      }
      const hasCamp = !!mordorCamp()
      for (const i of [12, 13, 11, 14, 15, 40]) {
        const locked = (i === 40 && balrogDisabled) || (!hasCamp && [11, 12, 13, 40].includes(i))
        const bdg = i === 40 ? (balrogDisabled ? '<span class="badge">Disabled</span>' : '<span class="badge">Lv 4 Req</span>') : ''
        btn(bdg + '<img alt="" data-unit="' + i + '" src="' + art[i].src + '">' + D[i][0].replace('Mordor ', '').replace(' & Harad', '') + '<span>' + (i === 40 && balrogDisabled ? 'Balrog Disabled' : locked ? 'Needs War Camp' : '◉ ' + D[i][6] + ' &nbsp; ◈ ' + D[i][7]) + '</span>', () => {
          mode = mode == i ? '' : String(i)
          if (mode) say(i === 40 ? 'Place Fiery Chasm on clear Pelennor ground (unlocks Level 4 & Balrog)' : 'Place Mordor structure on clear Pelennor ground')
        }, UNIT_DESC[i], 'card' + (mode == i ? ' active' : '') + (locked ? ' locked' : ''), locked)
      }
    }
    // ---- WATCHTOWER RAPID VOLLEY [Q] (k=2, 14) ----
    if ((k === 2 || k === 14) && !u.build) {
      const active = u.rapidUntil > t, cd = Math.ceil(Math.max(0, (u.rapidCd || 0) - t))
      btn('<span class="badge">[Q] Volley</span><img alt="" data-unit="' + k + '" src="' + art[k].src + '">Flaming Volley<span>' + (active ? 'Firing!' : cd ? 'Ready ' + cd + 's' : 'READY · Q') + '</span>', () => triggerTowerVolley(u), 'Unleash 2.4x rapid flaming arrow barrage for 5s (18s cooldown)', 'card power' + (cd > 0 ? ' locked' : ''), cd > 0)
    }
    // ---- MÛMAKIL BARBED TUSK-BEAM CHARGE [Q] & TROOP TRANSPORT CONTROLS (k=28) ----
    if (k === 28) {
      const count = u.cargo?.length || 0
      const chCd = typeof mumakChargeReady === 'function' ? mumakChargeReady(u) : 0
      const chActive = !!u.mumakCharge
      btn('<span class="badge">[Q] Charge</span><img alt="" data-unit="28" src="' + art[28].src + '">Tusk-Beam Charge<span>' + (chActive ? 'CHARGING!' : chCd ? 'Ready ' + chCd + 's' : 'READY · Click / Q') + '</span>', () => triggerMumakilChargeMode(u), 'Thunderous Oliphaunt charge swinging the barbed wooden tusk-beam · cleaves infantry & cavalry, hurls troops skyward & rams gates (16s cooldown)', 'card power' + (mode === 'mumakCharge' || chActive ? ' active' : '') + (chCd > 0 && !chActive ? ' locked' : ''), chCd > 0 && !chActive)
      btn('<span class="badge">[R] Load</span><img alt="" data-unit="25" src="' + art[25].src + '">Board Nearby<span>' + count + '/' + MUMAKIL_CAP + ' aboard</span>', () => rallyNearbyIntoMumakil(u), 'Summon up to ' + (MUMAKIL_CAP - count) + ' nearby Mordor infantry (Orc Archers first!) to climb into the Mûmakil howdah', 'card' + (count >= MUMAKIL_CAP ? ' locked' : ''), count >= MUMAKIL_CAP)
      btn('<span class="badge">[E] Unload</span><img alt="" data-unit="23" src="' + art[23].src + '">Deploy Troops<span>' + (count ? 'Unload ' + count : 'Empty') + '</span>', () => deployMumakilCargo(u), 'Deploy all troops carried inside this Mûmakil howdah onto the battlefield [E]', 'card power' + (!count ? ' locked' : ''), !count)
    }
    if (k === 45) {
      const nCrew = u.siegeCrew?.length || 0
      btn('<span class="badge">Assault</span><img alt="" data-unit="45" src="' + art[45].src + '">' + (u.dockedWallId ? 'Docked on Wall' : 'Storm Outer Wall') + '<span>' + nCrew + '/15 Orcs ready</span>', () => orderSiegeTowerNearestWall(u), 'Order Trolls to push this Siege Tower against the nearest Minas Tirith outer wall and lower the drawbridge!', 'card power' + (u.dockedWallId ? ' active' : ''), !!u.dockedWallId)
    }
    // ---- BATTLE TROLL [Q] WIDE SWING & GROND CHAIN-TOW ATTACH (k=26) ----
    if (k === 26 && isOwned(u, side)) {
      const selTrolls = sel.filter(v => v.k === 26 && isOwned(v, side) && v.h > 0)
      const wsCd = Math.min(...selTrolls.map(trollWideSwingReady))
      const wsActive = selTrolls.some(v => !!v.wideSwingPose)
      btn('<span class="badge">[Q] Power</span><img alt="" data-unit="26" src="' + unitDrawArt(u).src + '">Wide Swing<span>' + (wsActive ? 'SWINGING!' : wsCd ? 'Ready ' + wsCd + 's' : 'READY · Q') + '</span>', () => triggerTrollWideSwing(selTrolls), 'Massive 220° sweeping club/hammer cleave · heavy AoE damage, stun & sends infantry flying (14s cooldown)', 'card power' + (wsActive ? ' active' : '') + (wsCd > 0 && !wsActive ? ' locked' : ''), wsCd > 0 && !wsActive)
      const anyAtt = selTrolls.some(v => !!v.grondId)
      const openGrond = units.find(v => v.k === 29 && isOwned(v, side) && v.h > 0 && grondAttachedCount(v) < GROND_MAX_TROLLS)
      if (anyAtt) {
        btn('<span class="badge">GROND</span><img alt="" data-unit="29" src="' + art[29].src + '">Detach GROND<span>Free trolls</span>', () => { for (const tr of selTrolls) detachTrollFromGrond(tr); cache = '' }, 'Release selected Battle Trolls from GROND\'s tow chains', 'card')
      } else if (openGrond) {
        btn('<span class="badge">Tow</span><img alt="" data-unit="29" src="' + art[29].src + '">Attach GROND<span>' + grondAttachedCount(openGrond) + '/' + GROND_MAX_TROLLS + ' · +spd/+pwr</span>', () => attachTrollsToGrond(selTrolls, openGrond), 'Hitch selected Battle Trolls to GROND\'s chains (+20% speed & +25% slam power per troll, up to 4!)', 'card')
      }
    }
    // ---- GROND RAM: ATTACHED TROLL TOW TEAM CONTROLS (k=29) ----
    if (k === 29 && isOwned(u, side)) {
      const nt = grondAttachedCount(u)
      btn('<span class="badge">Tow ' + nt + '/' + GROND_MAX_TROLLS + '</span><img alt="" data-unit="26" src="' + art[26].src + '">' + (nt >= GROND_MAX_TROLLS ? 'Full Crew' : 'Summon Trolls') + '<span>+' + (nt * 20) + '% Spd · +' + (nt * 25) + '% Pwr</span>', () => {
        const free = units.filter(v => v.k === 26 && isOwned(v, side) && v.h > 0 && !v.grondId).sort((a, b) => dist(a, u) - dist(b, u)).slice(0, GROND_MAX_TROLLS - nt)
        if (!free.length) { say('Train Battle Trolls nearby or right-click a Troll onto GROND!'); return }
        attachTrollsToGrond(free, u)
      }, 'Call up to ' + (GROND_MAX_TROLLS - nt) + ' nearby free Battle Trolls to heave GROND\'s chains (+20% speed & +25% slam power per troll!)', 'card' + (nt >= GROND_MAX_TROLLS ? ' active' : ''), nt >= GROND_MAX_TROLLS)
      if (nt > 0) {
        btn('Release Trolls', () => releaseGrondTrolls(u), 'Unhitch all ' + nt + ' Battle Trolls from GROND\'s tow chains')
      }
    }
    // ---- HERO SPECIAL POWER CARD [Q] (+ Witch-king [E] Call the Nine & Éowyn [E] Decapitate!) ----
    const selHero = sel.find(v => isHero(v) && isOwned(v, side))
    if (selHero && typeof HERO_INFO !== 'undefined') {
      const hk = selHero.k, info = HERO_INFO[hk], cd = heroReady(selHero)
      const wkFoot = hk === 43 ? units.find(v => v.k === 35 && v.h > 0 && !v.mountedFellbeast) : null
      const qLabel = wkFoot ? 'I Am No Man! (Execute)' : info.powerName
      const qSub = wkFoot && !cd ? 'EXECUTE WK · Q' : (cd ? 'Ready ' + cd + 's' : 'READY · Click / Q')
      btn('<span class="badge">[Q] Power</span><img alt="" data-unit="' + hk + '" src="' + (hk === 43 && eowynFootArt.naturalWidth ? eowynFootArt.src : art[hk].src) + '">' + qLabel + '<span>' + qSub + '</span>', () => {
        if (wkFoot && dist(selHero, wkFoot) <= 520) castHeroPower(selHero, wkFoot)
        else triggerHeroPowerMode(selHero)
      }, info.powerDesc, 'card power' + (mode === 'power' || wkFoot ? ' active' : ''), cd > 0)
      if (hk === 35 && typeof callTheNine === 'function') {
        const nCd = callNineReady(selHero)
        btn('<span class="badge">[E] Nine</span><img alt="" src="' + art[30].src + '">Call the Nine<span>' + (nCd ? 'Ready ' + nCd + 's' : 'READY · E') + '</span>',
          () => callTheNine(selHero),
          'Summon 8 hooded Ringwraiths to hunt Gondor Trebuchets & Watchtowers! Lands the Witch-king\'s Fellbeast and brings Éowyn onto the battlefield.',
          'card power' + (nCd > 0 ? ' locked' : ''), nCd > 0)
      }
      if (hk === 43 && typeof triggerEowynDecapitate === 'function') {
        const wkMnt = units.find(v => v.k === 35 && v.h > 0 && v.mountedFellbeast)
        if (wkMnt) {
          btn('<span class="badge">[E] Duel</span><img alt="" src="' + fellbeastHeadArt.src + '">Decapitate<span>' + (wkMnt.fellbeastGrounded ? 'STRIKE NOW · E' : 'Charge · E') + '</span>',
            () => triggerEowynDecapitate(selHero),
            'Sever the head of the Witch-king\'s Fellbeast, exposing him on foot for I Am No Man! [Q]!',
            'card power' + (wkMnt.fellbeastGrounded ? ' active' : ''))
        }
      }
    }
    // ---- GONDOR ARCHER & LEGOLAS: SNIPE MÛMAKIL DRUMMER ([Q] Archers / [E] Legolas) ----
    if (side === 'gondor' && typeof shootMumakilDrummer === 'function') {
      const snipers = sel.filter(v => (v.k === 19 || v.k === 32) && isOwned(v, 'gondor') && v.h > 0)
      if (snipers.length) {
        const isLeg = snipers.some(v => v.k === 32) && !sel.some(v => v.k === 19)
        const minCd = Math.min(...snipers.map(snipeDrummerReady))
        const chancePct = Math.round(snipeDrummerChance(isLeg ? snipers.find(v => v.k === 32) : snipers[0]) * 100)
        const keyTag = isLeg ? '[E] Snipe' : '[Q] Snipe'
        btn('<span class="badge">' + keyTag + '</span><img alt="" src="' + haradDrummerArt.src + '">Snipe Drummer<span>' + (minCd ? 'Ready ' + minCd + 's' : chancePct + '% · ' + (isLeg ? 'E' : 'Q')) + '</span>',
          () => shootMumakilDrummer(snipers),
          'Aim high at the Haradrim War-Drummer atop the nearest enemy Mûmakil (' + chancePct + '% chance per shot). Killing him sends the Mûmakil veering blindly, trampling nearby troops on both sides!',
          'card power' + (minCd > 0 ? ' locked' : ''), minCd > 0)
      }
    }
    // ---- MORDOR ORC BASE UNITS (WARRIORS, PIKEMEN & ARCHERS): [Q] FRENZY (when any Mordor Hero is alive!) ----
    if (side === 'mordor' && selOrcFrenzy.length) {
      const heroUp = mordorHeroAlive()
      const fCd = Math.min(...selOrcFrenzy.map(orcFrenzyReady))
      const fAct = selOrcFrenzy.some(v => (v.frenzyUntil || 0) > t)
      const fLeft = fAct ? Math.ceil(Math.max(...selOrcFrenzy.map(v => (v.frenzyUntil || 0) - t))) : 0
      const fSub = !heroUp ? 'Needs Hero' : fAct ? ('FRENZIED! ' + fLeft + 's') : fCd ? ('Ready ' + fCd + 's') : 'READY · Q'
      btn('<span class="badge">[Q] Rage</span><img alt="" src="' + art[selOrcFrenzy[0].k].src + '">Orc Frenzy<span>' + fSub + '</span>',
        () => triggerOrcFrenzy(selOrcFrenzy),
        heroUp
          ? 'Enrage selected Orc Warriors, Pikemen & Archers for 8s: +28% movement speed, +35% attack speed & +35% strength (20s cooldown).'
          : 'Requires a living Mordor Hero on the battlefield (Gothmog, Witch-king, Balrog, or Sauron) to unleash Orc Frenzy!',
        'card power' + (fAct ? ' active' : (!heroUp || fCd > 0 ? ' locked' : '')), !heroUp || (fCd > 0 && !fAct))
    }
    // ---- TACTICAL TROOP FORMATIONS (Hero Power slot when 1 normal troop type OR mixed troop types are selected!) ----
    const hasNormalTroops = sel.some(v => D[v.k][3] && !isEngineer(v) && !isHero(v) && isOwned(v, side))
    if (hasNormalTroops) {
      const curForm = getSelectionFormation(sel, side)
      for (const fm of FORMATIONS) {
        const active = curForm === fm.id
        const badge = active ? '<span class="badge">Active</span>' : (fm.id === 'line' ? '<span class="badge">[V] Form</span>' : '<span class="badge">Form</span>')
        btn(badge + formationIconSvg(fm.id, side) + fm.name + '<span>' + (active ? 'Active · [V]' : fm.sub) + '</span>',
          () => applyFormationToSelection(fm.id),
          fm.name + ' Formation · ' + fm.desc + ' (press [V] to cycle)',
          'card' + (active ? ' power active' : ''))
      }
    }
    // ---- ARCHER / HERO WALL & ARCHWAY MOUNT BUTTON [G] ----
    if (WALL_MOUNTABLE.has(k) && !u.enemy) {
      const allMounted = sel.filter(v => WALL_MOUNTABLE.has(v.k)).every(v => !!v.mountedWallId)
      btn('<span class="badge">[G] Wall</span><img alt="" src="' + art[37].src + '">' + (allMounted ? 'Dismount Wall' : 'Mount Wall') + '<span>' + (allMounted ? 'Leave parapet' : 'Walk walls & arches') + '</span>', () => mountNearestWall(sel), allMounted ? 'Dismount selected Archers & Heroes from Minas Tirith walls [G]' : 'Climb onto the nearest Minas Tirith wall & walk across gently arched bridges (right-click any wall or archway!) [G]', 'card' + (allMounted ? ' active' : ''))
    }
    if (D[k][3]) {
      btn(isEngineer(u) ? 'Assign' : 'Move', () => { mode = mode === 'go' ? '' : 'go'; if (mode) say('Tap destination or target') }, 'Issue move/attack order')
      if (!isEngineer(u) && isOwned(u, side)) {
        btn(mode === 'attackMove' ? 'Cancel A-Move' : 'Attack-Move', () => { mode = mode === 'attackMove' ? '' : 'attackMove'; if (mode) say('Click spot to march & engage enemies [A]') }, 'March and engage hostile units en route [A]', mode === 'attackMove' ? 'active' : '')
        const stLbl = (u.stance === 'hold' ? 'Hold' : u.stance === 'siege' ? 'Anti-Siege' : 'Aggressive')
        btn('Stance: ' + stLbl, () => { if (typeof cycleUnitStance === 'function') cycleUnitStance(sel) }, 'Cycle unit stance: Aggressive / Hold Ground / Anti-Siege [Z]')
      }
      btn('Stop', () => {
        if (typeof MP !== 'undefined' && MP.isGuest()) {
          MP.sendCommand({ type: 'stop', ids: sel.filter(v => isOwned(v, side)).map(v => v.id) })
        } else {
          for (const v of sel) { v.goal = v.target = v.boardTarget = v.mountTarget = v.wallGoalAngle = null; clearWork(v) }
        }
        mode = ''
      }, 'Clear orders')
    }
    if (u.build || u.transform) {
      btn('Select Crew', () => {
        const staff = units.filter(v => isEngineer(v) && unitSide(v) === side && v.jobs?.some(j => j.site === u))
        if (staff.length) sel = staff; else say('Select a worker and right-click this site')
      }, 'Select assigned builders')
    }
    // ---- BUILDING SPAWN / RALLY POINT [P] ----
    const selProducers = sel.filter(v => isOwned(v, side) && isProducer(v) && !v.build && v.h > 0)
    if (selProducers.length) {
      const hasRally = selProducers.some(v => !!v.rally)
      btn((mode === 'rally' ? 'Cancel Spawn' : hasRally ? 'Move Spawn' : 'Set Spawn'), () => {
        mode = mode === 'rally' ? '' : 'rally'
        if (mode) say('Tap or click where newly trained units should gather (or right-click anytime!)')
      }, 'Set spawn / rally point for trained units [P] · Or right-click anywhere on the map (Stockpiles, Walls, Mûmakil & Enemies supported!)', mode === 'rally' ? 'active' : '')
      if (hasRally) {
        btn('Clear Spawn', () => { clearBuildingRally(selProducers); mode = '' }, 'Clear custom spawn point and use default doorway exit')
      }
    }
  }
  const homeK = side === 'mordor' ? 10 : 0
  if (k !== homeK) btn(side === 'mordor' ? 'War Camp' : 'Minas Tirith', home, 'Return to Command Base')
  if (prevScroll) box.scrollLeft = prevScroll
}

// ============================================================================
// TACTICAL TROOP FORMATIONS (Battle Line, Wedge, Shield Box & Loose Skirmish!)
// Works seamlessly for BOTH single troop types AND mixed combined-arms selections.
// ============================================================================
const FORMATIONS = [
  { id: 'line',  name: 'Battle Line', sub: 'Front / Rear', desc: 'Wide double-rank battle line · melee & shields in front, archers & siege engines behind' },
  { id: 'wedge', name: 'Wedge',       sub: 'Spearhead',    desc: 'Pointed triangular charge spearhead · heavy vanguard leads the tip, ranged sheltered inside' },
  { id: 'box',   name: 'Shield Box',  sub: 'Guard Core',   desc: 'Tight protective square · melee & pikemen ring the perimeter guarding archers & artillery inside' },
  { id: 'loose', name: 'Loose',       sub: 'Anti-Siege',   desc: 'Wide staggered skirmish spread · minimizes Wall Trebuchet & Catapult AoE boulder splash' }
]

function formationIconSvg(id, side) {
  const dark = side === 'mordor'
  const front = dark ? '#ff9f50' : '#8cecff'
  const rear  = dark ? '#ffdca8' : '#e6f6ff'
  const lineC = dark ? 'rgba(255,152,72,0.45)' : 'rgba(130,225,255,0.45)'
  let shapes = ''
  if (id === 'line') {
    shapes = `<path d="M50 7 L56 14 H44 Z" fill="${front}" opacity=".85"/>` +
      `<line x1="16" y1="22" x2="84" y2="22" stroke="${lineC}" stroke-width="1.4"/>` +
      [20, 32, 44, 56, 68, 80].map(x => `<circle cx="${x}" cy="22" r="3.4" fill="${front}"/>`).join('') +
      [26, 38, 50, 62, 74].map(x => `<circle cx="${x}" cy="36" r="2.9" fill="${rear}"/>`).join('')
  } else if (id === 'wedge') {
    shapes = `<path d="M50 8 L82 40 M50 8 L18 40" stroke="${lineC}" stroke-width="1.6" fill="none"/>` +
      `<circle cx="50" cy="11" r="3.8" fill="${front}"/>` +
      [[38,20],[62,20],[28,29],[72,29],[19,38],[81,38]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${front}"/>`).join('') +
      [[50,24],[41,34],[59,34]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="2.7" fill="${rear}"/>`).join('')
  } else if (id === 'box') {
    shapes = `<rect x="24" y="10" width="52" height="32" rx="2" fill="none" stroke="${lineC}" stroke-width="1.5"/>` +
      [[24,10],[37,10],[50,10],[63,10],[76,10],[24,26],[76,26],[24,42],[37,42],[50,42],[63,42],[76,42]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="3.0" fill="${front}"/>`).join('') +
      [[41,22],[59,22],[41,31],[59,31]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${rear}"/>`).join('')
  } else {
    shapes = [[18,13],[44,11],[72,13],[31,26],[59,25],[84,27],[16,39],[45,40],[74,39]].map(([x,y], i) =>
      `<circle cx="${x}" cy="${y}" r="${i < 3 ? 3.2 : 2.8}" fill="${i < 3 ? front : rear}"/>`
    ).join('')
  }
  return `<svg class="formIcon" viewBox="0 0 100 50" aria-hidden="true">${shapes}</svg>`
}

function formationRoleRank(u) {
  const k = u.k
  if (k === 21 || k === 27 || k === 46) return 3 // Rear siege artillery
  if (k === 19 || k === 25 || k === 32 || k === 36) return 2 // Archers & ranged heroes
  if (CAVALRY_TYPES.has(k) || k === 28 || k === 30) return 1 // Cavalry, beasts & flyers
  return 0 // Melee infantry, shields, Trolls, Grond, Siege Towers & melee heroes
}

function getSelectionFormation(list, side = activeSide) {
  const troops = list.filter(v => D[v.k][3] && !isEngineer(v) && isOwned(v, side))
  if (troops.length) {
    const first = troops[0].formation
    if (first && troops.every(v => v.formation === first)) return first
  }
  return eco[side]?.formation || 'line'
}

function computeFormationSlots(group, center, dirAngle, formId) {
  const out = new Map()
  if (!group.length) return out
  const fx = Math.cos(dirAngle), fy = Math.sin(dirAngle)
  const rx = -fy, ry = fx
  const sorted = [...group].sort((a, b) => formationRoleRank(a) - formationRoleRank(b) || D[b.k][1] - D[a.k][1] || a.id - b.id)
  const n = sorted.length
  const maxW = sorted.reduce((m, u) => Math.max(m, D[u.k][1]), 34)
  const baseSp = maxW > 110 ? 86 : maxW > 70 ? 58 : 36
  const toWorld = (u, fwd, lat) => {
    // Apply slight 0.80 vertical isometric foreshortening so formations read cleanly in 2.5D perspective!
    const wx = clamp(center.x + fx * fwd + rx * lat, 38, MW - 38)
    const wy = clamp(center.y + (fy * fwd + ry * lat) * 0.82, 38, MH - 38)
    return isFlying(u) ? { x: wx, y: wy } : accessible({ x: wx, y: wy })
  }

  if (n === 1) {
    out.set(sorted[0], toWorld(sorted[0], 0, 0))
    return out
  }

  const uniqueRanks = new Set(sorted.map(formationRoleRank))
  const mixedRoles = uniqueRanks.size > 1

  if (formId === 'wedge') {
    // Classic V spearhead: heavy vanguard leads nose, melee wings fan back, ranged/artillery tucked safely inside!
    const front = sorted.filter(u => formationRoleRank(u) <= 1)
    const back = sorted.filter(u => formationRoleRank(u) >= 2)
    const wingList = front.length ? front : sorted
    const coreList = front.length ? back : []
    const sp = baseSp * 1.04
    const maxRing = Math.ceil((wingList.length - 1) / 2)
    const tipFwd = maxRing * sp * 0.45
    for (let i = 0; i < wingList.length; i++) {
      const u = wingList[i]
      if (i === 0) {
        out.set(u, toWorld(u, tipFwd, 0))
      } else {
        const ring = Math.ceil(i / 2)
        const sgn = (i % 2 === 1) ? -1 : 1
        out.set(u, toWorld(u, tipFwd - ring * sp * 0.88, sgn * ring * sp * 0.86))
      }
    }
    for (let i = 0; i < coreList.length; i++) {
      const u = coreList[i]
      const row = Math.floor(i / 3)
      const inRow = Math.min(3, coreList.length - row * 3)
      const col = (i % 3) - (inRow - 1) / 2
      out.set(u, toWorld(u, tipFwd - (row + 1.8) * sp * 0.92, col * sp * 0.82))
    }
    return out
  }

  if (formId === 'box') {
    const sp = baseSp * 0.90
    if (mixedRoles) {
      // Protective Shield Box: melee/front units form perimeter ring, ranged/artillery safely inside center!
      const outer = sorted.filter(u => formationRoleRank(u) <= 1)
      const inner = sorted.filter(u => formationRoleRank(u) >= 2)
      const inCols = Math.max(1, Math.ceil(Math.sqrt(inner.length)))
      const inRows = Math.max(1, Math.ceil(inner.length / inCols))
      for (let i = 0; i < inner.length; i++) {
        const u = inner[i]
        const cI = (i % inCols) - (inCols - 1) / 2
        const rI = Math.floor(i / inCols) - (inRows - 1) / 2
        out.set(u, toWorld(u, -rI * sp, cI * sp))
      }
      const halfLat = Math.max(sp * 0.95, ((inCols + 1) * 0.5) * sp)
      const halfFwd = Math.max(sp * 0.95, ((inRows + 1) * 0.5) * sp)
      const perim = 4 * (halfLat + halfFwd)
      for (let i = 0; i < outer.length; i++) {
        const u = outer[i]
        let s = (i / Math.max(1, outer.length)) * perim
        let fwd = 0, lat = 0
        if (s < 2 * halfLat) { fwd = halfFwd; lat = -halfLat + s }
        else if ((s -= 2 * halfLat) < 2 * halfFwd) { lat = halfLat; fwd = halfFwd - s }
        else if ((s -= 2 * halfFwd) < 2 * halfLat) { fwd = -halfFwd; lat = halfLat - s }
        else { s -= 2 * halfLat; lat = -halfLat; fwd = -halfFwd + s }
        out.set(u, toWorld(u, fwd, lat))
      }
    } else {
      // Compact solid square phalanx for single troop type!
      const cols = Math.ceil(Math.sqrt(n))
      const rows = Math.ceil(n / cols)
      for (let i = 0; i < n; i++) {
        const u = sorted[i]
        const rI = Math.floor(i / cols)
        const inRow = Math.min(cols, n - rI * cols)
        const cI = (i % cols) - (inRow - 1) / 2
        out.set(u, toWorld(u, ((rows - 1) / 2 - rI) * sp, cI * sp))
      }
    }
    return out
  }

  if (formId === 'loose') {
    // Anti-Siege / Skirmish wide staggered checkerboard spread (~2.15x spacing!)
    const sp = baseSp * 2.15
    const cols = clamp(Math.ceil(Math.sqrt(n * 1.45)), 2, 7)
    const rows = Math.ceil(n / cols)
    for (let i = 0; i < n; i++) {
      const u = sorted[i]
      const rI = Math.floor(i / cols)
      const inRow = Math.min(cols, n - rI * cols)
      const stagger = (rI % 2 === 1) ? 0.45 : -0.15
      const cI = (i % cols) - (inRow - 1) / 2 + stagger
      out.set(u, toWorld(u, ((rows - 1) / 2 - rI) * sp * 0.85, cI * sp))
    }
    return out
  }

  // Default: 'line' (Battle Line — wide double-rank front; mixed types automatically rank melee front -> cav -> archers -> artillery!)
  if (mixedRoles) {
    const groups = [0, 1, 2, 3].map(rk => sorted.filter(u => formationRoleRank(u) === rk)).filter(g => g.length)
    const rowSpecs = []
    for (const g of groups) {
      const maxPerRow = clamp(Math.ceil(g.length / (g.length > 8 ? 2 : 1)), 4, 9)
      for (let off = 0; off < g.length; off += maxPerRow) {
        rowSpecs.push(g.slice(off, off + maxPerRow))
      }
    }
    const nRows = rowSpecs.length
    for (let rI = 0; rI < nRows; rI++) {
      const row = rowSpecs[rI]
      const rowW = row.reduce((m, u) => Math.max(m, D[u.k][1]), 34)
      const rSp = rowW > 110 ? 86 : rowW > 70 ? 58 : 38
      const fwd = ((nRows - 1) / 2 - rI) * Math.max(baseSp, 44)
      for (let c = 0; c < row.length; c++) {
        out.set(row[c], toWorld(row[c], fwd, (c - (row.length - 1) / 2) * rSp))
      }
    }
  } else {
    const cols = clamp(Math.ceil(n / (n <= 4 ? 1 : 2)), 2, 10)
    const rows = Math.ceil(n / cols)
    for (let i = 0; i < n; i++) {
      const u = sorted[i]
      const rI = Math.floor(i / cols)
      const inRow = Math.min(cols, n - rI * cols)
      const cI = (i % cols) - (inRow - 1) / 2
      out.set(u, toWorld(u, ((rows - 1) / 2 - rI) * baseSp * 1.05, cI * baseSp * 1.02))
    }
  }
  return out
}

function applyFormationToSelection(formId) {
  const side = activeSide
  const troops = sel.filter(v => D[v.k][3] && !isEngineer(v) && isOwned(v, side) && v.h > 0)
  if (!troops.length) return
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'formation', formId, ids: troops.map(v => v.id) })
    eco[side].formation = formId
    cache = ''
    return
  }
  eco[side].formation = formId
  for (const v of troops) v.formation = formId

  // Immediately reform selected ground troops right around their current centroid facing toward the front/enemy!
  const groundTroops = troops.filter(v => !v.mountedWallId)
  if (groundTroops.length) {
    let cx = 0, cy = 0
    for (const v of groundTroops) { cx += v.x; cy += v.y }
    cx /= groundTroops.length; cy /= groundTroops.length
    const center = { x: cx, y: cy }
    const foes = units.filter(e => isHostile(groundTroops[0], e) && e.h > 0)
    const refFoe = nearest(center, foes, 2200) || (side === 'mordor' ? citadel() : mordorCamp())
    const dirAngle = refFoe ? Math.atan2(refFoe.y - cy, refFoe.x - cx) : (side === 'mordor' ? Math.PI : 0)
    const slots = computeFormationSlots(groundTroops, center, dirAngle, formId)
    const pts = []
    for (const v of groundTroops) {
      const pt = slots.get(v)
      if (!pt) continue
      v.target = null; v.boardTarget = null; v.siegeBoardTarget = null
      v.goal = pt
      pts.push(pt)
    }
    formationMarks = { pts, t, side }
  }
  const fm = FORMATIONS.find(f => f.id === formId)
  say((fm ? fm.name : formId) + ' formation (' + troops.length + ' troop' + (troops.length === 1 ? '' : 's') + ')')
  if (typeof SFX !== 'undefined') SFX.ui('order', { side })
  cache = ''
  hud()
}

function cycleSelectionFormation() {
  const side = activeSide
  if (!sel.some(v => D[v.k][3] && !isEngineer(v) && !isHero(v) && isOwned(v, side))) return false
  const cur = getSelectionFormation(sel, side)
  const idx = FORMATIONS.findIndex(f => f.id === cur)
  const next = FORMATIONS[(idx + 1) % FORMATIONS.length]
  applyFormationToSelection(next.id)
  return true
}

const GROND_MAX_TROLLS = 4
// All 4 Battle Trolls brace & push solidly from the REAR / REAR-FLANKS of GROND (clear of the flaming wolf jaw!)
const GROND_SLOT_OFFSETS = [
  [-68, -42], // Rear-Left outer push
  [-68,  42], // Rear-Right outer push
  [-88, -18], // Rear-Center-Left heave
  [-88,  18]  // Rear-Center-Right heave
]

function grondAttachedTrolls(gr) {
  if (!gr || gr.k !== 29) return []
  return units.filter(u => u.k === 26 && u.h > 0 && u.grondId === gr.id)
}
function grondAttachedCount(gr) {
  if (!gr || gr.k !== 29) return 0
  let n = 0
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.k === 26 && u.h > 0 && u.grondId === gr.id) n++
  }
  return n
}
function grondSlotWorld(gr, slotIdx) {
  const [fwd, lat] = GROND_SLOT_OFFSETS[slotIdx % 4]
  const f = gr.facing ?? Math.PI
  const fx = Math.cos(f), fy = Math.sin(f)
  const px = -fy, py = fx
  return { x: gr.x + fx * fwd + px * lat, y: gr.y + (fy * fwd + py * lat) * .68 }
}
function attachSingleTrollToGrond(tr, gr) {
  if (!tr || !gr || tr.k !== 26 || gr.k !== 29 || tr.enemy !== gr.enemy || tr.h <= 0 || gr.h <= 0) return false
  if (tr.grondId === gr.id) return true
  const cur = grondAttachedTrolls(gr)
  if (cur.length >= GROND_MAX_TROLLS) return false
  const used = new Set(cur.map(v => v.grondSlot))
  let slot = 0; while (used.has(slot) && slot < GROND_MAX_TROLLS) slot++
  tr.grondId = gr.id; tr.grondSlot = slot; tr.grondApproachId = null
  tr.goal = null; tr.target = null; tr.weaponPose = null
  if (typeof spawnSpark === 'function') {
    for (let i = 0; i < 6; i++) spawnSpark(tr.x, tr.y - 20, (Math.random() - .5) * 40, -18 - Math.random() * 24, .32, 1.4)
  }
  cache = ''
  return true
}
function attachTrollsToGrond(trolls, gr) {
  let ok = 0, heading = 0
  for (const tr of trolls) {
    if (tr.k !== 26 || tr.h <= 0 || tr.enemy !== gr.enemy) continue
    if (dist(tr, gr) <= 105) {
      if (attachSingleTrollToGrond(tr, gr)) ok++
    } else if (grondAttachedCount(gr) + heading < GROND_MAX_TROLLS) {
      tr.grondId = null; tr.grondSlot = null; tr.grondApproachId = gr.id
      tr.goal = { x: gr.x, y: gr.y }; tr.target = null; heading++
    }
  }
  if (activeSide === unitSide(gr)) {
    if (ok) say(ok + ' Battle Troll' + (ok > 1 ? 's' : '') + ' chained to GROND! (+' + (grondAttachedCount(gr) * 20) + '% Speed · +' + (grondAttachedCount(gr) * 25) + '% Power)')
    else if (heading) say('Battle Troll' + (heading > 1 ? 's' : '') + ' rushing to haul GROND!')
    else say('GROND already has ' + GROND_MAX_TROLLS + '/' + GROND_MAX_TROLLS + ' trolls attached!')
  }
  if (ok && typeof SFX !== 'undefined') {
    SFX.grond('horn', gr.x, gr.y)
    if (SFX.voice && trolls[0]) SFX.voice(trolls[0], 'order', Math.min(4, ok))
  }
  cache = ''
}
function detachTrollFromGrond(tr) {
  if (!tr || !tr.grondId) return
  tr.grondId = null; tr.grondSlot = null; tr.grondApproachId = null
  cache = ''
}
function releaseGrondTrolls(gr) {
  if (!gr) return
  for (const u of units) if (u.grondId === gr.id) { u.grondId = null; u.grondSlot = null }
  if (activeSide === unitSide(gr)) say('GROND tow chains released!')
  cache = ''
}
function tickGrondTrolls(dt) {
  for (let i = 0; i < units.length; i++) {
    const tr = units[i]
    if (tr.k !== 26 || !tr.grondId) continue
    const gr = _unitMap.get(tr.grondId)
    if (!gr || gr.h <= 0 || gr.k !== 29 || gr.enemy !== tr.enemy) { tr.grondId = null; tr.grondSlot = null; continue }
    const pt = grondSlotWorld(gr, tr.grondSlot || 0)
    const lerp = Math.min(1, dt * 8.5)
    tr.x += (pt.x - tr.x) * lerp
    tr.y += (pt.y - tr.y) * lerp
    tr.facing = gr.facing
    tr.moving = !!gr.moving
    if (gr.moving) tr.stride = (tr.stride || 0) + (24 * (1 + 0.20 * grondAttachedCount(gr))) * dt
  }
}
function drawGrondChains(ctx) {
  ctx.save()
  for (let i = 0; i < units.length; i++) {
    const tr = units[i]
    if (tr.k !== 26 || tr.h <= 0 || !tr.grondId) continue
    const gr = _unitMap.get(tr.grondId)
    if (!gr || gr.h <= 0) continue
    const gOff = terrainOffset(gr), tOff = terrainOffset(tr)
    const f = gr.facing ?? Math.PI
    const latSgn = ((tr.grondSlot || 0) % 2 === 0) ? -1 : 1
    const isOuter = (tr.grondSlot || 0) < 2
    // Anchor heavy forged iron push-chains/braces directly to GROND's REAR timber bumper!
    const ax = gr.x - Math.cos(f) * 38 - Math.sin(f) * latSgn * (isOuter ? 28 : 12)
    const ay = gr.y + gOff - Math.sin(f) * 38 * .64 + Math.cos(f) * latSgn * (isOuter ? 16 : 8) - 22
    const bx = tr.x + Math.cos(f) * 14
    const by = tr.y + tOff - 28
    const mx = (ax + bx) * .5, my = (ay + by) * .5 + (gr.moving ? 3 : 7)
    // Heavy forged iron link shadow
    ctx.strokeStyle = 'rgba(10, 8, 6, 0.72)'
    ctx.lineWidth = 4.2
    ctx.setLineDash([])
    ctx.beginPath(); ctx.moveTo(ax, ay + 1.5); ctx.quadraticCurveTo(mx, my + 1.5, bx, by + 1.5); ctx.stroke()
    // Tight realistic dark iron chain links
    ctx.strokeStyle = '#5c544e'
    ctx.lineWidth = 2.8
    ctx.setLineDash([4, 2.5])
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke()
    ctx.strokeStyle = gr.moving ? 'rgba(220, 148, 78, 0.52)' : 'rgba(168, 158, 146, 0.36)'
    ctx.lineWidth = 1.1
    ctx.setLineDash([2, 4.5])
    ctx.beginPath(); ctx.moveTo(ax, ay - 0.5); ctx.quadraticCurveTo(mx, my - 0.5, bx, by - 0.5); ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.restore()
}

function trollWideSwingReady(u) {
  return u ? Math.ceil(Math.max(0, (u.wideSwingCd || 0) - t)) : 0
}
function triggerTrollWideSwing(trolls) {
  const list = Array.isArray(trolls) ? trolls : [trolls]
  let fired = 0
  for (const tr of list) {
    if (!tr || tr.k !== 26 || tr.h <= 0 || tr.wideSwingPose || trollWideSwingReady(tr) > 0) continue
    const enemies = units.filter(v => isHostile(tr, v) && v.h > 0 && !isFlying(v) && !v.mountedWallId)
    const foe = (tr.target && isHostile(tr, tr.target) && tr.target.h > 0) ? tr.target : nearest(tr, enemies, 180)
    const ang = foe ? Math.atan2(foe.y - tr.y, foe.x - tr.x) : (tr.facing ?? Math.PI)
    tr.facing = ang
    tr.wideSwingCd = t + 14.0
    tr.wideSwingPose = { start: t, dur: 0.95, contact: 0.46, hitDone: false, angle: ang }
    tr.weaponPose = null
    fired++
  }
  if (fired && typeof SFX !== 'undefined') {
    if (SFX.voice) SFX.voice(list[0], 'wide', fired)
    else SFX.melee('heavy', list[0].x, list[0].y, list[0])
  }
  if (fired && list[0] && unitSide(list[0]) === activeSide) say('Battle Troll unleashes WIDE SWING!')
  cache = ''
  return fired > 0
}
function mordorHeroAlive() {
  return units.some(v => v.h > 0 && isOwned(v, 'mordor') && (isHero(v) || v.k === 39))
}
function orcFrenzyReady(u) {
  return u ? Math.ceil(Math.max(0, (u.frenzyCd || 0) - t)) : 0
}
function triggerOrcFrenzy(orcs) {
  const list = (Array.isArray(orcs) ? orcs : [orcs]).filter(u => u && u.h > 0 && ORC_FRENZY_TYPES.has(u.k) && isOwned(u, 'mordor'))
  if (!list.length) return false
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    MP.sendCommand({ type: 'orcFrenzy', ids: list.map(v => v.id) })
    return true
  }
  if (!mordorHeroAlive()) {
    if (activeSide === 'mordor') say('Orc Frenzy requires a Mordor Hero on the battlefield (Gothmog, Witch-king, Balrog, or Sauron)!')
    return false
  }
  let fired = 0
  for (const o of list) {
    if (orcFrenzyReady(o) > 0) continue
    o.frenzyUntil = Math.max(o.frenzyUntil || 0, t + 8.0)
    o.frenzyCd = t + 20.0
    if (fired < 10 && typeof heroFX !== 'undefined') {
      heroFX.push({ type: 'ring', x: o.x, y: o.y + terrainOffset(o), r: 44, color: '#ff4218', start: t, dur: 0.65 })
    }
    fired++
  }
  if (!fired) {
    const cd = Math.min(...list.map(orcFrenzyReady))
    if (activeSide === 'mordor') say('Orc Frenzy ready in ' + cd + 's')
    return false
  }
  if (typeof SFX !== 'undefined') {
    if (SFX.voice) SFX.voice(list[0], 'attack', Math.min(6, fired))
    else SFX.ui('hero_spawn', { side: 'mordor' })
  }
  if (activeSide === 'mordor') say('ORC FRENZY! ' + fired + ' Orc' + (fired > 1 ? 's' : '') + ' surge forward (+28% speed, +35% attack rate & +35% strength)!')
  cache = ''
  return true
}
function tickTrollWideSwings(dt) {
  for (let i = 0; i < units.length; i++) {
    const tr = units[i]
    if (!tr.wideSwingPose) continue
    const p = tr.wideSwingPose
    const age = t - p.start
    if (!p.hitDone && age >= p.contact) {
      p.hitDone = true
      const R = 128
      const enemies = units.filter(v => isHostile(tr, v) && v.h > 0 && !isFlying(v) && !v.mountedWallId)
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'trollWideArc', x: tr.x, y: tr.y + terrainOffset(tr) - 8, angle: p.angle, r: R, start: t, dur: .52 })
      }
      for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei]
        const d = dist(tr, e)
        if (d > R + D[e.k][1] * .28) continue
        const bearing = Math.atan2(e.y - tr.y, e.x - tr.x)
        const ad = Math.abs(Math.atan2(Math.sin(bearing - p.angle), Math.cos(bearing - p.angle)))
        if (ad <= 1.98) { // 227° sweeping arc!
          const amt = D[e.k][3] ? (D[e.k][2] <= 180 ? 165 : 125) : 95
          dealDamage(tr, e, amt)
          if (e.h > 0 && D[e.k][3] && e.k !== 29 && e.k !== 28) e.stun = Math.max(e.stun || 0, 1.6)
          if (e.h <= 0 && typeof launchUnitRagdoll === 'function') {
            launchUnitRagdoll(e, { kind: 'mace', srcX: tr.x, srcY: tr.y, direct: true })
          }
        }
      }
      if (typeof spawnSmokePuff === 'function') {
        for (let k = 0; k < 6; k++) {
          const sa = p.angle + (k / 5 - .5) * 3.4
          spawnSmokePuff(tr.x + Math.cos(sa) * 58, tr.y + Math.sin(sa) * 34, Math.cos(sa) * 42, Math.sin(sa) * 20 - 16, 8, 26, .68, 'road', .62)
        }
      }
      if (typeof spawnSpark === 'function') {
        for (let k = 0; k < 10; k++) {
          const sa = p.angle + (Math.random() - .5) * 3.2
          spawnSpark(tr.x + Math.cos(sa) * 44, tr.y + Math.sin(sa) * 28 - 10, Math.cos(sa) * (60 + Math.random() * 60), -30 - Math.random() * 45, .38, 1.8)
        }
      }
      if (typeof SFX !== 'undefined') SFX.grond('impact', tr.x, tr.y)
    }
    if (age >= p.dur) { tr.wideSwingPose = null; cache = '' }
  }
}

function triggerTowerVolley(u) {
  if (!u || (u.rapidCd || 0) > t) return
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'towerVolley', id: u.id }); return }
  u.rapidUntil = t + 5.0; u.rapidCd = t + 18.0
  if (typeof SFX !== 'undefined') SFX.ui('power', { side: unitSide(u) })
  if (unitSide(u) === activeSide) say(D[u.k][0] + ': Flaming Volley unleashed!')
  cache = ''
}

function addUpgradeAndHeroCards(btn, hq, side) {
  const lvl = eco[side].baseLevel, upg = eco[side].upgrade
  const maxLvl = typeof maxBaseLevel === 'function' ? maxBaseLevel(side) : (side === 'gondor' ? 5 : 4)
  if (lvl < maxLvl && typeof baseUpgradeConfig === 'function') {
    const nxt = lvl + 1, cfg = baseUpgradeConfig(side, nxt)
    const unlockLabel = side === 'gondor'
      ? (nxt === 2 ? 'Legolas' : nxt === 3 ? 'Gandalf the White' : nxt === 4 ? 'Éomer, Éowyn & Riders of Rohan' : 'Black Ships (Aragorn & Army of the Dead at 12:00)')
      : (nxt === 2 ? 'Gothmog' : nxt === 3 ? 'Witch-king' : nxt === 4 ? 'Balrog (Flame of Udûn)' : 'Bridge of Osgiliath & Steady Reinforcements')
    const reqMissing = !!(cfg.reqBuilding && !units.some(v => v.k === cfg.reqBuilding && !v.build && v.h > 0))
    const subTxt = upg ? Math.ceil(upg.left) + 's left' : reqMissing ? 'Needs ' + D[cfg.reqBuilding][0] : '◉ ' + cfg.gold + ' &nbsp; ◈ ' + cfg.iron
    btn('<span class="badge">Lv ' + nxt + '</span><img alt="" src="' + art[hq.k].src + '">' + (upg ? 'Upgrading...' : 'Upgrade Lv ' + nxt) + '<span>' + subTxt + '</span>', () => startBaseUpgrade(side), (reqMissing ? 'Build ' + D[cfg.reqBuilding][0] + ' first · ' : '') + 'Upgrade to Level ' + nxt + ': +' + cfg.hpBonus + ' HP, +' + cfg.capBonus + ' unit cap, faster tribute & unlocks ' + unlockLabel, 'card upgrade' + (reqMissing && !upg ? ' locked' : ''), !!upg || reqMissing)
  }
  // Gondor: Gimli (Lv1), Legolas (Lv2), Gandalf (Lv3). Aragorn is NEVER trained at the Citadel!
  const heroKs = side === 'gondor' ? [31, 32, 36] : [34, 35, 41]
  for (const hk of heroKs) {
    const info = typeof HERO_INFO !== 'undefined' ? HERO_INFO[hk] : null
    if (!info) continue
    const alive = units.find(v => v.k === hk && v.h > 0)
    const inQ = units.some(v => unitSide(v) === side && v.queue?.some(q => q.k === hk))
    const lockMsg = canTrainHero(side, hk)
    const unlocked = !lockMsg || !!alive
    const status = alive ? 'Active · Locate' : inQ ? 'Summoning...' : lockMsg ? (lvl < info.reqLevel ? 'Needs Lv ' + info.reqLevel : 'Needs ' + D[info.reqBuilding][0].replace('Gondor ', '')) : '◉ ' + D[hk][6] + ' &nbsp; ◈ ' + D[hk][7]
    const heroIconSrc = (hk === 35 && (!alive || alive.mountedFellbeast) && witchKingFlyArt.naturalWidth) ? witchKingFlyArt.src : art[hk].src
    btn('<span class="badge">Hero Lv' + info.reqLevel + '</span><img alt="" data-unit="' + hk + '" src="' + heroIconSrc + '">' + D[hk][0].replace(' of Angmar', '').replace(' the White', '') + '<span>' + status + '</span>', () => {
      if (alive) { cam = { x: alive.x, y: alive.y }; sel = [alive]; view() }
      else train(hk, hq, side)
    }, D[hk][0] + ' · ' + info.powerName + ' (' + info.passive + ')', 'card hero' + (!unlocked ? ' locked' : ''), !unlocked || inQ)
  }
  // Gondor Level 4 single button: One-time 200-Rider Ride of the Rohirrim (subsequent respawns summon Éomer & Éowyn at the Citadel!)
  if (side === 'gondor' && typeof summonRohirrim === 'function') {
    const rohLeader = rohirrimAlive()
    const rohUsed = !!eco.gondor.rohirrimSummoned
    const rohUnlocked = lvl >= 4 || !!rohLeader
    const rohLabel = rohUsed && !rohLeader ? 'Éomer & Éowyn' : 'Rohirrim'
    const rohStatus = rohLeader ? 'Active · Locate' : lvl < 4 ? 'Needs Lv 4' : '◉ ' + ROHIRRIM_COST.gold + ' &nbsp; ◈ ' + ROHIRRIM_COST.iron
    const rohTitle = rohUsed
      ? 'Respawn Éomer & Éowyn at the Citadel of Minas Tirith (the 200-Rider host only spawns once per match)'
      : 'Ride of the Rohirrim (Lv 4 · Once per match) · Summons Éomer, Éowyn & 200 Riders of Rohan in the Northern Pelennor Grasslands!'
    btn('<span class="badge">Lv 4</span><img alt="" data-unit="42" src="' + art[42].src + '">' + rohLabel + '<span>' + rohStatus + '</span>', () => {
      if (rohLeader) {
        const riders = units.filter(v => (v.k === 42 || v.k === 43 || v.k === 20) && v.h > 0)
        cam = { x: rohLeader.x, y: rohLeader.y }; sel = riders.length ? riders : [rohLeader]; view()
      } else summonRohirrim()
    }, rohTitle, 'card hero' + (!rohUnlocked ? ' locked' : ''), !rohUnlocked)
    // Gondor Level 5 + 12:00 Black Ships status / locate card (Aragorn & 3 Army of the Dead clusters — not trainable!)
    const aragornAlive = units.find(v => v.k === 33 && v.h > 0)
    const shipSailing = typeof blackShip !== 'undefined' && blackShip && !blackShip.moored
    const bMin = typeof BLACK_SHIPS_MIN_TIME !== 'undefined' ? BLACK_SHIPS_MIN_TIME : 720
    if (aragornAlive) {
      btn('<span class="badge">Lv 5</span><img alt="" data-unit="33" src="' + art[33].src + '">Aragorn<span>Active · Locate</span>', () => {
        cam = { x: aragornAlive.x, y: aragornAlive.y }; sel = [aragornAlive]; view()
      }, 'Aragorn & the Army of the Dead · arrived via the Black Ships at Harlond!', 'card hero', false)
    } else if (shipSailing) {
      btn('<span class="badge">Harlond</span><img alt="" src="' + corsairArt.src + '">Black Ships<span>' + (blackShip.revealed ? 'Storming!' : 'Sailing...') + '</span>', () => {
        const age = t - blackShip.since, f = ease(clamp(age / 5.2, 0, 1))
        cam = { x: mix(blackShip.sx, blackShip.x, f), y: mix(blackShip.sy, blackShip.y, f) }; view()
      }, 'Disguised Corsair Warship sailing up the River Anduin toward Harlond!', 'card hero', false)
    } else if (!eco.gondor.blackShipsTriggered) {
      const bsStat = lvl >= 5 ? 'In ' + clock(Math.max(0, bMin - t)) : 'Lv 5 & 12:00'
      btn('<span class="badge">Lv 5</span><img alt="" src="' + corsairArt.src + '">Black Ships<span>' + bsStat + '</span>', () => {}, 'Aragorn cannot be trained at the Citadel. Reach Citadel Lv 5 and 12:00 play time to summon the disguised Corsair Warship carrying Aragorn & 3 invulnerable Army of the Dead clusters!', 'card hero locked', true)
    }
  }
}

function recordUnitDestroyed(u) {
  const loser = unitSide(u)
  if (loser !== 'gondor' && loser !== 'mordor') return
  const killer = loser === 'gondor' ? 'mordor' : 'gondor'
  const ls = eco[loser]?.stats, ks = eco[killer]?.stats
  if (ls) ls.losses++
  if (!ks) return
  ks.kills++
  const k = u.k
  if (HERO_TYPES.has(k)) ks.heroesKilled++
  else if (BEAST_TYPES.has(k) || k === 30) ks.beastsKilled++
  else if (SIEGE_TYPES.has(k)) ks.siegeKilled++
  else if (!D[k][3]) ks.structuresKilled++
  else ks.troopsKilled++
  const val = (k === 0 || k === 10) ? 1200 : (k === 28 || k === 29 || k === 45 || k === 1) ? 650 : HERO_TYPES.has(k) ? 600 : Math.max(40, Math.round(D[k][6] + D[k][7] * 1.6))
  ks.killScore += val
  if (typeof recordEnhKill === 'function') recordEnhKill(u)
}

function battleRank(total, won, side) {
  const dark = side === 'mordor'
  if (won && total >= 6500) return { grade: 'S', title: dark ? 'Lord of the Rings' : 'King Elessar' }
  if (total >= 4600) return { grade: 'A', title: dark ? 'Witch-king of Angmar' : 'Steward of Gondor' }
  if (total >= 3000) return { grade: 'B', title: dark ? 'Lieutenant of Barad-dûr' : 'Marshal of the Mark' }
  if (total >= 1600) return { grade: 'C', title: dark ? 'Captain of Mordor' : 'Captain of Gondor' }
  return { grade: 'D', title: dark ? 'Orc Taskmaster' : 'Citadel Guard' }
}

function computeSideScore(side, won) {
  const st = eco[side]?.stats || makeStats()
  const combat = Math.round(st.killScore)
  const economy = Math.round((st.goldEarned + st.ironEarned * 1.5) * .25) + st.built * 120 + ((eco[side]?.baseLevel || 1) - 1) * 350
  const surviving = units.filter(u => unitSide(u) === side && u.h > 0 && u.k !== 8).length
  const hq = factionBase(side)
  const hqRatio = hq && hq.h > 0 ? clamp(hq.h / maxHp(hq), 0, 1) : 0
  const preservation = Math.max(0, surviving * 45 + Math.round(hqRatio * 600) - st.losses * 22)
  const victoryBonus = won ? (1500 + Math.max(0, Math.round((900 - t) * 1.5))) : 0
  const total = combat + economy + preservation + victoryBonus
  return { side, won, total, combat, economy, preservation, victoryBonus, surviving, baseLevel: eco[side]?.baseLevel || 1, hqPct: Math.round(hqRatio * 100), rank: battleRank(total, won, side), stats: { ...st, goldEarned: Math.round(st.goldEarned), ironEarned: Math.round(st.ironEarned) } }
}

function buildEndScore() {
  const mordorWon = end.includes('Sauron') || end.includes('fallen')
  const gondorWon = end.includes('Gondor') || end.includes('broken')
  const primarySide = matchMode === 'gondor' ? 'gondor' : 'mordor'
  const mordor = computeSideScore('mordor', mordorWon), gondor = computeSideScore('gondor', gondorWon)
  const primary = primarySide === 'mordor' ? mordor : gondor
  let best = primary.total, isNewBest = false
  if (matchMode !== 'versus') {
    const key = 'lotr_minas_tirith_best_' + matchMode
    try {
      const prev = parseInt(localStorage.getItem(key) || '0', 10) || 0
      if (primary.total > prev) { localStorage.setItem(key, String(primary.total)); isNewBest = primary.total > 0 }
      best = Math.max(prev, primary.total)
    } catch (_) {}
  }
  return { mode: matchMode, time: t, mordor, gondor, primary, best, isNewBest }
}

const fmtNum = n => Math.round(n).toLocaleString('en-US')
function renderScoreCard(sc) {
  if (sc.mode === 'versus') {
    const col = (s, lbl) => '<div class="scoreCol' + (s.won ? ' win' : '') + '"><div class="colHead"><small>' + lbl + (s.won ? ' · Winner' : '') + '</small><span class="colScore">' + fmtNum(s.total) + '</span></div>'
      + '<div class="colLine"><span>Rank</span><b>' + s.rank.grade + ' · ' + s.rank.title + '</b></div>'
      + '<div class="colLine"><span>Slain</span><b>' + s.stats.kills + '</b></div>'
      + '<div class="colLine"><span>Losses / Left</span><b>' + s.stats.losses + ' / ' + s.surviving + '</b></div>'
      + '<div class="colLine"><span>Built / HQ Lv</span><b>' + s.stats.built + ' / Lv ' + s.baseLevel + '</b></div></div>'
    return '<div class="scoreBox"><div class="scoreTop"><div><small>Battle of Pelennor Fields · 2P Scoreboard</small><div class="scoreMeta"><span>Duration: <b>' + clock(sc.time) + '</b></span></div></div></div><div class="scoreVersus">' + col(sc.mordor, 'P1 Sauron') + col(sc.gondor, 'P2 Gondor') + '</div></div>'
  }
  const p = sc.primary, st = p.stats
  return '<div class="scoreBox"><div class="scoreTop"><div><small>' + (p.won ? 'Final Victory Score' : 'Final Battle Score') + '</small><div class="scoreVal">' + fmtNum(p.total) + '</div>'
    + '<div class="scoreMeta"><span>Time: <b>' + clock(sc.time) + '</b></span><span>Best: <b>' + fmtNum(sc.best) + '</b></span>' + (sc.isNewBest ? '<span class="newBest">New Best</span>' : '') + '</div></div>'
    + '<div class="scoreBadge"><span class="scoreGrade">' + p.rank.grade + '</span><div class="scoreTitle">' + p.rank.title + '<span>' + (p.won ? 'Victory' : 'Defeat') + '</span></div></div></div>'
    + '<div class="scoreStats"><div class="scoreStat"><small>Enemies Slain</small><b>' + st.kills + '</b><i>' + st.troopsKilled + ' troops · ' + st.beastsKilled + ' beasts · ' + st.structuresKilled + ' buildings</i></div>'
    + '<div class="scoreStat"><small>Force Preservation</small><b>' + p.surviving + ' left · ' + p.hqPct + '% HQ</b><i>' + st.losses + ' lost · ' + st.trained + ' trained</i></div>'
    + '<div class="scoreStat"><small>Stronghold &amp; Tier</small><b>' + st.built + ' built · Lv ' + p.baseLevel + '</b><i>HQ Tier ' + p.baseLevel + '/' + (p.side === 'mordor' ? 4 : 5) + '</i></div>'
    + '<div class="scoreStat"><small>Tribute Gathered</small><b>◉ ' + fmtNum(st.goldEarned) + ' &nbsp; ◈ ' + fmtNum(st.ironEarned) + '</b><i>Gold &amp; Forged Iron</i></div></div>'
    + (typeof renderChronicleExtras === 'function' ? renderChronicleExtras() : '') + '</div>'
}

function panel() {
  if (typeof board !== 'undefined' && board.open) board.close()
  paused = true
  if (end && !endScore) endScore = buildEndScore()
  const modes = [
    ['mordor', '1P Armies of Sauron', 'Cross the surrounding lakes in War Barges, unleash Mûmakil transports, Trolls, GROND, Nazgûl & Witch-king!'],
    ['gondor', '1P Gondor & Rohan', 'Construct Barracks, Archery Range, Rohan Stables & Eyrie in Minas Tirith; rally Gimli, Legolas, Aragorn & Eagles!'],
    ['versus', '2P Human Battle', 'Two commanders: Sauron vs Gondor · Press Tab to switch sides']
  ]
  const dOrder = typeof AI_DIFF_ORDER !== 'undefined' ? AI_DIFF_ORDER : ['easy', 'normal', 'hard', 'legendary']
  const dCfg = typeof aiDiffCfg === 'function' ? aiDiffCfg() : { id: 'normal', label: 'Normal', desc: '' }
  const diffHtml = '<div class="panelDiffHead"><small>Opponent AI Difficulty</small><span id="panelDiffHint">' + dCfg.desc + '</span></div>'
    + '<div class="diffGrid">' + dOrder.map(id => {
      const c = typeof AI_DIFFICULTIES !== 'undefined' ? AI_DIFFICULTIES[id] : { id, label: id, short: '' }
      return '<button data-diff="' + id + '" class="' + (dCfg.id === id ? 'active' : '') + '"><strong>' + c.label + '</strong><i>' + c.short + '</i></button>'
    }).join('') + '</div>'
  const dlg = $('panel')
  dlg.classList.toggle('ended', !!end)
  dlg.innerHTML = '<small>The Return of the King · ' + (end ? 'Chronicle of Battle' : 'Command & Modes') + '</small><h2>' + (end || 'Battle of Minas Tirith') + '</h2>'
    + '<p>' + (end ? (end.includes('Sauron') || end.includes('fallen') ? 'Shadow falls over the White City of Gondor.' : 'The White City stands unbroken upon the Pelennor Fields!') : 'Command the <b>Armies of Sauron</b> arriving across the surrounding lakes in War Barges — load Orc Archers &amp; troops onto <b>Mûmakil transports</b>, shatter the Great Gate with <b>GROND</b>, and unleash <b>Nazgûl</b> &amp; the <b>Witch-king of Angmar</b>. Or defend Minas Tirith by building city facilities for Pikemen, Archers, <b>Riders of Rohan</b>, <b>Great Eagles</b>, <b>Gimli</b>, <b>Legolas</b> &amp; <b>Aragorn</b>!') + '</p>'
    + (end ? renderScoreCard(endScore) : '')
    + (typeof MP !== 'undefined' && MP.active
      ? '<p><b>Online 2P Room ' + MP.roomCode + '</b> · You command <b>' + (MP.mySide === 'gondor' ? 'Gondor &amp; Rohan' : 'Armies of Sauron') + '</b> (' + (MP.opponentOnline ? 'Opponent connected' : 'Waiting for opponent…') + ')</p>'
      : '<div class="modeGrid">' + modes.map(([id, title, desc]) => '<button data-mode="' + id + '" class="' + (matchMode === id ? 'active' : '') + '"><strong>' + title + '</strong>' + desc + '</button>').join('') + '</div>' + diffHtml)
    + (end ? '' : '<p><b>Controls:</b> Drag to pan (Pinch to zoom on phone) · Tap/Click to select · Long-press or <b>⌖</b> Order mode (or Right-click) to move, attack, repair or board · <b>[Q]</b> Power · <b>[V]</b> Formation · <b>[Home]</b> HQ · <b>[Space]</b> Pause.</p>')
    + (end ? '' : '<button id="resume">Resume</button>')
    + (typeof MP !== 'undefined' && MP.active
      ? '<button id="leaveOnlineBtn">Leave Online Match</button>'
      : '<button id="onlineMenuBtn">🌐 Online 2P Battle</button><button id="reset">Restart current mode</button><button id="startMidBattle">Start in Middle of Battle</button>')
  dlg.showModal()
  if (end && typeof drawChronicleTimeline === 'function') drawChronicleTimeline()
  for (const b of dlg.querySelectorAll('[data-mode]')) b.onclick = () => startMatch(b.dataset.mode)
  for (const b of dlg.querySelectorAll('[data-diff]')) b.onclick = () => {
    if (typeof setAIDifficulty === 'function') setAIDifficulty(b.dataset.diff)
    if (typeof SFX !== 'undefined') SFX.ui('click')
  }
  if (!end) $('resume').onclick = closePanel
  if ($('onlineMenuBtn')) $('onlineMenuBtn').onclick = () => { dlg.close(); if (typeof MP !== 'undefined') MP.openLobby() }
  if ($('leaveOnlineBtn')) $('leaveOnlineBtn').onclick = () => { if (typeof MP !== 'undefined') MP.leaveRoom(); dlg.close(); startMatch('mordor') }
  if ($('reset')) $('reset').onclick = () => startMatch(matchMode)
  if ($('startMidBattle')) $('startMidBattle').onclick = () => startMatch(matchMode, { midBattle: true })
}
function closePanel() { if (!end) { $('panel').close(); if (!(typeof MP !== 'undefined' && MP.active)) paused = false } }
$('panel').oncancel = e => { e.preventDefault(); closePanel() }
$('menu').onclick = panel
$('pause').onclick = () => {
  if (typeof MP !== 'undefined' && MP.isGuest()) { MP.sendCommand({ type: 'pauseToggle' }); return }
  paused = !paused
  if (typeof SFX !== 'undefined') SFX.ui('pause')
}
if ($('mute')) $('mute').onclick = () => { if (typeof SFX !== 'undefined') SFX.toggleMute() }

function hit(p) {
  const pt = p._raw || p
  const direct = [...units].reverse().sort((a, b) => Number(isFlying(b)) - Number(isFlying(a)) || Number(!!D[b.k][3]) - Number(!!D[a.k][3]) || Number(b.k === 38) - Number(a.k === 38) || Number(!!b.archSlotId) - Number(!!a.archSlotId)).find(u => {
    if (u.k === 37) return false
    if (u.k === 1 && u.archSlotId && typeof archSlotById === 'function') {
      const sl = archSlotById(u.archSlotId)
      if (sl) {
        const cy = sl.y - (sl.elevBase + sl.elevTop) * 0.5
        return Math.abs(pt.x - sl.x) < Math.max(46, 24 / s) && Math.abs(pt.y - cy) < Math.max(66, 30 / s)
      }
    }
    const w = unitDrawW(u), a = unitDrawArt(u), h = a?.naturalWidth ? w * a.height / a.width : 48
    const lift = isFlying(u) ? 72 : 0
    const y = u.y + terrainOffset(u) - lift
    const tp = lastPointerType === 'touch' ? 6 / s : 0
    return Math.abs(pt.x - u.x) < Math.max(18 / s + tp, w * .48 + tp * .5) && pt.y > y - h * .76 - 14 / s - tp && pt.y < y + h * .3 + 12 / s + tp
  })
  if (direct) return direct
  return typeof hitWallSegment === 'function' ? hitWallSegment(pt) : null
}

function validSite(p, k) {
  const side = MORDOR_TYPES.has(k) ? 'mordor' : 'gondor'
  if (k === 37) {
    return side === 'gondor' && isEngineer(sel[0]) && unitSide(sel[0]) === 'gondor' && typeof nearestWallSlot === 'function' && !!nearestWallSlot(p, 190, true)
  }
  if (k === 38) {
    if (!hasGoodBuilding(6)) return false
    const ts = typeof nearestTrebSlot === 'function' ? nearestTrebSlot(p, 175) : null
    return !!(ts && isWallSlotBuilt(ts.wallSlotId) && !trebUnitOnSlot(ts.id))
  }
  // Gondor Watchtower (k=2) snapping cleanly into an open Wall Watchtower Socket!
  if (k === 2 && isEngineer(sel[0]) && unitSide(sel[0]) === 'gondor' && typeof nearestTowerSlot === 'function') {
    const wt = nearestTowerSlot(p, 128, true)
    if (wt) return true
  }
  // Gondor Great Gate (k=1) snapping cleanly into an active open Level 2/3 Stairway Archway!
  if (k === 1 && isEngineer(sel[0]) && unitSide(sel[0]) === 'gondor' && typeof nearestArchGateSlot === 'function') {
    const ag = nearestArchGateSlot(p, 155, true)
    if (ag) return true
  }
  const hq = factionBase(side)
  // Good production buildings MUST be built cleanly on Level 1, Level 2, or Level 3 of Minas Tirith!
  if (typeof mtValidBuildSpot === 'function' && !mtValidBuildSpot(p, k)) return false
  if (side === 'mordor' && typeof mtLevelAt === 'function' && mtLevelAt(p) >= 1) return false
  const inRange = (hq && dist(hq, p) <= 1650)
    || sel.some(w => isEngineer(w) && unitSide(w) === side && dist(w, p) <= 850)
    || units.some(b => unitSide(b) === side && !D[b.k][3] && b.h > 0 && dist(b, p) <= 720)
  return isEngineer(sel[0]) && unitSide(sel[0]) === side && inRange
    && !units.some(v => !isFlying(v) && v.k !== 37 && (!D[v.k][3] || unitSide(v) !== side) && dist(p, v) < (D[k][1] + D[v.k][1]) * .40)
    && !trenchAt(p, 22) && openGround[tile(p)] && p.y >= 70 && p.y <= MH - 70 && p.x >= 70 && p.x <= MW - 70
}

function order(p, v) {
  if (mode === 'attackMove' && typeof issueAttackMove === 'function') { issueAttackMove(p); return }
  if (mode === 'strafe') { requestStrafe(p, activeSide); return }
  if (mode === 'barge') { if (callBarge(activeSide, p)) mode = ''; return }
  if (mode === 'power') {
    const hero = sel.find(u => isHero(u) && isOwned(u, activeSide))
    if (hero && castHeroPower(hero, v || p)) mode = ''
    return
  }
  if (mode === 'mumakCharge') {
    const mms = sel.filter(u => u.k === 28 && isOwned(u, activeSide) && u.h > 0)
    let fired = false
    for (const mm of mms) if (castMumakilCharge(mm, v || p)) fired = true
    if (fired || !mms.length) mode = ''
    return
  }
  if (buildingMode()) {
    const k = +mode
    if (typeof MP !== 'undefined' && MP.isGuest()) {
      const workers = sel.filter(wr => isEngineer(wr) && isOwned(wr, MP.mySide)).map(wr => wr.id)
      let slotId = ''
      if (k === 37) { const sl = typeof nearestWallSlot === 'function' ? nearestWallSlot(p, 190, true) : null; if (!sl) return say('Tap any highlighted open wall arc on Level 1, 2, or 3'); slotId = sl.id }
      else if (k === 38) { if (!hasGoodBuilding(6)) return say('Build a Siege Workshop first!'); const ts = typeof nearestTrebSlot === 'function' ? nearestTrebSlot(p, 175) : null; if (!ts || !isWallSlotBuilt(ts.wallSlotId) || trebUnitOnSlot(ts.id)) return say('Tap a glowing Wall Trebuchet Bastion Pad'); slotId = ts.id }
      else if (k === 2 && MP.mySide === 'gondor') { const wt = typeof nearestTowerSlot === 'function' ? nearestTowerSlot(p, 128, true) : null; if (wt) slotId = wt.id }
      else if (k === 1 && MP.mySide === 'gondor') { const ag = typeof nearestArchGateSlot === 'function' ? nearestArchGateSlot(p, 155, true) : null; if (ag) slotId = ag.id }
      MP.sendCommand({ type: 'build', k, x: Math.round(p.x), y: Math.round(p.y), workerIds: workers, slotId })
      mode = ''
      return
    }
    if (k === 37) {
      if (!isEngineer(sel[0]) || !isOwned(sel[0], 'gondor')) { mode = ''; return }
      const sl = typeof nearestWallSlot === 'function' ? nearestWallSlot(p, 190, true) : null
      if (!sl) return say('Click any highlighted open wall arc on Level 1, 2, or 3 of Minas Tirith')
      if (pay(37, 'gondor')) {
        const w = placeWallOnSlot(sl, true)
        for (const worker of sel.filter(wr => isEngineer(wr) && isOwned(wr, 'gondor'))) assignBuild(worker, w, true)
        sel = [w]; mode = ''
        if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
        say('Constructing ' + sl.label + '!')
      }
      return
    }
    if (k === 38) {
      if (activeSide !== 'gondor') { mode = ''; return }
      if (!hasGoodBuilding(6)) return say('Build a Siege Workshop in Minas Tirith first!')
      const ts = typeof nearestTrebSlot === 'function' ? nearestTrebSlot(p, 175) : null
      if (!ts) return say('Place Wall Trebuchets onto a glowing Wall Trebuchet Bastion Pad')
      if (!isWallSlotBuilt(ts.wallSlotId)) return say('Build the Level ' + ts.lvl + ' Minas Tirith Wall here first!')
      if (trebUnitOnSlot(ts.id)) return say('This Wall Trebuchet bastion already holds a Trebuchet')
      if (pay(38, 'gondor')) {
        const tr = placeTrebuchetOnSlot(ts, true)
        const masons = sel.filter(wr => wr.k === 16 && isOwned(wr, 'gondor'))
        if (masons.length) {
          for (const worker of masons) assignBuild(worker, tr, true)
        } else {
          const idle = units.find(wr => wr.k === 16 && wr.h > 0 && !wr.workSite && !wr.jobs?.length) || units.find(wr => wr.k === 16 && wr.h > 0)
          if (idle) assignBuild(idle, tr, false)
        }
        sel = [tr]; mode = ''
        if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
        say('Constructing Wall Trebuchet on ' + ts.label + '!')
      }
      return
    }
    if (!isEngineer(sel[0]) || !isOwned(sel[0], activeSide)) { mode = ''; return }
    // Embed Gondor Watchtower (k=2) directly into a Minas Tirith Wall Watchtower Socket if snapped!
    if (k === 2 && activeSide === 'gondor' && typeof nearestTowerSlot === 'function') {
      const wt = nearestTowerSlot(p, 128, true)
      if (wt) {
        if (pay(2, 'gondor')) {
          const b = placeWallTowerOnSlot(wt, true)
          for (const worker of sel.filter(w => isEngineer(w) && isOwned(w, 'gondor'))) assignBuild(worker, b, true)
          sel = [b]; mode = ''
          if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
          say('Building Watchtower into ' + wt.label + ' (+180 HP, +range)!')
        }
        return
      }
    }
    // Snap Great Gate (k=1) directly into an active Level 2/3 Stairway Archway!
    if (k === 1 && activeSide === 'gondor' && typeof nearestArchGateSlot === 'function') {
      const ag = nearestArchGateSlot(p, 155, true)
      if (ag) {
        if (pay(1, 'gondor')) {
          const g = placeArchGateOnSlot(ag, true)
          for (const worker of sel.filter(w => isEngineer(w) && isOwned(w, 'gondor'))) assignBuild(worker, g, true)
          sel = [g]; mode = ''
          if (typeof SFX !== 'undefined') SFX.ui('place', { side: 'gondor' })
          say('Building Gate inside ' + ag.label + '!')
        }
        return
      }
    }
    if (GOOD_CITY_BUILDINGS.has(k) && !inMinasTirithCity(p)) return say('This structure must be built inside the City of Minas Tirith!')
    if (!validSite(p, k)) return say('Choose clear ground near your builder or stronghold')
    if (pay(k, activeSide)) {
      const b = add(k, p.x, p.y); b.build = D[k][8]
      for (const worker of sel.filter(w => isEngineer(w) && isOwned(w, activeSide))) assignBuild(worker, b, true)
      sel = [b]; mode = ''
      if (typeof SFX !== 'undefined') SFX.ui('place', { side: activeSide })
    }
    return
  }
  const group = sel.filter(u => isOwned(u, activeSide) && D[u.k][3])
  const selProducers = sel.filter(u => isOwned(u, activeSide) && isProducer(u) && !u.build && u.h > 0)
  if ((mode === 'rally' || !group.length) && selProducers.length) {
    if (!(mode !== 'rally' && v && isHostile(selProducers[0], v) && D[selProducers[0].k][4] > 0)) {
      setBuildingRally(selProducers, p, v)
      mode = ''
      return
    }
  }
  if (typeof MP !== 'undefined' && MP.isGuest()) {
    if (group.length) MP.sendOrder(p, v, group.map(u => u.id))
    mode = ''
    return
  }
  // Allow selected defensive structures (Nazgûl Aerie, Watchtowers, Wall Trebuchets) to focus-fire a right-clicked enemy!
  if (!group.length && v && sel.some(u => isOwned(u, activeSide) && !D[u.k][3] && D[u.k][4] > 0 && !u.build && isHostile(u, v))) {
    for (const u of sel) {
      if (isOwned(u, activeSide) && !D[u.k][3] && D[u.k][4] > 0 && !u.build && isHostile(u, v)) u.target = v
    }
    mark = { x: v.x, y: v.y, t, attack: true }
    if (typeof SFX !== 'undefined') SFX.ui('attack', { side: activeSide })
    mode = ''
    return
  }
  // Special: right-clicking a friendly Mûmakil with Mordor infantry boards them onto its howdah!
  if (v && isMumakil(v) && isOwned(v, 'mordor') && activeSide === 'mordor' && group.some(u => BOARDABLE_TYPES.has(u.k))) {
    orderBoardMumakil(group, v)
    mode = ''
    return
  }
  // Special: right-clicking a docked Mordor Siege Tower with Mordor infantry climbs them onto the outer wall!
  if (v && typeof isSiegeTower === 'function' && isSiegeTower(v) && v.dockedWallId && isOwned(v, 'mordor') && activeSide === 'mordor' && group.some(u => WALL_WALKABLE.has(u.k) && !u.mountedWallId)) {
    orderBoardDockedSiegeTower(group, v)
    mode = ''
    return
  }
  // Special: right-clicking an intact Level 1 Minas Tirith outer wall with Mordor Siege Tower(s) pushes them to dock & lower drawbridge!
  if (activeSide === 'mordor' && group.some(u => typeof isSiegeTower === 'function' && isSiegeTower(u))) {
    const wpM = typeof hitParapetPoint === 'function' ? hitParapetPoint(p._raw || p) : null
    const wallTgt = (v && v.k === 37 && v.wallLvl === 1 && !v.build) ? v : (wpM && wpM.wallIdx === 0 && wpM.wallUnit ? wpM.wallUnit : null)
    if (wallTgt) {
      let launched = false
      for (const tw of group.filter(u => isSiegeTower(u))) {
        if (orderSiegeTowerAssault(tw, wallTgt, wpM ? wpM.a : null)) launched = true
      }
      if (launched) { mode = ''; return }
    }
  }
  // Special: right-clicking a standing Minas Tirith Wall (37), Archway Gate (1), or any walkable parapet/arched bridge
  // with Gondor OR Mordor foot troops/heroes walks them freely along the battlements & over gentle archways!
  // (Skip if only Masons/Pioneers are selected and clicking a damaged/burning friendly wall or gate so they repair/extinguish it!)
  const engOnlyRepair = group.every(isEngineer) && v && isOwned(v, activeSide) && !D[v.k][3] && (v.h < maxHp(v) || !!v.fireBurn || v.build)
  if (!engOnlyRepair && group.some(u => !isEngineer(u) && WALL_WALKABLE.has(u.k) && (activeSide === 'gondor' || u.mountedWallId || inMinasTirithCity(u)))) {
    const wp = typeof hitParapetPoint === 'function' ? hitParapetPoint(p._raw || p) : null
    if (wp && wp.wallUnit && !(v && isHostile(group[0], v))) {
      orderMountWall(group, wp.wallUnit, false, wp.a, wp.lane)
      mode = ''
      return
    }
    if (v && v.k === 1 && v.archSlotId && isOwned(v, 'gondor') && activeSide === 'gondor' && typeof archSlotById === 'function') {
      const ar = archSlotById(v.archSlotId)
      const wSide = ar && (wallUnitOnSlot(ar.leftWall) || wallUnitOnSlot(ar.rightWall))
      if (ar && wSide && !wSide.build) {
        orderMountWall(group, wSide, false, ar.aCenter)
        mode = ''
        return
      }
    }
    if (v && v.k === 37 && !v.build && (activeSide === 'gondor' || group.some(u => u.mountedWallId || inMinasTirithCity(u)))) {
      const sl = wallSlotById(v.wallSlotId)
      const polClick = sl ? mtPolar({ x: (p._raw || p).x, y: (p._raw || p).y + sl.elevTop }) : null
      const clickA = (sl && polClick && polClick.a >= sl.a0 && polClick.a <= sl.a1) ? polClick.a : null
      orderMountWall(group, v, false, clickA)
      mode = ''
      return
    }
  }
  // Precompute oriented tactical formation slots when moving ground troops (both single & mixed troop types!)
  const isGroundMove = !(v && isHostile(group[0], v))
  const moveFormTroops = isGroundMove ? group.filter(u => !isEngineer(u) && !(onFoot(u) && trenchAt(p, 38))) : []
  let formSlots = null
  if (moveFormTroops.length >= 2) {
    let cx = 0, cy = 0
    for (const u of moveFormTroops) { cx += u.x; cy += u.y }
    cx /= moveFormTroops.length; cy /= moveFormTroops.length
    const moveAng = Math.hypot(p.x - cx, p.y - cy) > 24 ? Math.atan2(p.y - cy, p.x - cx) : (activeSide === 'mordor' ? Math.PI : 0)
    const formId = getSelectionFormation(moveFormTroops, activeSide)
    formSlots = computeFormationSlots(moveFormTroops, p, moveAng, formId)
    formationMarks = { pts: [...formSlots.values()], t, side: activeSide }
  }
  // Right-clicking friendly GROND with Battle Trolls selected hitches them to GROND's iron tow chains!
  if (v && v.k === 29 && isOwned(v, activeSide) && group.some(u => u.k === 26)) {
    const trolls = group.filter(u => u.k === 26 && isOwned(u, activeSide))
    attachTrollsToGrond(trolls, v)
    mode = ''
    return
  }
  group.forEach((u, i) => {
    u.boardTarget = null; u.siegeBoardTarget = null
    if (u.k === 26) { if (u.grondId) detachTrollFromGrond(u); u.grondApproachId = null }
    if (u.k === 45) { u.dockedWallId = null; u.dockAngle = null; u.siegeTargetWallId = null; u.siegeTargetSpot = null; u.siegePhase = null; u.bridgeSlammed = false }
    // If troop is on a wall and ordered to a street/ground destination (or ground melee foe), walk cleanly down the nearest interior stone stairs!
    if (u.mountedWallId && !(v && isHostile(u, v) && (RANGED_TYPES.has(u.k) || (v.mountedWallId && v.wallRing === u.wallRing)))) {
      const destPt = (v && isHostile(u, v)) ? null : (formSlots?.get(u) || terrainOrder(u, p, i, group.length))
      startWallDescent(u, destPt, (v && isHostile(u, v)) ? v : null)
      return
    }
    if (u.mountTarget) u.mountTarget = null
    if (isEngineer(u)) {
      if (v && isOwned(v, activeSide) && (v.build || v.transform)) { assignBuild(u, v, false); return }
      if (u.k === 22 && v && v.k === 9 && isOwned(v, 'mordor') && !v.transform) {
        const nextK = nextBargeTarget()
        if (nextK && startTransform(v, nextK, u)) return
      }
      clearWork(u)
    }
    u.target = isEngineer(u) ? (v && (v.k === 8 || isOwned(v, activeSide)) && v !== u ? v : null) : (isHostile(u, v) ? v : null)
    if (isEngineer(u) && u.target && !D[u.target.k][3] && isOwned(u.target, activeSide) && typeof workPoint === 'function') {
      u._repairPt = { id: u.target.id, pt: workPoint(u.target, u) }
    }
    u.goal = u.target || u.mountedWallId ? null : (formSlots?.get(u) || terrainOrder(u, p, i, group.length))
  })
  if (group.length) {
    if (v && isOwned(v, activeSide) && !D[v.k][3] && !v.build && group.some(isEngineer) && (v.h < maxHp(v) || !!v.fireBurn)) {
      const nm = v.k === 1 && v.archSlotId ? 'Level ' + (v.archLvl || 2) + ' Archway Gate' : D[v.k][0]
      say((activeSide === 'gondor' ? 'Mason' : 'Pioneer') + 's heading to ' + (v.fireBurn ? 'put out fire & repair ' : 'repair ') + nm + '!')
    }
    mark = { ...p, t }
    if (typeof SFX !== 'undefined') {
      const hostile = group.some(u => u.target && isHostile(u, u.target))
      SFX.ui(hostile ? 'attack' : 'order', { side: activeSide })
      const lead = group.find(u => u.k === 26 || u.k === 41 || u.k === 39 || isHero(u)) || group[0]
      if (lead && SFX.voice) SFX.voice(lead, hostile ? 'charge' : 'order', group.length)
    }
  }
  mode = ''
}

field.oncontextmenu = e => e.preventDefault()
function boxedUnits(a, b) {
  return units.filter(u => {
    if (!isOwned(u, activeSide) || !D[u.k][3]) return false
    const dw = unitDrawW(u), da = unitDrawArt(u)
    const h = dw * (da?.height || 1) / (da?.width || 1)
    const centreY = u.y + (isFlying(u) ? -72 : terrainOffset(u) - .2 * h)
    return (u.x - a.x) * (u.x - b.x) <= 0 && Math.min(centreY, u.y) <= Math.max(a.y, b.y) && Math.max(centreY, u.y) >= Math.min(a.y, b.y)
  })
}
const activePointers = new Map()
let pinch = null, suppressTap = false, longPressTimer = null, longPressVis = null
let boxMode = false, orderMode = false, lastPointerType = 'mouse', prevMode = ''

function drawLongPressRing() {
  if (!longPressVis) return
  const elapsed = performance.now() - longPressVis.startAt
  if (elapsed < 90) return
  const f = clamp((elapsed - 90) / (longPressVis.dur - 90), 0, 1)
  const rect = field.getBoundingClientRect()
  const x = longPressVis.clientX - rect.left, y = longPressVis.clientY - rect.top
  const col = activeSide === 'mordor' ? '#ff9452' : '#7ae8ff'
  c.save()
  c.resetTransform()
  const d = field.width / (W || 1)
  c.scale(d, d)
  c.globalAlpha = 0.88
  c.lineWidth = 4
  c.strokeStyle = 'rgba(0,0,0,0.45)'
  c.beginPath(); c.arc(x, y, 26, 0, Math.PI * 2); c.stroke()
  c.strokeStyle = col
  c.beginPath(); c.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke()
  c.restore()
}

function cursor() { field.style.cursor = drag?.moved && !drag.box ? 'grabbing' : drag?.box || boxMode || mode || orderMode || keys.ShiftLeft || keys.ShiftRight ? 'crosshair' : 'grab' }
function syncCancelUI() {
  const active = !!(mode || boxMode || orderMode)
  document.body.classList.toggle('mode-active', active)
  const cancelBtn = $('cancelMode')
  if (cancelBtn) {
    cancelBtn.hidden = !active
    if (active) {
      cancelBtn.textContent = '✕ Cancel ' + (boxMode ? 'Box' : orderMode ? 'Order' : mode === 'strafe' ? 'Strike' : mode === 'barge' ? 'Barge' : mode === 'power' ? 'Power' : mode === 'mumakCharge' ? 'Charge' : mode === 'rally' ? 'Spawn' : mode === 'go' ? 'Order' : 'Build')
    }
  }
}
function syncModeState() {
  if (typeof board !== 'undefined' && board?.open && orderMode) setOrderMode(false)
  if (mode !== prevMode) {
    if (mode) {
      if (orderMode) setOrderMode(false)
      if (lastPointerType === 'touch' || isCompactScreen()) { mouse = { x: cam.x, y: cam.y }; rawMouse = { x: cam.x, y: cam.y } }
    }
    prevMode = mode
  }
  syncCancelUI()
}
function setBox(active) {
  boxMode = !!active
  if ($('boxSelect')) $('boxSelect').setAttribute('aria-pressed', String(boxMode))
  if (boxMode) { setOrderMode(false); mode = '' }
  cursor(); syncCancelUI()
}
function setOrderMode(active) {
  orderMode = !!active
  if ($('orderMode')) $('orderMode').setAttribute('aria-pressed', String(orderMode))
  if (orderMode) { setBox(false); mode = '' }
  cursor(); syncCancelUI()
}
function clearLongPress() {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
  longPressVis = null
}
function cancelAllModes() {
  mode = ''; setBox(false); setOrderMode(false); cancelDrag(); hud()
}
$('boxSelect').onclick = () => { mode = ''; setBox(!boxMode); hud() }
if ($('orderMode')) $('orderMode').onclick = () => { setOrderMode(!orderMode); hud() }
if ($('cancelMode')) $('cancelMode').onclick = cancelAllModes
if ($('mapToggle')) {
  $('mapToggle').onclick = () => {
    const hidden = document.body.classList.toggle('mobile-map-hidden')
    $('mapToggle').setAttribute('aria-pressed', String(!hidden))
  }
}
function toggleAsidePanel() {
  const col = document.body.classList.toggle('aside-collapsed')
  if ($('objToggle')) {
    $('objToggle').setAttribute('aria-expanded', String(!col))
    $('objToggle').textContent = col ? '▸' : '▾'
  }
  if (typeof positionEventBanner === 'function') positionEventBanner()
}
if ($('objToggle')) {
  $('objToggle').onclick = e => { e.stopPropagation(); toggleAsidePanel() }
}
if ($('asideHead')) {
  $('asideHead').onclick = () => { if (isCompactScreen()) toggleAsidePanel() }
}
function cancelDrag() { clearLongPress(); drag = null; cursor() }

field.onpointerdown = e => {
  lastPointerType = e.pointerType || 'mouse'
  tracking = null
  if (drag && e.pointerType === 'mouse') return
  e.preventDefault(); tour = null
  activePointers.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, type: lastPointerType, button: e.button })
  try { field.setPointerCapture(e.pointerId) } catch (_) {}
  if (activePointers.size >= 2) {
    clearLongPress(); cancelDrag(); suppressTap = true
    const [p1, p2] = [...activePointers.values()]
    pinch = { dist: Math.hypot(p2.x - p1.x, p2.y - p1.y), midX: (p1.x + p2.x) / 2, midY: (p1.y + p2.y) / 2 }
    return
  }
  if (drag) return
  rawMouse = rawWorld(e); mouse = world(e)
  drag = { ...rawMouse, id: e.pointerId, button: e.button, type: lastPointerType, box: e.button === 0 && (boxMode || e.shiftKey), startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, threshold: e.pointerType === 'touch' ? 9 : 5, moved: false }
  if (e.pointerType === 'touch' && !drag.box && !mode && !paused) {
    longPressVis = { clientX: e.clientX, clientY: e.clientY, startAt: performance.now(), dur: 380 }
    const lpId = e.pointerId
    longPressTimer = setTimeout(() => {
      longPressTimer = null; longPressVis = null
      if (activePointers.size !== 1 || !drag || drag.id !== lpId || drag.moved || paused) return
      suppressTap = true
      const rPt = rawWorld({ clientX: drag.lastX, clientY: drag.lastY })
      const pt = typeof pickCityPoint === 'function' ? pickCityPoint(rPt) : rPt; pt._raw = rPt
      const v = hit(pt)
      cancelDrag(); resetClickTrack()
      if (sel.some(u => isOwned(u, activeSide) && (D[u.k][3] || (isProducer(u) && !u.build)))) {
        order(pt, v)
      } else if (v) {
        sel = [v]
        selectPulse = { x: v.x, y: v.y, r: Math.max(36, D[v.k][1] * .7), t: performance.now(), side: activeSide }
        if (typeof SFX !== 'undefined') {
          SFX.ui('select', { side: activeSide })
          if (SFX.voice && isOwned(v, activeSide)) SFX.voice(v, 'select', 1)
        }
        hud()
      }
    }, 380)
  }
  cursor()
}
field.onpointermove = e => {
  if (e.pointerType) lastPointerType = e.pointerType
  const ap = activePointers.get(e.pointerId)
  if (ap) { ap.x = e.clientX; ap.y = e.clientY }
  if (pinch && activePointers.size >= 2) {
    const [p1, p2] = [...activePointers.values()]
    const d1 = Math.hypot(p2.x - p1.x, p2.y - p1.y)
    const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2
    cam.x -= (mx - pinch.midX) / s; cam.y -= (my - pinch.midY) / s; view()
    if (pinch.dist > 10 && d1 > 10) scale(d1 / pinch.dist, { clientX: mx, clientY: my })
    pinch = { dist: d1, midX: mx, midY: my }
    rawMouse = rawWorld({ clientX: mx, clientY: my }); mouse = world({ clientX: mx, clientY: my })
    return
  }
  if (!drag) { rawMouse = rawWorld(e); mouse = world(e); return }
  if (e.pointerId !== drag.id) return
  if (ap && Math.hypot(e.clientX - ap.startX, e.clientY - ap.startY) >= drag.threshold) clearLongPress()
  const dx = e.clientX - drag.lastX, dy = e.clientY - drag.lastY
  if (!drag.moved && Math.hypot(dx, dy) < drag.threshold) return
  clearLongPress()
  if (!drag.moved && drag.button === 0 && e.shiftKey) drag.box = true
  drag.moved = true; drag.lastX = e.clientX; drag.lastY = e.clientY
  if (!drag.box && drag.button !== 2) { cam.x -= dx / s; cam.y -= dy / s; view() }
  rawMouse = rawWorld(e); mouse = world(e); cursor()
}
function syncPinchAfterLift() {
  if (activePointers.size >= 2) {
    const [p1, p2] = [...activePointers.values()]
    pinch = { dist: Math.hypot(p2.x - p1.x, p2.y - p1.y), midX: (p1.x + p2.x) / 2, midY: (p1.y + p2.y) / 2 }
  } else {
    pinch = null
    if (activePointers.size === 0) { suppressTap = false; cursor() }
  }
}
field.onpointercancel = e => {
  clearLongPress(); activePointers.delete(e.pointerId)
  if (drag?.id === e.pointerId) cancelDrag()
  syncPinchAfterLift()
}
field.onlostpointercapture = e => {
  if (!activePointers.has(e.pointerId) && drag?.id !== e.pointerId) return
  clearLongPress(); activePointers.delete(e.pointerId)
  if (drag?.id === e.pointerId) cancelDrag()
  syncPinchAfterLift()
}

const DOUBLE_CLICK_MS = 420, DOUBLE_CLICK_PX = 30
function troopVicinity(k) { return D[k][1] >= 75 ? 860 : 660 }
function nearbyTroops(v) {
  if (!v || !isOwned(v, activeSide) || !D[v.k][3]) return v ? [v] : []
  const r = troopVicinity(v.k)
  return units.filter(u => u.h > 0 && u.k === v.k && isOwned(u, activeSide) && dist(u, v) <= r).sort((a, b) => (a === v ? -1 : b === v ? 1 : dist(a, v) - dist(b, v)))
}
function resetClickTrack() { lastClick = { time: 0, id: 0, k: -1, x: 0, y: 0, side: '' } }

field.onpointerup = e => {
  clearLongPress()
  if (pinch || suppressTap) {
    activePointers.delete(e.pointerId); cancelDrag(); syncPinchAfterLift(); return
  }
  if (drag?.id !== e.pointerId) {
    activePointers.delete(e.pointerId); syncPinchAfterLift(); return
  }
  field.onpointermove(e)
  activePointers.delete(e.pointerId)
  const a = drag, rPt = rawWorld(e), p = typeof pickCityPoint === 'function' ? pickCityPoint(rPt) : rPt; p._raw = rPt; cancelDrag()
  if (a.button === 1) return
  if (a.moved && a.box) {
    resetClickTrack(); sel = boxedUnits(a, rPt); mode = ''; setBox(false)
    if (sel.length && typeof SFX !== 'undefined') {
      SFX.ui('select_group', { side: activeSide })
      const lead = sel.find(u => u.k === 26 || isHero(u)) || sel[0]
      if (lead && SFX.voice) SFX.voice(lead, 'select', sel.length)
    }
    hud(); return
  }
  if (paused || a.moved && a.button !== 2) { resetClickTrack(); return }
  const v = hit(p)
  if (a.button === 2 || mode) { resetClickTrack(); return order(p, v) }
  const mobileSel = sel.some(u => isOwned(u, activeSide) && D[u.k][3])
  if (e.pointerType === 'touch' && orderMode && mobileSel) {
    resetClickTrack()
    return order(p, v)
  }
  if (e.pointerType === 'touch' && !orderMode && mobileSel) {
    const hostileTap = !!(v && sel.some(u => isOwned(u, activeSide) && isHostile(u, v)))
    const hasEng = sel.some(u => isEngineer(u) && isOwned(u, activeSide))
    const engTarget = !!(hasEng && v && (v.k === 8 || (isOwned(v, activeSide) && (v.build || v.transform || (!D[v.k][3] && (v.h < maxHp(v) || !!v.fireBurn)))) || (v.k === 9 && isOwned(v, 'mordor') && !v.transform && sel.some(u => u.k === 22))))
    const mumakBoard = !!(v && v.k === 28 && isOwned(v, 'mordor') && activeSide === 'mordor' && sel.some(u => typeof BOARDABLE_TYPES !== 'undefined' && BOARDABLE_TYPES.has(u.k)))
    if (hostileTap || engTarget || mumakBoard) {
      resetClickTrack()
      return order(p, v)
    }
  }
  const now = performance.now(), isTroop = !!(v && isOwned(v, activeSide) && D[v.k][3])
  const isDbl = isTroop && lastClick.side === activeSide && now - lastClick.time <= DOUBLE_CLICK_MS
    && (lastClick.id === v.id || (lastClick.k === v.k && Math.hypot(e.clientX - lastClick.x, e.clientY - lastClick.y) <= DOUBLE_CLICK_PX))
  if (isDbl) {
    resetClickTrack()
    const group = nearbyTroops(v)
    sel = e.shiftKey ? [...sel.filter(q => isOwned(q, activeSide) && D[q.k][3]), ...group.filter(u => !sel.includes(u))] : group
    selectPulse = { x: v.x, y: v.y, r: troopVicinity(v.k), t: now, side: activeSide }
    say(group.length > 1 ? group.length + ' ' + D[v.k][0] + 's selected nearby' : 'No other ' + D[v.k][0] + 's nearby')
    if (typeof SFX !== 'undefined') {
      SFX.ui('select_group', { side: activeSide })
      if (SFX.voice) SFX.voice(v, 'select', group.length)
    }
    hud(); return
  }
  if (isTroop) lastClick = { time: now, id: v.id, k: v.k, x: e.clientX, y: e.clientY, side: activeSide }
  else resetClickTrack()
  if (e.shiftKey && isTroop) sel = sel.includes(v) ? sel.filter(u => u !== v) : [...sel.filter(q => isOwned(q, activeSide) && D[q.k][3]), v]
  else sel = v ? [v] : []
  if (v && typeof SFX !== 'undefined') {
    SFX.ui('select', { side: activeSide })
    if (SFX.voice && isOwned(v, activeSide)) SFX.voice(v, 'select', sel.length)
  }
  hud()
}

function mapPan(e) { tracking = null; tour = null; const r = $('map').getBoundingClientRect(); cam = { x: (e.clientX - r.left) * MW / r.width, y: (e.clientY - r.top) * MH / r.height }; view() }
$('map').onpointerdown = e => { $('map').setPointerCapture(e.pointerId); mapPan(e) }
$('map').onpointermove = e => { if ($('map').hasPointerCapture(e.pointerId)) mapPan(e) }
function scale(f, e) { tour = null; const p = e && world(e); zoom = clamp(zoom * f, .05, 5); view(); if (p) { const q = world(e); cam.x += p.x - q.x; cam.y += p.y - q.y; view() } }
function home() {
  tracking = null; cancelDrag(); setBox(false); setOrderMode(false); tour = null; zoom = isCompactScreen() ? 0.65 : 1; mode = ''
  const hq = factionBase(activeSide)
  cam = hq ? { x: hq.x, y: hq.y + 40 } : activeSide === 'mordor' ? { x: 5150, y: 2380 } : { x: 2340, y: 1320 }
  sel = hq ? [hq] : []
  view()
}
$('home').onclick = home
$('in').onclick = () => scale(1.25); $('out').onclick = () => scale(.8)
field.onwheel = e => { e.preventDefault(); scale(e.deltaY < 0 ? 1.12 : 1 / 1.12, e) }

const CHEAT_CODES = ['sauron', 'smeagol', 'onering']
let cheatPrefix = ''

// ---- ONE RING CHEAT SCENARIO: MOVIE-SCALE BATTLE OF THE PELENNOR FIELDS! ----
// Fortifies ALL Minas Tirith walls, gates, watchtowers & trebuchets with dense rampart defenders,
// arrays Mordor's vast Pelennor host (Orc wings in front with a wide open central Great Gate corridor
// for Grond / assault columns, Siege Towers & Catapults mid-field, 6 Barbed-Tusk Mûmakil across the rear),
// and permanently disables the Balrog for the rest of this match.
function activateOneRingScenario() {
  balrogDisabled = true
  // When commanding Gondor in Middle of the Battle, heavily fortify Minas Tirith walls, gates & wall towers (3.5x HP)
  // and trim Mordor's Pelennor host slightly so defending feels intense but fair!
  const gondorMid = matchMode === 'gondor'
  gondorFortressBoost = gondorMid ? 3.5 : 1
  started = true
  wave = Math.max(wave, 1); next = t + 120
  tour = null; tracking = null; mode = ''
  if (typeof landings !== 'undefined') landings.length = 0

  // Remove any active or queued Balrog & Fiery Chasm so the Balrog cannot appear in this match
  for (const u of units) {
    if (u.k === 41 || u.k === 40) { u._boarded = true; u.h = 0 }
    if (u.queue?.length) u.queue = u.queue.filter(q => q.k !== 41)
  }
  units = units.filter(u => u.h > 0 || u.k === 8)
  _unitMap.clear()
  for (const u of units) _unitMap.set(u.id, u)

  // Upgrade both HQs to Tier 4 & fund epic war chests
  eco.gondor.baseLevel = Math.max(eco.gondor.baseLevel || 1, 4)
  eco.gondor.upgrade = null
  eco.gondor.cash = Math.max(eco.gondor.cash, 10000)
  eco.gondor.metal = Math.max(eco.gondor.metal, 7500)
  eco.mordor.baseLevel = Math.max(eco.mordor.baseLevel || 1, 4)
  eco.mordor.upgrade = null
  eco.mordor.cash = Math.max(eco.mordor.cash, 8000)
  eco.mordor.metal = Math.max(eco.mordor.metal, 5500)

  if (base && base.h > 0) base.h = maxHp(base)

  // 1. Complete ALL Minas Tirith walls, Great Gate, Archway Gates, Wall Watchtowers, Trebuchets & City Buildings!
  const gateP = mtPt(746, 0.56)
  let mainGate = units.find(u => u.k === 1 && !u.archSlotId && u.h > 0 && Math.hypot(u.x - gateP.x, u.y - gateP.y) < 95)
  if (!mainGate) mainGate = add(1, gateP.x, gateP.y)
  mainGate.build = 0; mainGate.h = maxHp(mainGate)

  for (const sl of MT_WALL_SLOTS) {
    const existing = wallUnitOnSlot(sl.id)
    if (existing) { existing.build = 0; existing.h = maxHp(existing) }
    else placeWallOnSlot(sl, false)
  }
  if (typeof MT_ARCH_SLOTS !== 'undefined') {
    for (const sl of MT_ARCH_SLOTS) {
      const existing = archGateUnitOnSlot(sl.id)
      if (existing) { existing.build = 0; existing.h = maxHp(existing) }
      else placeArchGateOnSlot(sl, false)
    }
  }
  if (typeof MT_TOWER_SLOTS !== 'undefined') {
    for (const ts of MT_TOWER_SLOTS) {
      const existing = towerUnitOnSlot(ts.id)
      if (existing) { existing.build = 0; existing.h = maxHp(existing) }
      else placeWallTowerOnSlot(ts, false)
    }
  }
  if (typeof MT_TREB_SLOTS !== 'undefined') {
    for (const ts of MT_TREB_SLOTS) {
      const existing = trebUnitOnSlot(ts.id)
      if (existing) { existing.build = 0; existing.h = maxHp(existing) }
      else placeTrebuchetOnSlot(ts, false)
    }
  }
  const cityNeeds = [3, 4, 5, 6, 7].filter(bk => !hasGoodBuilding(bk))
  if (cityNeeds.length && typeof MT_CITY_SLOTS !== 'undefined') {
    for (const bk of cityNeeds) {
      const slot = MT_CITY_SLOTS.find(sl => !units.some(v => v.h > 0 && !D[v.k][3] && v.k !== 37 && v.k !== 38 && !v.wallTowerSlotId && !v.archSlotId && dist(v, sl) < 110))
      if (slot) { const b = add(bk, slot.x, slot.y); b.build = 0; b.h = maxHp(b) }
    }
  }
  if (typeof rebuildNavGrid === 'function') rebuildNavGrid()

  // 2. Pack ALL 3 tiers of Minas Tirith ramparts with Gondor Archers, Soldiers, Pikemen & Legolas!
  let legolasMounted = units.some(u => u.k === 32 && u.h > 0)
  for (const sl of MT_WALL_SLOTS) {
    const wu = wallUnitOnSlot(sl.id)
    if (!wu || wu.h <= 0) continue
    const curMounted = wallArchersOn(wu).length
    const targetN = sl.lvl === 1 ? 9 : sl.lvl === 2 ? 4 : 3
    const toAdd = Math.max(0, Math.min(sl.maxArchers - curMounted, targetN - curMounted))
    for (let i = 0; i < toAdd; i++) {
      const idx = (curMounted + i) % sl.archerSlots.length
      let uk = 19 // Gondor Archer
      if (sl.id === 'w1_e' && !legolasMounted && i === 1) { uk = 32; legolasMounted = true }
      else if (sl.lvl === 1 && (i === 2 || i === 6)) uk = 17 // Gondor Soldiers manning the outer battlements
      else if (sl.lvl === 1 && i === 4) uk = 18 // Gondor Pikeman
      const u = add(uk, sl.x, sl.y)
      const lane = sl.lvl === 1 ? (((i % 3) - 1) * 9) : 0
      mountArcherImmediate(u, wu, idx, sl.archerSlots[idx].a, lane)
    }
  }

  // Gondor Heroes (Gandalf, Gimli) & Lower Ward inner shield-wall reserve behind the Great Gate
  const spawnGondorAt = (k, r, a) => {
    const p = accessible(mtPt(r, a))
    const u = add(k, p.x, p.y)
    u.facing = a
    return u
  }
  if (!units.some(u => u.k === 36 && u.h > 0)) spawnGondorAt(36, 622, 0.56) // Gandalf the White at the Great Gate!
  if (!units.some(u => u.k === 31 && u.h > 0)) spawnGondorAt(31, 646, 0.48) // Gimli beside the gatehouse!
  if (!units.some(u => u.k === 32 && u.h > 0)) spawnGondorAt(32, 646, 0.64)
  for (let i = 0; i < 8; i++) spawnGondorAt(17, 636, 0.24 + i * 0.095)
  for (let i = 0; i < 6; i++) spawnGondorAt(18, 660, 0.30 + i * 0.105)
  for (let i = 0; i < 4; i++) spawnGondorAt(20, 626, 0.94 + i * 0.13)

  // 3. Complete Mordor War Camp base near Osgiliath West Bank (NO Fiery Chasm!)
  const mordorBasePlan = [
    [10, 4900, 2400], // Mordor War Camp HQ
    [12, 4740, 2220], // Orc War Pits 1
    [12, 4760, 2660], // Orc War Pits 2
    [12, 4560, 2120], // Orc War Pits 3
    [13, 4560, 2440], // Siege & Harad Foundry 1
    [13, 4560, 2820], // Siege & Harad Foundry 2
    [11, 5020, 2060], // Nazgûl Aerie
    [15, 4960, 2660], // Dark Forge 1 (+32 cap)
    [15, 4720, 2940], // Dark Forge 2 (+32 cap)
    [15, 4920, 2940], // Dark Forge 3 (+32 cap)
    [15, 4880, 2120]  // Dark Forge 4 (+32 cap)
  ]
  for (const [bk, bx, by] of mordorBasePlan) {
    const targetCount = bk === 15 ? 4 : bk === 12 ? 3 : bk === 13 ? 2 : 1
    if (units.filter(u => u.k === bk && u.h > 0 && !u.build).length >= targetCount) continue
    const pt = accessibleWestBank({ x: bx, y: by })
    const b = add(bk, pt.x, pt.y)
    b.build = 0; b.h = maxHp(b)
  }
  // Remove unfortified empty barges so Osgiliath quay looks clean
  for (const u of units) if (u.k === 9) { u._boarded = true; u.h = 0 }
  while (units.filter(u => u.k === 22 && u.h > 0).length < 4) {
    const p = accessibleWestBank({ x: 4720 + Math.random() * 140, y: 2220 + Math.random() * 140 })
    add(22, p.x, p.y)
  }

  // 4. Vast Movie-Scale Mordor Host on Pelennor Fields!
  const pelennorHost = []
  const spawnPelennor = (k, r, a, jx = 0, jy = 0) => {
    const raw = mtPt(r, a)
    const pt = accessibleWestBank({ x: clamp(raw.x + jx, 120, MW - 120), y: clamp(raw.y + jy, 120, MH - 120) })
    const u = add(k, pt.x, pt.y)
    u.facing = Math.atan2(gateP.y - u.y, gateP.x - u.x)
    u.aiOrder = 'assault'
    pelennorHost.push(u)
    return u
  }

  // FRONTLINE & DEEP RESERVE ORC HORDE (~208 Orcs, or ~168 when defending as Gondor & Rohan!) — Split into dense Northern & Southern Wings leaving a
  // WIDE CLEAR CENTRAL CAUSEWAY (a in [0.40..0.72]) straight to the Great Gate so GROND reaches the gates unimpeded!
  const northAngles = gondorMid
    ? [-0.18, -0.13, -0.08, -0.03, 0.02, 0.07, 0.12, 0.17, 0.22, 0.27, 0.32, 0.36]
    : [-0.20, -0.15, -0.10, -0.05, 0.00, 0.05, 0.10, 0.14, 0.19, 0.24, 0.28, 0.33, 0.37]
  const southAngles = gondorMid
    ? [0.76, 0.81, 0.86, 0.91, 0.96, 1.01, 1.06, 1.11, 1.16, 1.22, 1.28, 1.34]
    : [0.75, 0.79, 0.84, 0.88, 0.93, 0.98, 1.03, 1.08, 1.13, 1.18, 1.23, 1.29, 1.35]
  for (const wing of [northAngles, southAngles]) {
    for (let i = 0; i < wing.length; i++) {
      const a = wing[i]
      spawnPelennor(23, 1055 + (i % 2) * 26, a)
      spawnPelennor(23, 1135 + ((i + 1) % 2) * 26, a + 0.011)
      spawnPelennor(23, 1215 + (i % 2) * 26, a - 0.010)
      spawnPelennor(23, 1295 + ((i + 1) % 2) * 24, a + 0.008)
      spawnPelennor(24, 1375 + (i % 2) * 24, a - 0.008)
      spawnPelennor(25, 1465 + ((i + 1) % 2) * 24, a + 0.009)
      spawnPelennor(25, 1555 + (i % 2) * 24, a - 0.007)
      if (!gondorMid) spawnPelennor(i % 2 === 0 ? 23 : 24, 1650 + ((i + 1) % 2) * 26, a + 0.006)
    }
  }
  // Battle Trolls bolstering both Orc wings & flanking the siege advance (14 total, or 10 when defending as Gondor!)
  const trollSpecs = gondorMid
    ? [
      [1165, -0.10], [1190, 0.06], [1220, 0.22], [1275, 0.35], [1420, 0.16],
      [1275, 0.77], [1220, 0.91], [1190, 1.07], [1165, 1.24], [1420, 0.98]
    ]
    : [
      [1160, -0.12], [1180, 0.02], [1200, 0.15], [1230, 0.27], [1280, 0.36], [1410, 0.08], [1430, 0.28],
      [1280, 0.76], [1230, 0.86], [1200, 0.98], [1180, 1.12], [1160, 1.26], [1430, 0.88], [1410, 1.08]
    ]
  for (const [r, a] of trollSpecs) {
    spawnPelennor(26, r, a)
  }

  // Troll-Pushed Mordor Siege Towers (12 = 6+6, or 9 = 5+4 when defending as Gondor!)
  // targeting ALL outer white walls (north, east & south of the Great Gate)!
  const siegeTowerSpecs = gondorMid
    ? [
      [1355, -0.14], [1370, 0.06], [1380, 0.26], [1385, 0.82], [1370, 1.08],
      [1645, -0.04], [1660, 0.18], [1660, 0.92], [1645, 1.18]
    ]
    : [
      // Front assault wave (6 Siege Towers)
      [1355, -0.16], [1365, 0.01], [1375, 0.18], [1385, 0.33], [1385, 0.81], [1370, 1.06],
      // Follow-up second wave (6 Siege Towers right behind to overwhelm the ramparts!)
      [1640, -0.08], [1655, 0.10], [1665, 0.26], [1665, 0.89], [1655, 1.11], [1640, 1.28]
    ]
  for (const [r, a] of siegeTowerSpecs) {
    const st = spawnPelennor(45, r, a)
    if (typeof orderSiegeTowerNearestWall === 'function') orderSiegeTowerNearestWall(st, true)
  }

  // WIDE OPEN CENTRAL CAUSEWAY CORRIDOR (a = 0.56): GROND + Gothmog with clear highway straight to the Great Gate!
  if (!units.some(u => u.k === 29 && u.h > 0)) {
    const grond = spawnPelennor(29, 1465, 0.56)
    grond.facing = Math.atan2(gateP.y - grond.y, gateP.x - grond.x)
    grond.target = mainGate
  }
  if (!units.some(u => u.k === 34 && u.h > 0)) spawnPelennor(34, 1595, 0.50)

  // MID-REAR SIEGE ARTILLERY BATTERY: 10 Catapults + 8 Ballistas (7 + 6 when defending as Gondor!)
  const catAngles = gondorMid ? [-0.08, 0.09, 0.26, 0.39, 0.76, 0.96, 1.17] : [-0.10, 0.03, 0.16, 0.28, 0.39, 0.73, 0.85, 0.98, 1.11, 1.24]
  const balAngles = gondorMid ? [0.00, 0.17, 0.34, 0.79, 0.97, 1.15] : [-0.02, 0.11, 0.24, 0.36, 0.76, 0.90, 1.04, 1.18]
  for (const a of catAngles) spawnPelennor(46, 1785, a)
  for (const a of balAngles) spawnPelennor(27, 1925, a)

  // REAR HARADRIM OLIPHAUNT HOST: 16 Mûmakil (or 11 when defending as Gondor & Rohan!) in 2 sweeping ranks across the rear
  // of Pelennor Fields (each pre-loaded with 4 Orc Archers on its howdah — thundering in behind the frontline!)
  const mumakSpecs = gondorMid
    ? [
      // Forward rear rank (6 Mûmakil)
      [2265, 0.02], [2315, 0.22], [2360, 0.42], [2360, 0.66], [2315, 0.86], [2265, 1.06],
      // Deep rear rank (5 Mûmakil)
      [2480, 0.12], [2535, 0.33], [2575, 0.54], [2535, 0.78], [2480, 1.00]
    ]
    : [
      // Forward rear rank (8 Mûmakil)
      [2250, -0.02], [2290, 0.13], [2330, 0.28], [2360, 0.43], [2360, 0.62], [2330, 0.78], [2290, 0.94], [2250, 1.10],
      // Deep rear rank (8 Mûmakil)
      [2450, 0.05], [2500, 0.20], [2545, 0.35], [2580, 0.50], [2580, 0.69], [2545, 0.85], [2500, 1.01], [2450, 1.17]
    ]
  for (const [r, a] of mumakSpecs) {
    const mm = spawnPelennor(28, r, a)
    mm.cargo = [
      { k: 25, h: D[25][2], id: ++uid, fireCd: Math.random() * .6 },
      { k: 25, h: D[25][2], id: ++uid, fireCd: Math.random() * .6 },
      { k: 25, h: D[25][2], id: ++uid, fireCd: Math.random() * .6 },
      { k: 25, h: D[25][2], id: ++uid, fireCd: Math.random() * .6 }
    ]
    mm.target = mainGate
    mm.goal = null
  }

  // Witch-king of Angmar (mounted on Crowned Fellbeast!) & Nazgûl Fellbeasts (4, or 3 when defending as Gondor!)
  if (!units.some(u => u.k === 35 && u.h > 0)) spawnPelennor(35, 1960, 0.56)
  const fbSpecs = gondorMid ? [[1740, 0.25], [1780, 0.56], [1740, 0.86]] : [[1730, 0.22], [1780, 0.44], [1780, 0.68], [1730, 0.90]]
  for (const [r, a] of fbSpecs) {
    const p = mtPt(r, a)
    const fb = add(30, p.x, p.y)
    fb.facing = Math.atan2(gateP.y - fb.y, gateP.x - fb.x)
    fb.aiOrder = 'assault'
    pelennorHost.push(fb)
  }

  // Commit the ENTIRE Pelennor host into Mordor's active assaulting wave immediately so the AI does NOT
  // pull Siege Towers, Catapults, or the 16 rear Mûmakil backwards to Osgiliath to re-gather!
  if (typeof aiState !== 'undefined' && aiState.mordor) {
    const mst = aiState.mordor
    mst.wavePhase = 'assaulting'
    mst.waveNum = Math.max(mst.waveNum || 0, 1)
    mst.assaultStart = t
    mst.waveTargetPt = { x: gateP.x, y: gateP.y }
    mst.waveUnits.clear()
    for (const u of pelennorHost) mst.waveUnits.add(u.id)
  }

  // Ride of the Rohirrim ALREADY thundering across the northern Pelennor (Éomer, Éowyn & 50 Riders of Rohan)!
  // All Gondor/Rohan heroes Lv 1–4 active (Gimli, Legolas, Gandalf, Éomer & Éowyn) — Lv 5 Aragorn/Dead Army excluded!
  if (typeof summonRohirrim === 'function' && !rohirrimAlive()) {
    summonRohirrim(true, { free: true })
  }

  // Dramatic wide-shot Pelennor Fields panorama showing Minas Tirith ramparts, Grond corridor & rear Mûmakil!
  cam = { x: MT.x + 920, y: MT.y + 440 }
  zoom = 0.58
  eco.mordor.cam = { ...cam }; eco.mordor.zoom = zoom
  eco.gondor.cam = { ...cam }; eco.gondor.zoom = zoom
  sel = []
  if (typeof heroFX !== 'undefined') {
    heroFX.push({ type: 'ring', x: gateP.x, y: gateP.y, r: 320, color: '#ffe082', start: t, dur: 1.5 })
    heroFX.push({ type: 'ring', x: MT.x + 1465 * Math.cos(0.56), y: MT.y + 1465 * Math.sin(0.56) * MT.ry, r: 300, color: '#ff6420', start: t, dur: 1.5 })
  }
  if (typeof SFX !== 'undefined') { SFX.mumakil('charge', cam.x, cam.y); SFX.ui('upgrade', { side: activeSide }) }
  if (typeof view === 'function' && W) view()
  cache = ''
  say('One Ring to Rule Them All! 200 Riders of Rohan & all Lv 1–4 Heroes ride · ' + (gondorFortressBoost > 1 ? 'Fortified White Walls · ' : '') + siegeTowerSpecs.length + ' Siege Towers · ' + mumakSpecs.length + ' Mûmakil · Balrog disabled!')
}
onkeydown = e => {
  if (_awaitingStartMenu) {
    if (e.code === 'Enter' && groundPrebakeDone && !e.repeat) {
      e.preventDefault()
      $('startBattleBtn')?.click()
    }
    return
  }
  if ($('panel').open || (typeof board !== 'undefined' && board.open)) return
  let suppressShortcut = false
  if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !end && !(typeof MP !== 'undefined' && MP.active) && !document.querySelector('dialog[open]') && !e.target?.closest?.('input, textarea, [contenteditable=true]')) {
    const key = e.key.toLowerCase()
    const nextPrefix = cheatPrefix + key
    cheatPrefix = CHEAT_CODES.some(code => code.startsWith(nextPrefix))
      ? nextPrefix
      : CHEAT_CODES.some(code => code.startsWith(key)) ? key : ''
    if (cheatPrefix.length >= 2 && ('smeagol'.startsWith(cheatPrefix) || 'onering'.startsWith(cheatPrefix))) suppressShortcut = true
    if (cheatPrefix === 'sauron') {
      cheatPrefix = ''
      const point = accessible(cam)
      const lord = add(39, point.x, point.y)
      if (activeSide === 'mordor') sel = [lord]
      tour = null
      const sy = point.y + terrainOffset(lord)
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'morgulVortex', x: point.x, y: sy, r: 150, ax: point.x, ay: sy - 60, color: '#ff5218', start: t, dur: 1.25 })
      }
      if (typeof spawnSmokePuff === 'function') {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * 6.283
          spawnSmokePuff(point.x + Math.cos(a) * 20, sy, Math.cos(a) * 32, Math.sin(a) * 16 - 24, 12, 34, 1.0, i % 2 ? 'warm' : 'dark', .68)
        }
      }
      if (typeof SFX !== 'undefined') SFX.ui('hero_spawn', { side: 'mordor' })
      say('Sauron has entered the battlefield!')
      return
    }
    if (cheatPrefix === 'smeagol') {
      cheatPrefix = ''
      const side = activeSide
      const st = eco[side]
      const maxLvl = typeof maxBaseLevel === 'function' ? maxBaseLevel(side) : (side === 'mordor' ? 4 : 3)
      const prevLvl = st.baseLevel
      st.baseLevel = maxLvl
      st.upgrade = null
      st.cash += 10000
      st.metal += 10000
      if (side === 'gondor' && prevLvl <= 3 && maxLvl >= 4 && typeof triggerDenethorSpireRun === 'function') {
        triggerDenethorSpireRun()
      }
      if (side === 'mordor' && maxLvl >= 5 && typeof rebuildOsgiliathBridge === 'function') {
        rebuildOsgiliathBridge(false)
      }
      const hq = factionBase(side)
      if (hq && (hq.k === 0 || hq.k === 10)) hq.h = maxHp(hq)
      const fxPt = hq || cam
      if (typeof heroFX !== 'undefined') {
        heroFX.push({ type: 'ring', x: fxPt.x, y: fxPt.y, r: 260, color: side === 'gondor' ? '#7ce8ff' : '#ff6828', start: t, dur: 1.4 })
      }
      if (typeof SFX !== 'undefined') { SFX.ui('upgrade', { side }); SFX.economy('gold') }
      cache = ''
      say('My Precious! ' + (side === 'mordor' ? 'Mordor' : 'Gondor') + ' upgraded to Level ' + maxLvl + ' · +10,000 Gold & Iron!')
      return
    }
    if (cheatPrefix === 'onering') {
      cheatPrefix = ''
      activateOneRingScenario()
      return
    }
  }
  keys[e.code] = true
  if (/^(Arrow|Key[WASD])/.test(e.code)) { tour = null; tracking = null }
  if (e.code === 'Tab' && matchMode === 'versus' && !(typeof MP !== 'undefined' && MP.active)) { e.preventDefault(); if (!e.repeat) switchCommander(activeSide === 'mordor' ? 'gondor' : 'mordor') }
  if (e.code === 'KeyQ' && !e.repeat && !paused) {
    const hero = sel.find(u => isHero(u) && isOwned(u, activeSide))
    if (hero) {
      if (mode === 'power') {
        const enemies = units.filter(v => isHostile(hero, v) && v.h > 0)
        const tgt = hero.target || nearest(hero, enemies, HERO_INFO[hero.k].range + 80) || hero
        if (castHeroPower(hero, tgt)) mode = ''
      } else triggerHeroPowerMode(hero)
    } else {
      const tw = sel.find(u => (u.k === 2 || u.k === 14) && isOwned(u, activeSide) && !u.build)
      const mm = sel.find(u => u.k === 28 && isOwned(u, activeSide) && u.h > 0)
      const trolls = sel.filter(u => u.k === 26 && isOwned(u, activeSide) && u.h > 0)
      const orcBase = sel.filter(u => ORC_FRENZY_TYPES.has(u.k) && isOwned(u, 'mordor') && activeSide === 'mordor' && u.h > 0)
      const gArchers = sel.filter(u => u.k === 19 && isOwned(u, 'gondor') && u.h > 0)
      if (tw) triggerTowerVolley(tw)
      else if (mm) {
        if (mode === 'mumakCharge') {
          const enemies = units.filter(v => isHostile(mm, v) && v.h > 0 && !isFlying(v) && !v.mountedWallId)
          const tgt = mm.target || nearest(mm, enemies, 380) || { x: mm.x + Math.cos(mm.facing || Math.PI) * 300, y: mm.y + Math.sin(mm.facing || Math.PI) * 300 }
          for (const m2 of sel.filter(u => u.k === 28 && isOwned(u, activeSide) && u.h > 0)) castMumakilCharge(m2, tgt)
          mode = ''
        } else triggerMumakilChargeMode(mm)
      } else if (trolls.length && typeof triggerTrollWideSwing === 'function') {
        triggerTrollWideSwing(trolls)
      } else if (orcBase.length && typeof triggerOrcFrenzy === 'function') {
        triggerOrcFrenzy(orcBase)
      } else if (gArchers.length && typeof shootMumakilDrummer === 'function') {
        shootMumakilDrummer(gArchers)
      }
    }
  }
  if (e.code === 'KeyE' && !e.repeat && !paused && !suppressShortcut) {
    for (const mm of sel.filter(u => u.k === 28 && isOwned(u, activeSide))) deployMumakilCargo(mm)
    for (const wl of sel.filter(u => u.k === 37 && isOwned(u, activeSide) && !u.build)) { dismountWallArchers(wl, 0); cache = '' }
    const leg = sel.filter(u => u.k === 32 && isOwned(u, 'gondor') && u.h > 0)
    if (leg.length && typeof shootMumakilDrummer === 'function') shootMumakilDrummer(leg)
    const wkSel = sel.find(u => u.k === 35 && isOwned(u, activeSide) && u.h > 0)
    if (wkSel && typeof callTheNine === 'function') callTheNine(wkSel)
    const eoSel = sel.find(u => u.k === 43 && isOwned(u, activeSide) && u.h > 0)
    if (eoSel && typeof triggerEowynDecapitate === 'function') triggerEowynDecapitate(eoSel)
  }
  if (e.code === 'KeyR' && !e.repeat && !paused) {
    const mm = sel.find(u => u.k === 28 && isOwned(u, activeSide))
    const wl = sel.find(u => u.k === 37 && isOwned(u, activeSide) && !u.build)
    if (mm) rallyNearbyIntoMumakil(mm)
    else if (wl) rallyArchersToWall(wl)
  }
  if (e.code === 'KeyG' && !e.repeat && !paused && !suppressShortcut) {
    if (sel.some(u => WALL_MOUNTABLE.has(u.k) && isOwned(u, 'gondor'))) mountNearestWall(sel)
  }
  if (e.code === 'KeyP' && !e.repeat && !paused && !suppressShortcut) {
    if (sel.some(u => isOwned(u, activeSide) && isProducer(u) && !u.build)) {
      mode = mode === 'rally' ? '' : 'rally'
      if (mode) say('Click or tap spawn / rally point for trained units')
      hud()
    }
  }
  if (e.code === 'KeyV' && !e.repeat && !paused && !suppressShortcut) {
    cycleSelectionFormation()
  }
  if (e.code === 'Home') home()
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { if (typeof MP !== 'undefined' && MP.isGuest()) MP.sendCommand({ type: 'pauseToggle' }); else { paused = !paused; if (typeof SFX !== 'undefined') SFX.ui('pause') } } }
  if (e.code === 'KeyM' && !e.repeat && !suppressShortcut && typeof SFX !== 'undefined') SFX.toggleMute()
  if (e.code === 'Escape') cancelAllModes()
  if (e.code === 'KeyF') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
}
onkeyup = e => keys[e.code] = false
onblur = () => { keys = {}; activePointers.clear(); pinch = null; suppressTap = false; cancelDrag() }
onresize = resize
window.addEventListener('orientationchange', () => setTimeout(resize, 80))
window.visualViewport?.addEventListener('resize', resize)

// Start in default mode: 1P Armies of Sauron (with Start Menu + Loading Screen!)
window.addEventListener('DOMContentLoaded', () => {
  setupBattlefield('mordor')
  resize()
  initStartMenu()
  let last = performance.now()
  function frame(now) {
    if (_worldLoading) {
      stepGroundPrebake(26)
      last = performance.now()
      if (!_worldLoading) draw(true)
      requestAnimationFrame(frame)
      return
    }
    if (_awaitingStartMenu) {
      last = now
      requestAnimationFrame(frame)
      return
    }
    const dt = Math.min(50, now - last); last = now
    const v = dt * .6 / s
    cam.x += v * ((keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0))
    cam.y += v * ((keys.KeyS || keys.ArrowDown || 0) - (keys.KeyW || keys.ArrowUp || 0))
    advance(dt, false)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})
function advance(ms, forceUI = true) {
  if (forceUI && _worldLoading) ensureGroundPrebakedSync()
  const maxStep = forceUI ? (1 / 30) : (1 / 20)
  while (ms > 0) { const dt = Math.min(maxStep, ms / 1000); tick(dt); ms -= dt * 1000 }
  draw(forceUI)
}
window.advanceTime = advance
window.render_game_to_text = () => JSON.stringify({
  coordinates: '7200x4000, upper left (0,0), Minas Tirith at (2000,1070)',
  matchMode, activeSide, aiDifficulty: typeof aiDifficulty !== 'undefined' ? aiDifficulty : 'normal', startMenuOpen: _awaitingStartMenu, t, wave, next, paused, end,
  greatGates: greatGates().length,
  wallsBuilt: units.filter(u => u.k === 37 && !u.build && u.h > 0).length,
  mountedArchers: units.filter(u => u.mountedWallId && u.h > 0).length,
  wallTrebuchets: units.filter(u => u.k === 38 && !u.build && u.h > 0).length,
  goodBuildings: { barracks: hasGoodBuilding(3), archery: hasGoodBuilding(4), stables: hasGoodBuilding(5), workshop: hasGoodBuilding(6), eyrie: hasGoodBuilding(7) },
  baseLevels: { mordor: eco.mordor.baseLevel, gondor: eco.gondor.baseLevel },
  eco: { mordor: { gold: Math.floor(eco.mordor.cash), iron: Math.floor(eco.mordor.metal) }, gondor: { gold: Math.floor(eco.gondor.cash), iron: Math.floor(eco.gondor.metal) } },
  landings: landings.map(L => ({ x: L.x, y: L.y, phase: landingPhase(L) })),
  air: typeof airState === 'function' ? airState() : null,
  cam, zoom, mode, selected: sel.map(u => u.id),
  units: units.map(u => ({ id: u.id, k: u.k, side: unitSide(u), type: D[u.k][0], x: Math.round(u.x), y: Math.round(u.y), h: Math.round(u.h), cargo: u.cargo?.length || 0, build: u.build || 0, transform: u.transform ? D[u.transform.targetK][0] : null }))
})
