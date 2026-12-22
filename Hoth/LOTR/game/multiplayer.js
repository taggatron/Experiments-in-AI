// Real-Time Online Multiplayer for Battle of Minas Tirith
// Architecture: Host-Authoritative Simulation + Command Stream + Delta-Compressed Snapshots
// Backend: Dedicated Firebase Realtime Database (minas-tirith-rts-mp, europe-west1) + Anonymous Auth
(function () {
  const MP_CONFIG_URL_PROD = 'https://battle-of-minas-tirith.vercel.app/api/mp-config'
  const FB_VER = '10.14.1'
  let resolvedConfig = null

  async function resolveFirebaseConfig() {
    if (resolvedConfig) return resolvedConfig
    if (window.FIREBASE_MP_CONFIG?.apiKey) {
      resolvedConfig = window.FIREBASE_MP_CONFIG
      return resolvedConfig
    }
    const isLocalHost = !/^https?:$/i.test(location.protocol) || location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    const candidates = isLocalHost
      ? [MP_CONFIG_URL_PROD]
      : ['/api/mp-config', MP_CONFIG_URL_PROD]
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' })
        if (!res.ok) continue
        const cfg = await res.json()
        if (cfg && cfg.apiKey && cfg.databaseURL) {
          resolvedConfig = cfg
          return resolvedConfig
        }
      } catch (_) {}
    }
    throw new Error('Could not load online multiplayer configuration.')
  }
  const ROOM_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

  let sdkPromise = null
  let fbApp = null, fbAuth = null, fbDb = null, myUid = ''
  let roomRef = null, listeners = [], connUnsub = null
  let snapTimer = 0, snapSeq = 0, lastSnapSent = 0, lastAppliedSeq = 0
  let lastUnitSig = new Map(), knownUnitIds = new Set(), forceFullNext = true
  let processedCmds = new Set()
  let fxSeq = 0, pendingFx = [], lastAppliedFxSeq = 0, lastFxFlush = 0
  let lastSnapRecvAt = 0, lastHostCmdAt = 0, guestNeedsResync = false
  let _inRemoteExec = false

  const MP = {
    active: false,
    role: null,       // 'host' | 'guest' | null
    mySide: null,     // 'mordor' | 'gondor' | null
    hostSide: 'mordor',
    guestSide: 'gondor',
    scenario: 'standard',
    roomCode: '',
    status: 'idle',   // 'idle'|'loading'|'creating'|'waiting'|'joining'|'ready'|'playing'|'ended'|'error'
    statusText: '',
    opponentOnline: false,
    connected: false,
    pingMs: 0,
    lastErr: '',
    isHost() { return MP.active && MP.role === 'host' && !_inRemoteExec },
    isGuest() { return MP.active && MP.role === 'guest' && !_inRemoteExec },
    isRemoteExec() { return _inRemoteExec }
  }
  window.MP = MP

  function genCode() {
    let s = ''
    for (let i = 0; i < 5; i++) s += ROOM_ALPHA[(Math.random() * ROOM_ALPHA.length) | 0]
    return s
  }
  function normCode(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 5)
  }
  function inviteUrl(code = MP.roomCode) {
    try {
      const u = new URL(location.href)
      u.searchParams.set('room', code)
      u.hash = ''
      return u.toString()
    } catch (_) {
      return location.origin + location.pathname + '?room=' + encodeURIComponent(code)
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`)
      if (existing && existing.dataset.loaded === '1') return resolve()
      const el = existing || document.createElement('script')
      el.src = src
      el.async = true
      el.onload = () => { el.dataset.loaded = '1'; resolve() }
      el.onerror = () => reject(new Error('Failed to load ' + src))
      if (!existing) document.head.appendChild(el)
    })
  }

  async function ensureFirebase() {
    if (fbDb && myUid) return fbDb
    if (!sdkPromise) {
      sdkPromise = (async () => {
        if (!window.firebase?.apps?.length) {
          await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-compat.js`)
          await Promise.all([
            loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth-compat.js`),
            loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database-compat.js`)
          ])
        }
        const cfg = await resolveFirebaseConfig()
        fbApp = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(cfg)
        fbAuth = window.firebase.auth()
        fbDb = window.firebase.database()
        if (!fbAuth.currentUser) {
          const cred = await fbAuth.signInAnonymously()
          myUid = cred.user.uid
        } else {
          myUid = fbAuth.currentUser.uid
        }
        return fbDb
      })().catch(err => { sdkPromise = null; throw err })
    }
    return sdkPromise
  }

  function clearListeners() {
    for (const [ref, ev, fn] of listeners) {
      try { ref.off(ev, fn) } catch (_) {}
    }
    listeners = []
    if (connUnsub) {
      try { fbDb?.ref('.info/connected').off('value', connUnsub) } catch (_) {}
      connUnsub = null
    }
  }
  function onRef(ref, ev, fn) {
    ref.on(ev, fn)
    listeners.push([ref, ev, fn])
  }

  function resetSyncState() {
    snapTimer = 0; snapSeq = 0; lastSnapSent = 0; lastAppliedSeq = 0
    lastUnitSig.clear(); knownUnitIds.clear(); forceFullNext = true
    processedCmds.clear()
    fxSeq = 0; pendingFx = []; lastAppliedFxSeq = 0; lastFxFlush = 0
    lastSnapRecvAt = 0; lastHostCmdAt = 0; guestNeedsResync = false
  }

  function setupPresence(role) {
    if (!roomRef || !fbDb) return
    const pRef = roomRef.child('presence/' + role)
    const sRef = roomRef.child('presence/' + role + 'Seen')
    const oppRef = roomRef.child('presence/' + (role === 'host' ? 'guest' : 'host'))
    const infoRef = fbDb.ref('.info/connected')
    if (connUnsub) infoRef.off('value', connUnsub)
    connUnsub = snap => {
      MP.connected = !!snap.val()
      if (snap.val()) {
        pRef.onDisconnect().set(false)
        pRef.set(true)
        sRef.set(window.firebase.database.ServerValue.TIMESTAMP)
      }
      renderBadge()
      renderLobbyUI()
    }
    infoRef.on('value', connUnsub)
    onRef(oppRef, 'value', snap => {
      const was = MP.opponentOnline
      MP.opponentOnline = !!snap.val()
      if (MP.status === 'playing' && was && !MP.opponentOnline) {
        say('Opponent disconnected — waiting for them to reconnect…')
      } else if (MP.status === 'playing' && !was && MP.opponentOnline) {
        say('Opponent reconnected!')
      }
      renderBadge()
      renderLobbyUI()
    })
  }

  // ---- UNIT SERIALIZATION (compact quantized tuple) ----
  function unitFlags(u) {
    let b = 0
    if (u.moving) b |= 1
    if (u.enemy) b |= 2
    if (u.mountedFellbeast) b |= 4
    if (u.mumakCharge) b |= 8
    if (u.fireBurn) b |= 16
    if ((u.stun || 0) > 0) b |= 32
    if ((u.frenzyUntil || 0) > t) b |= 64
    if ((u.rapidUntil || 0) > t) b |= 128
    if (u.repairing === 'douse') b |= 256
    if (u.repairing === 'repair') b |= 512
    if ((u.gateOpen || 0) > 0.25) b |= 1024
    if (u.bridgeSlammed) b |= 2048
    if ((u.flash || 0) > 0.4) b |= 4096
    if ((u.surge || 0) > 0) b |= 8192
    if (u.chargeReady) b |= 16384
    if (u.beamUntil && u.beamUntil > t) b |= 32768
    return b
  }

  function encodeUnit(u) {
    const rx = Math.round(u.x), ry = Math.round(u.y), rh = Math.round(u.h)
    const fac = Math.round((u.facing || 0) * 100)
    const b = unitFlags(u)
    const bld = u.build > 0 ? Math.round(u.build * 10) : 0
    const ext = {}
    if (u.wallSlotId) ext.ws = u.wallSlotId
    if (u.wallLvl) ext.wl = u.wallLvl
    if (u.elevation) ext.el = Math.round(u.elevation)
    if (u.trebSlotId) ext.ts = u.trebSlotId
    if (u.trebWallSlotId) ext.tws = u.trebWallSlotId
    if (u.trebLvl) ext.tl = u.trebLvl
    if (u.wallTowerSlotId) ext.tw = u.wallTowerSlotId
    if (u.wallTowerLvl) ext.twl = u.wallTowerLvl
    if (u.archSlotId) ext.as = u.archSlotId
    if (u.archLvl) ext.al = u.archLvl
    if (u.mountedWallId) {
      ext.mw = u.mountedWallId
      if (u.wallRing != null) ext.wr = u.wallRing
      if (u.wallAngle != null) ext.wa = Math.round(u.wallAngle * 1000)
      if (u.wallLane) ext.wn = Math.round(u.wallLane)
      if (u.mountedArchId) ext.ma = u.mountedArchId
    }
    if (u.transform) ext.tr = [u.transform.targetK, Math.round(u.transform.left * 10), Math.round(u.transform.total)]
    if (u.queue?.length) ext.q = [u.queue[0].k, Math.round(u.queue[0].left * 10), u.queue.length]
    if (u.cargo?.length) ext.cg = u.cargo.length
    if (u.siegeCrew?.length) ext.sc = u.siegeCrew.length
    if (u.dockedWallId) ext.dw = u.dockedWallId
    if (u.dockAngle != null) ext.da = Math.round(u.dockAngle * 100)
    if (u.bridgeOpen > 0.01) ext.bo = Math.round(u.bridgeOpen * 100)
    if (u.fireBurn) ext.fb = [Math.round((u.fireBurn.douse || 0) * 100), u.fireBurn.lethal ? 1 : 0]
    if (u.swingTime != null && t - u.swingTime >= 0 && t - u.swingTime < 0.65) ext.sw = Math.round((t - u.swingTime) * 100)
    if (u.gateOpen > 0.01) ext.go = Math.round(u.gateOpen * 100)
    if ((u.rapidCd || 0) > t) ext.rc = Math.ceil(u.rapidCd - t)
    if ((u.powerCd || 0) > t) ext.pc = Math.ceil(u.powerCd - t)
    if ((u.chargeCd || 0) > t) ext.cc = Math.ceil(u.chargeCd - t)
    if (u.emerge && u.emerge.prog < 1) ext.em = Math.round(u.emerge.prog * 100)
    if (u.rally) ext.rl = [u.rally.x, u.rally.y, u.rally.targetId || 0]
    if (u.moving && u.stride) ext.st = Math.round(u.stride)
    if (u.tuskSwingStart != null && t - u.tuskSwingStart >= 0 && t - u.tuskSwingStart < 0.8) ext.tk = Math.round((t - u.tuskSwingStart) * 100)
    const hasExt = Object.keys(ext).length > 0
    return hasExt ? [u.id, u.k, rx, ry, rh, fac, b, bld, ext] : [u.id, u.k, rx, ry, rh, fac, b, bld]
  }

  function encodeEco(side) {
    const st = eco[side]
    const up = st.upgrade ? [st.upgrade.target, Math.round(st.upgrade.left * 10), st.upgrade.total] : null
    const s = st.stats || {}
    return {
      c: Math.floor(st.cash),
      m: Math.floor(st.metal),
      bl: st.baseLevel || 1,
      up,
      air: Math.round((st.airAvailableAt || 0) * 10) / 10,
      bcd: Math.round((st.bargeCooldownAt || 0) * 10) / 10,
      fm: st.formation || 'line',
      rs: st.rohirrimSummoned ? 1 : 0,
      bs: st.blackShipsTriggered ? 1 : 0,
      dn: st.denethorTriggered ? 1 : 0,
      st: [s.kills || 0, s.troopsKilled || 0, s.beastsKilled || 0, s.siegeKilled || 0, s.structuresKilled || 0, s.heroesKilled || 0, s.losses || 0, s.trained || 0, s.built || 0, Math.round(s.goldEarned || 0), Math.round(s.ironEarned || 0), Math.round(s.killScore || 0)]
    }
  }

  function applyEco(side, d) {
    if (!d) return
    const st = eco[side]
    st.cash = d.c ?? st.cash
    st.metal = d.m ?? st.metal
    st.baseLevel = d.bl ?? st.baseLevel
    st.upgrade = d.up ? { target: d.up[0], left: d.up[1] / 10, total: d.up[2] } : null
    st.airAvailableAt = d.air ?? 0
    st.bargeCooldownAt = d.bcd ?? 0
    st.formation = d.fm || 'line'
    if (side === 'gondor') {
      st.rohirrimSummoned = !!d.rs
      st.blackShipsTriggered = !!d.bs
      st.denethorTriggered = !!d.dn
    }
    if (Array.isArray(d.st)) {
      const a = d.st
      st.stats = { kills: a[0], troopsKilled: a[1], beastsKilled: a[2], siegeKilled: a[3], structuresKilled: a[4], heroesKilled: a[5], losses: a[6], trained: a[7], built: a[8], goldEarned: a[9], ironEarned: a[10], killScore: a[11] }
    }
  }

  function emitFx(ev) {
    if (!MP.active || MP.role !== 'host' || !roomRef) return
    if (pendingFx.length > 28) pendingFx.shift()
    pendingFx.push({ s: ++fxSeq, ...ev })
  }
  MP.emitFx = emitFx

  function flushFx() {
    if (!pendingFx.length || !roomRef) return
    const now = performance.now()
    if (now - lastFxFlush < 90 && pendingFx.length < 16) return
    lastFxFlush = now
    const batch = pendingFx.splice(0)
    const cleanBatch = JSON.parse(JSON.stringify({ seq: fxSeq, items: batch }, (_, v) => (typeof v === 'number' && !Number.isFinite(v)) ? 0 : v))
    roomRef.child('fx').set(cleanBatch).catch(() => {})
  }

  function scanNewHeroFX() {
    if (typeof heroFX === 'undefined' || !heroFX.length) return
    for (let i = 0; i < heroFX.length; i++) {
      const fx = heroFX[i]
      if (fx._mpSent) continue
      fx._mpSent = true
      emitFx({
        k: 'hfx',
        p: {
          type: fx.type, x: Math.round(fx.x || 0), y: Math.round(fx.y || 0),
          ax: fx.ax != null ? Math.round(fx.ax) : undefined,
          ay: fx.ay != null ? Math.round(fx.ay) : undefined,
          bx: fx.bx != null ? Math.round(fx.bx) : undefined,
          by: fx.by != null ? Math.round(fx.by) : undefined,
          r: Math.round(fx.r || 0), color: fx.color, angle: fx.angle,
          dur: fx.dur, targetId: fx.targetId, swingDir: fx.swingDir
        }
      })
    }
  }

  function applyFxBatch(data) {
    if (!data || !Array.isArray(data.items)) return
    for (const ev of data.items) {
      if (!ev || ev.s <= lastAppliedFxSeq) continue
      lastAppliedFxSeq = ev.s
      try {
        if (ev.k === 'proj' && typeof projectiles !== 'undefined') {
          const p = ev.p
          projectiles.push({
            kind: p.kind, from: { x: p.fx, y: p.fy }, to: { x: p.tx, y: p.ty },
            color: p.col, flaming: !!p.fl, dur: p.dur || 0.35, start: t,
            boulderVariant: p.bv || 0, arc: p.arc
          })
        } else if (ev.k === 'exp' && typeof spawnExplosion === 'function') {
          spawnExplosion(ev.x, ev.y, ev.sz || 50, !!ev.fi)
        } else if (ev.k === 'hfx' && typeof heroFX !== 'undefined') {
          const p = ev.p
          heroFX.push({ ...p, start: t, _mpSent: true })
        } else if (ev.k === 'say' && ev.side === MP.mySide) {
          say(ev.msg)
        } else if (ev.k === 'sfx' && typeof SFX !== 'undefined') {
          if (ev.fn === 'ui' && (!ev.side || ev.side === MP.mySide)) SFX.ui(ev.arg, { side: MP.mySide })
          else if (ev.fn === 'air') SFX.airStrike(ev.arg, ev.x, ev.y)
          else if (ev.fn === 'horn') SFX.rohirrimHorn(ev.x, ev.y)
        }
      } catch (_) {}
    }
  }

  // ---- HOST TICK: PUBLISH COMPACT FULL OR DELTA SNAPSHOTS ----
  MP.tickHost = function (dt) {
    if (!MP.active || MP.role !== 'host' || !roomRef || MP.status !== 'playing') return
    scanNewHeroFX()
    flushFx()
    const now = performance.now()
    const interval = units.length > 240 ? 250 : units.length > 120 ? 175 : 115
    if (!forceFullNext && now - lastSnapSent < interval) return
    lastSnapSent = now
    snapSeq++
    const sendFull = forceFullNext || (snapSeq % 18 === 1)
    forceFullNext = false

    const changed = {}
    const curIds = new Set()
    for (let i = 0; i < units.length; i++) {
      const u = units[i]
      if (u.h <= 0 && u.k !== 8) continue
      curIds.add(u.id)
      const tup = encodeUnit(u)
      const sig = JSON.stringify(tup)
      if (sendFull || lastUnitSig.get(u.id) !== sig) {
        changed[u.id] = tup
        lastUnitSig.set(u.id, sig)
      }
    }
    const rm = []
    for (const id of knownUnitIds) {
      if (!curIds.has(id)) {
        rm.push(id)
        lastUnitSig.delete(id)
      }
    }
    knownUnitIds = curIds

    const trades = typeof activeRoutesAll === 'function'
      ? activeRoutesAll().map(r => [r.hired ? 1 : 0, Math.round((r.elapsed || 0) * 10), r.trips || 0])
      : []
    const lds = typeof landings !== 'undefined'
      ? landings.map(L => [
          Math.round(L.x || 0), Math.round(L.y || 0),
          Math.round((L.since || 0) * 10) / 10,
          Math.round(L.sx ?? L.x ?? 0), Math.round(L.sy ?? L.y ?? 0),
          Math.round((L.dirX ?? -1) * 1000) / 1000, Math.round((L.dirY ?? 0) * 1000) / 1000,
          Math.round((L.close || 5) * 10) / 10, Math.round((L.finish || 6) * 10) / 10,
          L.beached ? 1 : 0, L.bridgeSlammed ? 1 : 0
        ])
      : []
    const bs = (typeof blackShip !== 'undefined' && blackShip)
      ? [Math.round(blackShip.x || 0), Math.round(blackShip.y || 0), blackShip.revealed ? 1 : 0, blackShip.moored ? 1 : 0, blackShip.disembarked ? 1 : 0, Math.round((blackShip.since || blackShip.start || 0) * 10) / 10]
      : null
    const ars = typeof airRuns !== 'undefined'
      ? airRuns.map(r => [r.side === 'mordor' ? 1 : 0, Math.round(r.x || 0), Math.round(r.y || 0), Math.round((r.start || 0) * 10) / 10])
      : []

    const payload = {
      seq: snapSeq,
      full: sendFull ? 1 : 0,
      ts: now,
      t: Math.round((Number.isFinite(t) ? t : 0) * 100) / 100,
      st: [started ? 1 : 0, paused ? 1 : 0, wave | 0, Math.round(next || 0), balrogDisabled ? 1 : 0, gondorFortressBoost || 1],
      end: end || '',
      em: encodeEco('mordor'),
      eg: encodeEco('gondor'),
      tr: trades,
      ld: lds,
      bs,
      ar: ars,
      u: changed,
      rm
    }
    const cleanPayload = JSON.parse(JSON.stringify(payload, (_, v) => (typeof v === 'number' && !Number.isFinite(v)) ? 0 : v))
    roomRef.child('state').set(cleanPayload).catch(e => console.warn('MP state set failed:', e?.message))
    if (end && MP.status === 'playing') {
      MP.status = 'ended'
      roomRef.child('meta/status').set('ended').catch(() => {})
    }
  }

  // ---- GUEST TICK: APPLY SNAPSHOTS + SMOOTH 60FPS INTERPOLATION ----
  function applySnapshot(snap) {
    if (!snap || typeof snap.seq !== 'number') return
    if (snap.seq <= lastAppliedSeq && !snap.full) return
    const isGap = !snap.full && lastAppliedSeq > 0 && snap.seq > lastAppliedSeq + 1
    if (isGap && !guestNeedsResync) {
      guestNeedsResync = true
      sendCmd({ type: 'resync' })
      return
    }
    if (snap.full) guestNeedsResync = false
    lastAppliedSeq = snap.seq
    lastSnapRecvAt = performance.now()
    if (typeof snap.t === 'number') t = snap.t
    if (Array.isArray(snap.st)) {
      started = !!snap.st[0]
      paused = !!snap.st[1]
      wave = snap.st[2]
      next = snap.st[3]
      balrogDisabled = !!snap.st[4]
      gondorFortressBoost = snap.st[5] || 1
    }
    if (typeof snap.end === 'string' && snap.end && !end) {
      end = snap.end
      MP.status = 'ended'
      endScore = null
      panel()
    }
    applyEco('mordor', snap.em)
    applyEco('gondor', snap.eg)
    if (Array.isArray(snap.tr) && typeof activeRoutesAll === 'function') {
      const all = activeRoutesAll()
      for (let i = 0; i < Math.min(all.length, snap.tr.length); i++) {
        all[i].hired = !!snap.tr[i][0]
        all[i].elapsed = snap.tr[i][1] / 10
        all[i].trips = snap.tr[i][2]
      }
    }
    if (Array.isArray(snap.ld) && typeof landings !== 'undefined') {
      landings.length = 0
      for (const L of snap.ld) {
        landings.push({ x: L[0], y: L[1], since: L[2], sx: L[3], sy: L[4], dirX: L[5], dirY: L[6], close: L[7], finish: L[8], beached: !!L[9], bridgeSlammed: !!L[10], cargo: [], releasedUnits: [] })
      }
    }
    if (typeof blackShip !== 'undefined') {
      if (Array.isArray(snap.bs)) {
        blackShip = { x: snap.bs[0], y: snap.bs[1], beachX: snap.bs[0], beachY: snap.bs[1], revealed: !!snap.bs[2], moored: !!snap.bs[3], disembarked: !!snap.bs[4], start: snap.bs[5] }
      } else blackShip = null
    }
    if (Array.isArray(snap.ar) && typeof airRuns !== 'undefined') {
      airRuns.length = 0
      for (const a of snap.ar) {
        airRuns.push({ side: a[0] ? 'mordor' : 'gondor', x: a[1], y: a[2], start: a[3], count: 0, hit: new Set() })
      }
    }

    let navDirty = false
    const seenFull = snap.full ? new Set() : null
    const uMap = snap.u || {}
    for (const key in uMap) {
      const tup = uMap[key]
      if (!Array.isArray(tup)) continue
      const [id, k, rx, ry, rh, fac, b, bld, ext] = tup
      if (seenFull) seenFull.add(id)
      let u = _unitMap.get(id)
      const isNew = !u
      if (!u) {
        u = {
          id, k, x: rx, y: ry, h: rh, enemy: !!(b & 2),
          cd: 0, facing: fac / 100, stride: 0, flash: 0,
          _netX: rx, _netY: ry, _netFac: fac / 100
        }
        units.push(u)
        _unitMap.set(id, u)
        if (k === 37 || k === 1 || (k === 2 && ext?.tw)) navDirty = true
      } else {
        const jump = Math.hypot(rx - u.x, ry - u.y)
        if (jump > 260) { u.x = rx; u.y = ry }
        u._netX = rx; u._netY = ry
        u._netFac = fac / 100
      }
      if (u.k !== k) { u.k = k; navDirty = true }
      u.h = rh
      u.enemy = !!(b & 2)
      u.moving = !!(b & 1)
      u.mountedFellbeast = !!(b & 4)
      u.mumakCharge = (b & 8) ? { start: t, end: t + 1 } : null
      u.stun = (b & 32) ? 0.5 : 0
      u.frenzyUntil = (b & 64) ? t + 0.5 : 0
      u.rapidUntil = (b & 128) ? t + 0.5 : 0
      u.repairing = (b & 256) ? 'douse' : (b & 512) ? 'repair' : null
      u.bridgeSlammed = !!(b & 2048)
      if (b & 4096) u.flash = Math.max(u.flash || 0, 0.85)
      u.surge = (b & 8192) ? 1 : 0
      u.chargeReady = !!(b & 16384)
      u.beamUntil = (b & 32768) ? t + 0.3 : 0
      u.build = bld ? bld / 10 : 0
      if (k === 0) base = u
      if (ext) {
        if (ext.ws) u.wallSlotId = ext.ws
        if (ext.wl) u.wallLvl = ext.wl
        if (ext.el != null) u.elevation = ext.el
        if (ext.ts) u.trebSlotId = ext.ts
        if (ext.tws) u.trebWallSlotId = ext.tws
        if (ext.tl) u.trebLvl = ext.tl
        if (ext.tw) u.wallTowerSlotId = ext.tw
        if (ext.twl) u.wallTowerLvl = ext.twl
        if (ext.as) u.archSlotId = ext.as
        if (ext.al) u.archLvl = ext.al
        if (ext.mw) {
          u.mountedWallId = ext.mw
          u.wallRing = ext.wr ?? u.wallRing
          if (ext.wa != null) u.wallAngle = ext.wa / 1000
          u.wallLane = ext.wn || 0
          u.mountedArchId = ext.ma || null
        } else {
          u.mountedWallId = null
          u.mountedArchId = null
        }
        u.transform = ext.tr ? { targetK: ext.tr[0], left: ext.tr[1] / 10, total: ext.tr[2] } : null
        u.queue = ext.q ? Array.from({ length: ext.q[2] }, (_, idx) => ({ k: ext.q[0], left: idx === 0 ? ext.q[1] / 10 : 4 })) : (([0, 3, 4, 5, 6, 10, 11, 12, 13, 40].includes(k)) ? [] : undefined)
        u.cargo = ext.cg ? new Array(ext.cg).fill({ k: 25, h: 75 }) : (k === 28 ? [] : undefined)
        u.siegeCrew = ext.sc ? new Array(ext.sc).fill(23) : (k === 45 ? [] : undefined)
        u.dockedWallId = ext.dw || null
        u.dockAngle = ext.da != null ? ext.da / 100 : null
        u.bridgeOpen = ext.bo ? ext.bo / 100 : 0
        if (ext.fb) u.fireBurn = { douse: ext.fb[0] / 100, lethal: !!ext.fb[1], start: u.fireBurn?.start || t, extinguishAt: null, dps: 0 }
        else u.fireBurn = null
        if (ext.sw != null) u.swingTime = t - ext.sw / 100
        if (ext.tk != null) u.tuskSwingStart = t - ext.tk / 100
        u.gateOpen = ext.go ? ext.go / 100 : 0
        u.rapidCd = ext.rc ? t + ext.rc : 0
        u.powerCd = ext.pc ? t + ext.pc : 0
        u.chargeCd = ext.cc ? t + ext.cc : 0
        if (ext.em != null) u.emerge = { prog: ext.em / 100 }
        else if (u.emerge) u.emerge = null
        u.rally = Array.isArray(ext.rl) ? { x: ext.rl[0], y: ext.rl[1], rx: ext.rl[0], ry: ext.rl[1], targetId: ext.rl[2] || 0 } : null
        if (ext.st != null) u.stride = ext.st
      } else {
        u.transform = null
        u.fireBurn = null
        u.mountedWallId = null
        u.mountedArchId = null
        u.dockedWallId = null
        u.bridgeOpen = 0
        u.gateOpen = 0
        u.rally = null
        if ([0, 3, 4, 5, 6, 10, 11, 12, 13, 40].includes(k)) u.queue = []
        if (k === 28) u.cargo = []
        if (k === 45) u.siegeCrew = []
      }
      if (isNew && k === 37) navDirty = true
    }

    const removed = new Set(Array.isArray(snap.rm) ? snap.rm : [])
    if (seenFull) {
      for (const u of units) {
        if (!seenFull.has(u.id)) removed.add(u.id)
      }
    }
    if (removed.size) {
      units = units.filter(u => {
        if (removed.has(u.id)) {
          _unitMap.delete(u.id)
          if (u.k === 37 || u.k === 1 || u.wallTowerSlotId) navDirty = true
          return false
        }
        return true
      })
      sel = sel.filter(u => u && !removed.has(u.id) && _unitMap.has(u.id))
    }
    if (navDirty && typeof rebuildNavGrid === 'function') rebuildNavGrid()
  }

  MP.tickGuest = function (dt) {
    if (!paused) {
      t += dt * 0.85
    }
    const lerp = 1 - Math.exp(-dt * 12)
    for (let i = 0; i < units.length; i++) {
      const u = units[i]
      if (u._netX != null) {
        u.x += (u._netX - u.x) * lerp
        u.y += (u._netY - u.y) * lerp
      }
      if (u._netFac != null) {
        const df = Math.atan2(Math.sin(u._netFac - u.facing), Math.cos(u._netFac - u.facing))
        u.facing += df * lerp
      }
      if (u.moving) u.stride = (u.stride || 0) + (D[u.k][3] || 40) * dt
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3.5)
    }
    // Visual-only particle updates on Guest (projectiles, explosions, heroFX, smoke, sparks!)
    if (typeof tickHeroFX === 'function') tickHeroFX(dt)
    if (typeof tickProjectiles === 'function') tickProjectiles(dt)
    if (typeof tickExplosions === 'function') tickExplosions(dt)
    if (typeof tickRagdolls === 'function') tickRagdolls(dt)
  }

  // ---- GUEST -> HOST COMMAND SENDER ----
  function sendCmd(cmd) {
    if (!MP.active || MP.role !== 'guest' || !roomRef) return false
    const clean = { ...cmd, ts: Date.now() }
    roomRef.child('cmds').push(clean).catch(() => {})
    return true
  }
  MP.sendCommand = sendCmd

  MP.sendOrder = function (p, v, groupIds) {
    const ids = groupIds || sel.filter(u => isOwned(u, MP.mySide) && D[u.k][3]).map(u => u.id)
    if (!ids.length) return false
    sendCmd({
      type: 'order',
      ids,
      x: Math.round(p.x), y: Math.round(p.y),
      rx: Math.round((p._raw || p).x), ry: Math.round((p._raw || p).y),
      targetId: v?.id || 0
    })
    mark = { x: p.x, y: p.y, t }
    if (typeof SFX !== 'undefined') {
      const hostile = !!(v && isHostile(sel[0], v))
      SFX.ui(hostile ? 'attack' : 'order', { side: MP.mySide })
      if (SFX.voice && sel[0]) SFX.voice(sel[0], hostile ? 'charge' : 'order', sel.length)
    }
    return true
  }

  // ---- HOST EXECUTOR: SAFELY RUN GUEST COMMANDS AS guestSide ----
  function execGuestCommand(cmd) {
    if (!cmd || !cmd.type || !MP.active || MP.role !== 'host') return
    const gs = MP.guestSide
    const prevSide = activeSide, prevSel = sel, prevMode = mode, prevCam = { ...cam }, prevZoom = zoom
    const prevNoticeEl = $('notice')
    const prevNoticeTxt = prevNoticeEl?.textContent, prevNoticeHidden = prevNoticeEl?.hidden
    const guestMsgs = []
    const origSay = window.say
    _inRemoteExec = true
    activeSide = gs
    window.say = msg => { guestMsgs.push(String(msg || '')) }
    try {
      const resolveIds = arr => Array.isArray(arr) ? arr.map(id => _unitMap.get(id)).filter(u => u && u.h > 0 && isOwned(u, gs)) : []
      switch (cmd.type) {
        case 'resync':
          forceFullNext = true
          break
        case 'order': {
          sel = resolveIds(cmd.ids)
          if (!sel.length) break
          const rPt = { x: Number(cmd.rx ?? cmd.x) || 0, y: Number(cmd.ry ?? cmd.y) || 0 }
          const p = { x: Number(cmd.x) || 0, y: Number(cmd.y) || 0, _raw: rPt }
          const v = cmd.targetId ? (_unitMap.get(cmd.targetId) || null) : null
          mode = ''
          order(p, v)
          break
        }
        case 'stop': {
          const list = resolveIds(cmd.ids)
          for (const v of list) { v.goal = v.target = v.boardTarget = v.mountTarget = v.wallGoalAngle = null; clearWork(v) }
          break
        }
        case 'setRally': {
          const list = resolveIds(cmd.ids).filter(u => isProducer(u) && !u.build)
          if (!list.length) break
          const rPt = { x: Number(cmd.rx ?? cmd.x) || 0, y: Number(cmd.ry ?? cmd.y) || 0 }
          const p = { x: Number(cmd.x) || 0, y: Number(cmd.y) || 0, _raw: rPt }
          const v = cmd.targetId ? (_unitMap.get(cmd.targetId) || null) : null
          setBuildingRally(list, p, v)
          break
        }
        case 'clearRally': {
          const list = resolveIds(cmd.ids).filter(u => isProducer(u))
          if (list.length) clearBuildingRally(list)
          break
        }
        case 'train': {
          const src = cmd.srcId ? (_unitMap.get(cmd.srcId) || null) : null
          train(Number(cmd.k), src, gs, false)
          break
        }
        case 'build': {
          const k = Number(cmd.k)
          sel = resolveIds(cmd.workerIds)
          if (k === 37 && gs === 'gondor') {
            const sl = cmd.slotId ? wallSlotById(cmd.slotId) : nearestWallSlot({ x: cmd.x, y: cmd.y }, 190, true)
            if (sl && pay(37, 'gondor')) {
              const w = placeWallOnSlot(sl, true)
              for (const wr of sel.filter(isEngineer)) assignBuild(wr, w, true)
              guestMsgs.push('Constructing ' + sl.label + '!')
            }
          } else if (k === 38 && gs === 'gondor' && hasGoodBuilding(6)) {
            const ts = cmd.slotId ? trebSlotById(cmd.slotId) : nearestTrebSlot({ x: cmd.x, y: cmd.y }, 175)
            if (ts && isWallSlotBuilt(ts.wallSlotId) && !trebUnitOnSlot(ts.id) && pay(38, 'gondor')) {
              const tr = placeTrebuchetOnSlot(ts, true)
              const workers = sel.filter(isEngineer)
              if (workers.length) for (const wr of workers) assignBuild(wr, tr, true)
              else { const idle = units.find(wr => wr.k === 16 && wr.h > 0 && !wr.workSite && !wr.jobs?.length) || units.find(wr => wr.k === 16 && wr.h > 0); if (idle) assignBuild(idle, tr, false) }
              guestMsgs.push('Constructing Wall Trebuchet!')
            }
          } else if (k === 2 && gs === 'gondor' && cmd.slotId) {
            const wt = towerSlotById(cmd.slotId)
            if (wt && !towerUnitOnSlot(wt.id) && pay(2, 'gondor')) {
              const b = placeWallTowerOnSlot(wt, true)
              const workers = sel.filter(isEngineer)
              if (workers.length) for (const wr of workers) assignBuild(wr, b, true)
              else { const idle = units.find(wr => wr.k === 16 && wr.h > 0 && !wr.workSite && !wr.jobs?.length) || units.find(wr => wr.k === 16 && wr.h > 0); if (idle) assignBuild(idle, b, false) }
              guestMsgs.push('Building Watchtower into ' + wt.label + '!')
            }
          } else if (k === 1 && gs === 'gondor' && cmd.slotId) {
            const ag = archSlotById(cmd.slotId)
            if (ag && isArchActive(ag) && !archGateUnitOnSlot(ag.id) && pay(1, 'gondor')) {
              const g = placeArchGateOnSlot(ag, true)
              const workers = sel.filter(isEngineer)
              if (workers.length) for (const wr of workers) assignBuild(wr, g, true)
              else { const idle = units.find(wr => wr.k === 16 && wr.h > 0 && !wr.workSite && !wr.jobs?.length) || units.find(wr => wr.k === 16 && wr.h > 0); if (idle) assignBuild(idle, g, false) }
              guestMsgs.push('Building Gate inside ' + ag.label + '!')
            }
          } else if (sel.some(isEngineer) && [1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15, 40].includes(k)) {
            const p = { x: Number(cmd.x) || 0, y: Number(cmd.y) || 0 }
            mode = String(k)
            order(p, null)
          }
          break
        }
        case 'repairDouse': {
          const workers = resolveIds(cmd.ids)
          const site = cmd.siteId ? _unitMap.get(cmd.siteId) : null
          dispatchEngineersToRepair(workers, site)
          break
        }
        case 'heroPower': {
          const hero = _unitMap.get(cmd.heroId)
          if (hero && hero.h > 0 && isOwned(hero, gs) && isHero(hero)) {
            const tgt = cmd.targetId ? _unitMap.get(cmd.targetId) : { x: Number(cmd.x) || hero.x, y: Number(cmd.y) || hero.y }
            castHeroPower(hero, tgt || { x: cmd.x, y: cmd.y })
          }
          break
        }
        case 'callTheNine': {
          const wk = _unitMap.get(cmd.heroId)
          if (wk && wk.h > 0 && isOwned(wk, gs) && wk.k === 35 && typeof callTheNine === 'function') callTheNine(wk)
          break
        }
        case 'decapitate': {
          const eo = _unitMap.get(cmd.heroId)
          if (eo && eo.h > 0 && isOwned(eo, gs) && eo.k === 43 && typeof triggerEowynDecapitate === 'function') triggerEowynDecapitate(eo)
          break
        }
        case 'orcFrenzy': {
          if (gs === 'mordor' && typeof triggerOrcFrenzy === 'function') {
            triggerOrcFrenzy(resolveIds(cmd.ids).filter(u => isOwned(u, 'mordor')))
          }
          break
        }
        case 'towerVolley': {
          const tw = _unitMap.get(cmd.id)
          if (tw && tw.h > 0 && isOwned(tw, gs)) triggerTowerVolley(tw)
          break
        }
        case 'mumakCharge': {
          const mms = resolveIds(cmd.ids).filter(u => u.k === 28)
          for (const mm of mms) castMumakilCharge(mm, { x: cmd.x, y: cmd.y })
          break
        }
        case 'mumakRally': {
          const mm = _unitMap.get(cmd.id)
          if (mm && isOwned(mm, gs)) rallyNearbyIntoMumakil(mm)
          break
        }
        case 'mumakDeploy': {
          const mm = _unitMap.get(cmd.id)
          if (mm && isOwned(mm, gs)) deployMumakilCargo(mm)
          break
        }
        case 'siegeTowerNearest': {
          const st = _unitMap.get(cmd.id)
          if (st && isOwned(st, gs) && typeof orderSiegeTowerNearestWall === 'function') orderSiegeTowerNearestWall(st)
          break
        }
        case 'mountWall': {
          const list = resolveIds(cmd.ids)
          if (list.length) mountNearestWall(list)
          break
        }
        case 'rallyWall': {
          const w = _unitMap.get(cmd.wallId)
          if (w && w.k === 37 && isOwned(w, gs)) rallyArchersToWall(w)
          break
        }
        case 'dismountWall': {
          const w = _unitMap.get(cmd.wallId)
          if (w && w.k === 37 && isOwned(w, gs)) dismountWallArchers(w, 0)
          break
        }
        case 'upgradeBase':
          startBaseUpgrade(gs, false)
          break
        case 'summonRohirrim':
          if (gs === 'gondor') summonRohirrim(false)
          break
        case 'callBarge':
          if (gs === 'mordor') callBarge('mordor', { x: Number(cmd.x) || 0, y: Number(cmd.y) || 0 })
          break
        case 'transformBarge': {
          const b = _unitMap.get(cmd.bargeId)
          const wk = cmd.workerId ? _unitMap.get(cmd.workerId) : null
          if (b && b.k === 9 && isOwned(b, 'mordor')) startTransform(b, Number(cmd.targetK), wk, false)
          break
        }
        case 'hireRoute': {
          const r = typeof activeRoutesAll === 'function' ? activeRoutesAll().find(x => x.id === cmd.routeId && x.side === gs) : null
          if (r) hireRoute(r, false)
          break
        }
        case 'strafe':
          requestStrafe({ x: Number(cmd.x) || 0, y: Number(cmd.y) || 0 }, gs, false)
          break
        case 'formation': {
          sel = resolveIds(cmd.ids)
          if (sel.length && ['line', 'wedge', 'box', 'loose'].includes(cmd.formId)) applyFormationToSelection(cmd.formId)
          break
        }
        case 'pauseToggle':
          paused = !paused
          emitFx({ k: 'say', side: MP.guestSide, msg: paused ? 'Battle paused by opponent' : 'Battle resumed!' })
          break
      }
      if (guestMsgs.length) {
        emitFx({ k: 'say', side: gs, msg: guestMsgs[guestMsgs.length - 1] })
      }
      forceFullNext = false
    } catch (err) {
      console.warn('MP guest cmd error:', err)
    } finally {
      window.say = origSay
      activeSide = prevSide
      sel = prevSel
      mode = prevMode
      cam = prevCam
      zoom = prevZoom
      if (prevNoticeEl) { prevNoticeEl.textContent = prevNoticeTxt; prevNoticeEl.hidden = prevNoticeHidden }
      _inRemoteExec = false
      lastHostCmdAt = performance.now()
      // Push immediate confirmation snapshot so Guest sees gold deduction, queue, and order right away!
      if (performance.now() - lastSnapSent > 45) {
        lastSnapSent = 0
        MP.tickHost(0)
      }
    }
  }

  // ---- ROOM LIFECYCLE ----
  MP.createRoom = async function (hostSide = 'mordor', scenario = 'standard') {
    MP.lastErr = ''
    MP.status = 'loading'
    MP.statusText = 'Connecting to Firebase…'
    renderLobbyUI()
    try {
      await ensureFirebase()
      clearListeners()
      resetSyncState()
      let code = genCode()
      for (let i = 0; i < 6; i++) {
        const snap = await fbDb.ref('rooms/' + code + '/meta').get()
        if (!snap.exists()) break
        code = genCode()
      }
      const guestSide = hostSide === 'mordor' ? 'gondor' : 'mordor'
      MP.active = true
      MP.role = 'host'
      MP.roomCode = code
      MP.hostSide = hostSide
      MP.guestSide = guestSide
      MP.mySide = hostSide
      MP.scenario = scenario === 'midbattle' ? 'midbattle' : 'standard'
      MP.status = 'waiting'
      MP.opponentOnline = false
      MP.statusText = 'Share the room code or link with your opponent!'
      roomRef = fbDb.ref('rooms/' + code)
      await roomRef.child('meta').set({
        v: 1,
        hostUid: myUid,
        guestUid: '',
        hostSide,
        guestSide,
        scenario: MP.scenario,
        status: 'waiting',
        createdAt: window.firebase.database.ServerValue.TIMESTAMP
      })
      setupPresence('host')
      onRef(roomRef.child('meta'), 'value', snap => {
        const m = snap.val()
        if (!m) return
        if (m.guestUid && MP.status === 'waiting') {
          MP.status = 'ready'
          MP.statusText = 'Opponent joined! Ready to launch battle.'
          if (typeof SFX !== 'undefined') SFX.ui('complete', { side: MP.mySide })
        }
        renderLobbyUI(); renderBadge()
      })
      onRef(roomRef.child('cmds'), 'child_added', snap => {
        const id = snap.key
        if (processedCmds.has(id)) return
        processedCmds.add(id)
        const val = snap.val()
        if (val && MP.status === 'playing') execGuestCommand(val)
        // Periodically trim processed command node so DB stays tidy
        snap.ref.remove().catch(() => {})
      })
      renderLobbyUI(); renderBadge()
      return code
    } catch (err) {
      MP.active = false; MP.role = null; MP.status = 'error'
      MP.lastErr = err?.message || 'Could not create online room.'
      renderLobbyUI(); renderBadge()
      throw err
    }
  }

  MP.joinRoom = async function (rawCode) {
    const code = normCode(rawCode)
    if (code.length !== 5) {
      MP.status = 'error'
      MP.lastErr = 'Enter a 5-character room code (e.g. K7M4P).'
      renderLobbyUI()
      return false
    }
    MP.lastErr = ''
    MP.status = 'loading'
    MP.statusText = 'Joining room ' + code + '…'
    renderLobbyUI()
    try {
      await ensureFirebase()
      clearListeners()
      resetSyncState()
      const ref = fbDb.ref('rooms/' + code)
      const metaSnap = await ref.child('meta').get()
      if (!metaSnap.exists()) {
        MP.status = 'error'; MP.lastErr = 'Room ' + code + ' was not found.'
        renderLobbyUI(); return false
      }
      const m = metaSnap.val()
      if (m.guestUid && m.guestUid !== myUid && m.hostUid !== myUid) {
        MP.status = 'error'; MP.lastErr = 'Room ' + code + ' already has two players.'
        renderLobbyUI(); return false
      }
      roomRef = ref
      MP.active = true
      MP.role = 'guest'
      MP.roomCode = code
      MP.hostSide = m.hostSide || 'mordor'
      MP.guestSide = m.guestSide || (MP.hostSide === 'mordor' ? 'gondor' : 'mordor')
      MP.mySide = MP.guestSide
      MP.scenario = m.scenario || 'standard'
      MP.status = m.status === 'playing' ? 'playing' : 'ready'
      MP.statusText = 'Joined as ' + (MP.mySide === 'gondor' ? 'Gondor & Rohan' : 'Armies of Sauron') + '! Waiting for host to start…'
      await ref.child('meta').update({ guestUid: myUid, status: m.status === 'playing' ? 'playing' : 'ready' })
      setupPresence('guest')
      onRef(ref.child('meta'), 'value', snap => {
        const meta = snap.val()
        if (!meta) return
        MP.scenario = meta.scenario || MP.scenario
        if (meta.status === 'playing' && MP.status !== 'playing') {
          enterGuestBattle()
        }
        renderLobbyUI(); renderBadge()
      })
      onRef(ref.child('state'), 'value', snap => {
        const val = snap.val()
        if (val) applySnapshot(val)
      })
      onRef(ref.child('fx'), 'value', snap => {
        const val = snap.val()
        if (val) applyFxBatch(val)
      })
      if (m.status === 'playing') enterGuestBattle()
      renderLobbyUI(); renderBadge()
      return true
    } catch (err) {
      MP.active = false; MP.role = null; MP.status = 'error'
      MP.lastErr = err?.message || 'Could not join room.'
      renderLobbyUI(); renderBadge()
      return false
    }
  }

  function enterGuestBattle() {
    MP.status = 'playing'
    closeLobby()
    _awaitingStartMenu = false
    ensureGroundPrebakedSync()
    dismissLoader(false)
    if ($('panel')?.open) $('panel').close()
    setupBattlefield('versus')
    activeSide = MP.mySide
    cam = MP.mySide === 'gondor' ? { x: MT.x + 120, y: MT.y + 60 } : { x: 5150, y: 2380 }
    zoom = (typeof isCompactScreen === 'function' && isCompactScreen()) ? 0.65 : 1
    sel = []
    applyFactionTheme()
    if (typeof isCompactScreen === 'function' && isCompactScreen() && !document.body.classList.contains('aside-collapsed')) {
      document.body.classList.add('aside-collapsed')
      if ($('objToggle')) { $('objToggle').setAttribute('aria-expanded', 'false'); $('objToggle').textContent = '▸' }
    }
    if (typeof view === 'function' && W) view()
    sendCmd({ type: 'resync' })
    renderBadge()
    say('Online Battle started! You command ' + (MP.mySide === 'gondor' ? 'Gondor & Rohan' : 'Armies of Sauron') + '!')
  }

  MP.startOnlineMatch = async function () {
    if (!MP.active || MP.role !== 'host' || !roomRef) return
    MP.status = 'playing'
    resetSyncState()
    closeLobby()
    _awaitingStartMenu = false
    ensureGroundPrebakedSync()
    dismissLoader(false)
    if ($('panel')?.open) $('panel').close()
    setupBattlefield('versus')
    if (MP.scenario === 'midbattle') {
      activateOneRingScenario()
    }
    activeSide = MP.mySide
    cam = MP.mySide === 'gondor' ? { x: MT.x + 120, y: MT.y + 60 } : { x: 5150, y: 2380 }
    zoom = (typeof isCompactScreen === 'function' && isCompactScreen()) ? 0.65 : 1
    sel = []
    applyFactionTheme()
    if (typeof isCompactScreen === 'function' && isCompactScreen() && !document.body.classList.contains('aside-collapsed')) {
      document.body.classList.add('aside-collapsed')
      if ($('objToggle')) { $('objToggle').setAttribute('aria-expanded', 'false'); $('objToggle').textContent = '▸' }
    }
    if (typeof view === 'function' && W) view()
    forceFullNext = true
    await roomRef.child('meta').update({ status: 'playing', startedAt: window.firebase.database.ServerValue.TIMESTAMP }).catch(() => {})
    MP.tickHost(0)
    if (MP._hb) clearInterval(MP._hb)
    MP._hb = setInterval(() => {
      if (!MP.active || MP.role !== 'host' || MP.status !== 'playing') { clearInterval(MP._hb); MP._hb = null; return }
      if (document.hidden && typeof advance === 'function') advance(120, false)
    }, 250)
    renderBadge()
    say('Online Battle started! You command ' + (MP.mySide === 'gondor' ? 'Gondor & Rohan' : 'Armies of Sauron') + '!')
  }

  MP.leaveRoom = function () {
    try {
      if (roomRef && MP.role) roomRef.child('presence/' + MP.role).set(false).catch(() => {})
    } catch (_) {}
    if (MP._hb) { clearInterval(MP._hb); MP._hb = null }
    clearListeners()
    roomRef = null
    MP.active = false; MP.role = null; MP.mySide = null; MP.roomCode = ''; MP.status = 'idle'; MP.opponentOnline = false; MP.lastErr = ''
    resetSyncState()
    renderBadge()
    closeLobby()
  }

  // ---- LOBBY & LIVE ROOM BADGE UI ----
  function renderBadge() {
    const b = $('onlineBadge')
    if (!b) return
    b.hidden = !MP.active
    if (!MP.active) return
    const dot = MP.opponentOnline ? '<span class="mpDot on"></span>' : '<span class="mpDot"></span>'
    const roleTag = MP.mySide === 'gondor' ? 'Gondor' : 'Sauron'
    b.innerHTML = `${dot}<b>${MP.roomCode}</b><span class="mpRole">${roleTag}</span><button type="button" id="mpCopyBtn" title="Copy invite link">Share</button><button type="button" id="mpLeaveBtn" title="Leave online match">✕</button>`
    if ($('mpCopyBtn')) $('mpCopyBtn').onclick = shareInvite
    if ($('mpLeaveBtn')) $('mpLeaveBtn').onclick = () => { MP.leaveRoom(); panel() }
    if ($('versusBar')) $('versusBar').hidden = true
  }

  async function shareInvite() {
    const url = inviteUrl()
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Battle of Minas Tirith · Online 2P', text: 'Join my live LOTR battle! Room ' + MP.roomCode, url })
        return
      }
    } catch (_) {}
    try {
      await navigator.clipboard.writeText(url)
      say('Invite link copied! Room ' + MP.roomCode)
    } catch (_) {
      say('Share code: ' + MP.roomCode)
    }
  }

  function renderLobbyUI() {
    const dlg = $('mpDialog')
    if (!dlg || !dlg.open) return
    const body = $('mpBody')
    if (!body) return
    const hostSideSel = body.dataset.hostSide || 'mordor'
    const scenSel = body.dataset.scenario || 'standard'
    const preCode = body.dataset.code || ''

    if (MP.status === 'waiting' || (MP.status === 'ready' && MP.role === 'host')) {
      const oppTxt = MP.opponentOnline || MP.status === 'ready'
        ? 'Opponent connected! Launch when ready.'
        : 'Waiting for opponent to enter code or open link…'
      body.innerHTML = `
        <div class="mpRoomBox">
          <small>Room Code</small>
          <div class="mpCode">${MP.roomCode}</div>
          <div class="mpLink">${inviteUrl()}</div>
          <div class="mpRow">
            <button type="button" id="mpShareBtn" class="mpPrimary">Share / Copy Invite Link</button>
          </div>
          <div class="mpStatus ${MP.opponentOnline || MP.status === 'ready' ? 'ok' : ''}"><span class="mpDot ${MP.opponentOnline || MP.status === 'ready' ? 'on' : ''}"></span>${oppTxt}</div>
          <div class="mpMeta">You: <b>${MP.mySide === 'gondor' ? 'Gondor & Rohan' : 'Armies of Sauron'}</b> · Scenario: <b>${MP.scenario === 'midbattle' ? 'Middle of the Battle' : 'Full Siege'}</b></div>
        </div>
        <div class="mpActions">
          <button type="button" id="mpStartBtn" class="mpLaunch"${MP.status === 'ready' || MP.opponentOnline ? '' : ' disabled'}>⚔ Start Online Battle</button>
          <button type="button" id="mpCancelBtn">Cancel Room</button>
        </div>`
      $('mpShareBtn').onclick = shareInvite
      $('mpStartBtn').onclick = () => MP.startOnlineMatch()
      $('mpCancelBtn').onclick = () => MP.leaveRoom()
      return
    }
    if (MP.status === 'ready' && MP.role === 'guest') {
      body.innerHTML = `
        <div class="mpRoomBox">
          <small>Connected to Room ${MP.roomCode}</small>
          <div class="mpStatus ok"><span class="mpDot on"></span>You command <b>${MP.mySide === 'gondor' ? 'Gondor & Rohan' : 'Armies of Sauron'}</b></div>
          <p class="mpHint">Waiting for the Host to launch the battle… (${MP.scenario === 'midbattle' ? 'Middle of the Battle' : 'Full Siege'})</p>
        </div>
        <div class="mpActions"><button type="button" id="mpCancelBtn">Leave Room</button></div>`
      $('mpCancelBtn').onclick = () => MP.leaveRoom()
      return
    }

    const busy = MP.status === 'loading' || MP.status === 'creating' || MP.status === 'joining'
    body.innerHTML = `
      ${MP.lastErr ? `<div class="mpErr">${MP.lastErr}</div>` : ''}
      ${busy ? `<div class="mpStatus">${MP.statusText || 'Connecting…'}</div>` : ''}
      <div class="mpGrid">
        <div class="mpCard">
          <small>Host a Game</small>
          <h3>Create Room</h3>
          <label class="mpLbl">Your Faction</label>
          <div class="mpToggle">
            <button type="button" data-mpside="mordor" class="${hostSideSel === 'mordor' ? 'active' : ''}">Sauron</button>
            <button type="button" data-mpside="gondor" class="${hostSideSel === 'gondor' ? 'active' : ''}">Gondor</button>
          </div>
          <label class="mpLbl">Scenario</label>
          <div class="mpToggle">
            <button type="button" data-mpscen="standard" class="${scenSel === 'standard' ? 'active' : ''}">Full Siege</button>
            <button type="button" data-mpscen="midbattle" class="${scenSel === 'midbattle' ? 'active' : ''}">Middle of Battle</button>
          </div>
          <button type="button" id="mpCreateBtn" class="mpPrimary"${busy ? ' disabled' : ''}>Create Live Room</button>
        </div>
        <div class="mpCard">
          <small>Join a Friend</small>
          <h3>Enter Code</h3>
          <label class="mpLbl" for="mpCodeInput">5-Character Room Code</label>
          <input id="mpCodeInput" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7M4P" value="${normCode(preCode)}">
          <button type="button" id="mpJoinBtn" class="mpPrimary"${busy ? ' disabled' : ''}>Join Room</button>
          <p class="mpHint">Powered by Firebase Realtime Database · Play on phone or PC against anyone with the code or invite link.</p>
        </div>
      </div>`
    for (const b of body.querySelectorAll('[data-mpside]')) {
      b.onclick = () => { body.dataset.hostSide = b.dataset.mpside; renderLobbyUI() }
    }
    for (const b of body.querySelectorAll('[data-mpscen]')) {
      b.onclick = () => { body.dataset.scenario = b.dataset.mpscen; renderLobbyUI() }
    }
    $('mpCreateBtn').onclick = () => MP.createRoom(body.dataset.hostSide || 'mordor', body.dataset.scenario || 'standard')
    const inp = $('mpCodeInput')
    inp.oninput = () => { inp.value = normCode(inp.value); body.dataset.code = inp.value }
    $('mpJoinBtn').onclick = () => MP.joinRoom(inp.value)
  }

  function openLobby(prefillCode = '') {
    const dlg = $('mpDialog')
    if (!dlg) return
    const body = $('mpBody')
    if (body) {
      if (!body.dataset.hostSide) body.dataset.hostSide = typeof startSelectedMode === 'string' && startSelectedMode === 'gondor' ? 'gondor' : 'mordor'
      if (!body.dataset.scenario) body.dataset.scenario = typeof startSelectedScenario === 'string' ? startSelectedScenario : 'standard'
      if (prefillCode) body.dataset.code = normCode(prefillCode)
    }
    if (!dlg.open) dlg.showModal()
    renderLobbyUI()
  }
  function closeLobby() {
    const dlg = $('mpDialog')
    if (dlg?.open) dlg.close()
  }
  MP.openLobby = openLobby
  MP.closeLobby = closeLobby

  window.addEventListener('DOMContentLoaded', () => {
    if ($('mpCloseBtn')) $('mpCloseBtn').onclick = closeLobby
    if ($('openOnlineBtn')) $('openOnlineBtn').onclick = () => openLobby()
    try {
      const code = normCode(new URLSearchParams(location.search).get('room') || '')
      if (code.length === 5) {
        setTimeout(() => openLobby(code), 150)
      }
    } catch (_) {}
  })
})()
