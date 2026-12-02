/* Volleyball Lineup Lab — rotation engine, serve receive, base & defense positions
   Court coordinates are meters on our half: x = 0 (left sideline) → 9 (right sideline)
   as our players face the net; y = 0 (net) → 9 (end line). */
(function (VB) {
  'use strict';

  const pt = (x, y) => ({ x, y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  VB.SLOT_XY = { 1: pt(7.5, 6.5), 2: pt(7.5, 1.2), 3: pt(4.5, 1.2), 4: pt(1.5, 1.2), 5: pt(1.5, 6.5), 6: pt(4.5, 6.5) };
  const SERVER_XY = pt(7.6, 9.85);
  const TARGET = pt(5.8, 0.55);

  VB.SPOT_NAMES = { LF: 'Left Front', MF: 'Middle Front', RF: 'Right Front', LB: 'Left Back', MBk: 'Middle Back', RB: 'Right Back' };
  const BASE = { LF: pt(1.5, 1.0), MF: pt(4.5, 0.8), RF: pt(7.5, 1.0), LB: pt(1.5, 6.0), MBk: pt(4.5, 7.4), RB: pt(7.5, 6.0) };

  /* Defensive spots. "oppOH" = their outside hitter, who attacks from their left —
     which is OUR right side. "oppRS" = their right side, attacking down our left. */
  const MIDDLE = { MF: pt(4.5, 0.5), LF: pt(2.6, 1.6), RF: pt(6.4, 1.6), LB: pt(1.3, 5.6), MBk: pt(4.5, 8.2), RB: pt(7.7, 5.6) };
  const DEF = {
    perimeter: {
      oppOH: { RF: pt(8.25, 0.5), MF: pt(7.0, 0.5), LF: pt(1.8, 3.2), RB: pt(8.3, 6.2), MBk: pt(5.0, 8.4), LB: pt(1.2, 6.0) },
      oppMB: MIDDLE,
      oppRS: { LF: pt(0.75, 0.5), MF: pt(2.0, 0.5), RF: pt(7.2, 3.2), LB: pt(0.7, 6.2), MBk: pt(4.0, 8.4), RB: pt(7.8, 6.0) }
    },
    rotational: {
      oppOH: { RF: pt(8.25, 0.5), MF: pt(7.0, 0.5), LF: pt(2.0, 3.0), RB: pt(7.1, 3.4), MBk: pt(8.1, 7.6), LB: pt(1.6, 6.6) },
      oppMB: MIDDLE,
      oppRS: { LF: pt(0.75, 0.5), MF: pt(2.0, 0.5), RF: pt(7.0, 3.0), LB: pt(1.9, 3.4), MBk: pt(0.9, 7.6), RB: pt(7.4, 6.6) }
    }
  };
  VB.DEFENSE_SYSTEMS = {
    perimeter: { label: 'Perimeter (2-4)', desc: 'Back-row players stay deep around the edges of the court; the off-blocker drops to the attack line for tips and sharp angles.' },
    rotational: { label: 'Rotational', desc: 'The back-row player behind the block moves up to cover tips, and the middle-back rotates over to cover the deep line.' }
  };
  const ATTACK = {
    oppOH: { at: pt(8.3, -1.3), lanes: [pt(8.5, 8.7), pt(0.6, 5.2)], label: 'Their OH' },
    oppMB: { at: pt(4.6, -1.1), lanes: [pt(2.2, 8.6), pt(7.2, 8.6)], label: 'Their MB' },
    oppRS: { at: pt(0.7, -1.3), lanes: [pt(0.5, 8.7), pt(8.4, 5.2)], label: 'Their RS' }
  };

  VB.SCENARIOS = {
    serve: { label: 'We Serve', desc: 'Where players stand when we serve, and where they switch to after contact (dashed).' },
    receive: { label: 'Serve Receive', desc: 'Legal (no-overlap) receive formation when the other team serves.' },
    'def-oppOH': { label: 'D vs Their Outside', desc: 'Defense when their outside hitter (their left side, our right) attacks.' },
    'def-oppMB': { label: 'D vs Their Middle', desc: 'Defense when their middle attacks.' },
    'def-oppRS': { label: 'D vs Their Right Side', desc: 'Defense when their opposite / right side (our left) attacks.' }
  };

  VB.isFront = p => p >= 2 && p <= 4;

  function roleFor(sys, slot, front) {
    if (slot === 'S') return 'S';
    if (slot.startsWith('OH')) return 'OH';
    if (slot.startsWith('MB')) return 'MB';
    if (slot === 'OPP') return 'OPP';
    if (slot === 'S1' || slot === 'S2') {
      if (sys === '6-2') return front ? 'OPP' : 'S';
      return front ? 'S' : 'DS';
    }
    return 'DS';
  }

  VB.lineupComplete = function (state, slots) {
    slots = slots || state.lineup.slots;
    const ids = new Set(state.players.map(p => p.id));
    return VB.SYSTEMS[state.settings.system].order.every(k => slots[k] && ids.has(slots[k]));
  };

  /* Rotation r (1–6). Rotation 1 = first slot in the order (the setter) serving from position 1.
     Each rotation, players move clockwise: 2→1, 1→6, 6→5, 5→4, 4→3, 3→2. */
  VB.rotationEntries = function (state, r, opts = {}) {
    const sys = state.settings.system;
    const slots = opts.slots || state.lineup.slots;
    if (!VB.lineupComplete(state, slots)) return null;
    const order = VB.SYSTEMS[sys].order;
    const entries = [];
    for (let p = 1; p <= 6; p++) {
      const slot = order[(p - 1 + (r - 1)) % 6];
      const front = VB.isFront(p);
      entries.push({ pos: p, slot, pid: slots[slot], front, role: roleFor(sys, slot, front) });
    }
    const L = state.settings.useLibero && slots.L && state.players.some(p => p.id === slots.L) ? slots.L : null;
    if (L) {
      for (const e of entries) {
        if (e.role === 'MB' && !e.front) {
          if (opts.scenario === 'serve' && e.pos === 1) { e.servingMB = true; continue; }
          e.replaced = e.pid; e.pid = L; e.role = 'L'; e.slot = 'L';
        }
      }
    }
    return entries;
  };

  VB.setterPos = function (state, r, slots) {
    const e = VB.rotationEntries(state, r, { slots });
    if (!e) {
      // fall back to order position of the first slot
      return [1, 6, 5, 4, 3, 2][r - 1];
    }
    const s = e.find(x => x.role === 'S');
    return s ? s.pos : null;
  };

  VB.rotationLabel = function (state, r) {
    const sp = [1, 6, 5, 4, 3, 2][r - 1];
    const lead = state.settings.system === '5-1' ? 'S' : 'S1';
    return `R${r} · ${lead} in ${sp}`;
  };

  /* Which base spot each player switches to once the ball is in play */
  VB.assignSpots = function (entries, liberoSpot) {
    const spots = {};
    const taken = new Set();
    const fPref = { S: ['RF', 'MF', 'LF'], OPP: ['RF', 'LF', 'MF'], MB: ['MF', 'RF', 'LF'], OH: ['LF', 'MF', 'RF'], DS: ['RF', 'LF', 'MF'], L: ['LF', 'MF', 'RF'] };
    const bPref = {
      S: ['RB', 'MBk', 'LB'], OPP: ['RB', 'MBk', 'LB'], DS: ['RB', 'LB', 'MBk'],
      L: liberoSpot === 'MBk' ? ['MBk', 'LB', 'RB'] : ['LB', 'MBk', 'RB'],
      MB: ['MBk', 'LB', 'RB'], OH: ['MBk', 'LB', 'RB']
    };
    const fOrder = ['S', 'MB', 'OH', 'OPP', 'DS', 'L'];
    const bOrder = ['S', 'OPP', 'DS', 'L', 'MB', 'OH'];
    const place = (list, prefs, order) => {
      list.slice().sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)).forEach(e => {
        const s = (prefs[e.role] || []).find(x => !taken.has(x)) || Object.keys(prefs).flatMap(k => prefs[k]).find(x => !taken.has(x));
        spots[e.pid] = s; taken.add(s);
      });
    };
    place(entries.filter(e => e.front), fPref, fOrder);
    place(entries.filter(e => !e.front), bPref, bOrder);
    return spots;
  };

  /* ---------- Overlap rules ----------
     Lateral: 4 left of 3 left of 2; 5 left of 6 left of 1.
     Depth:   4 ahead of 5, 3 ahead of 6, 2 ahead of 1. */
  const LAT = [[4, 3], [3, 2], [5, 6], [6, 1]];
  const DEP = [[4, 5], [3, 6], [2, 1]];
  const PARTNER = { 1: 2, 5: 4, 6: 3 };

  VB.checkOverlap = function (entries, pos, excludePos1) {
    const by = {};
    entries.forEach(e => { by[e.pos] = e; });
    const out = [];
    for (const [a, b] of LAT) {
      if (excludePos1 && (a === 1 || b === 1)) continue;
      if (!(pos[by[a].pid].x < pos[by[b].pid].x)) out.push({ type: 'lateral', a: by[a], b: by[b] });
    }
    for (const [f, b] of DEP) {
      if (excludePos1 && (f === 1 || b === 1)) continue;
      if (!(pos[by[f].pid].y < pos[by[b].pid].y)) out.push({ type: 'depth', a: by[f], b: by[b] });
    }
    return out;
  };

  function repair(entries, desired, prio) {
    const M = 0.35;
    const pos = {};
    const by = {};
    entries.forEach(e => { by[e.pos] = e; pos[e.pid] = { x: desired[e.pid].x, y: desired[e.pid].y }; });
    const push = (A, B, axis, need, pa, pb) => {
      let da, db;
      if (pa > pb) { da = 0; db = need; } else if (pb > pa) { da = need; db = 0; } else { da = need / 2; db = need / 2; }
      const lo = 0.3, hi = 8.7;
      let na = A[axis] - da, nb = B[axis] + db;
      if (na < lo) { nb += lo - na; na = lo; }
      if (nb > hi) { na -= nb - hi; nb = hi; }
      A[axis] = Math.max(lo, na); B[axis] = Math.min(hi, nb);
    };
    for (let it = 0; it < 80; it++) {
      let changed = false;
      for (const [a, b] of LAT) {
        const A = pos[by[a].pid], B = pos[by[b].pid];
        const gap = B.x - A.x;
        if (gap < M - 1e-9) { push(A, B, 'x', M - gap, prio[by[a].pid], prio[by[b].pid]); changed = true; }
      }
      for (const [f, b] of DEP) {
        const F = pos[by[f].pid], B = pos[by[b].pid];
        const gap = B.y - F.y;
        if (gap < M - 1e-9) { push(F, B, 'y', M - gap, prio[by[f].pid], prio[by[b].pid]); changed = true; }
      }
      if (!changed) break;
    }
    return pos;
  }

  function permutations(arr) {
    if (arr.length <= 1) return [arr.slice()];
    const out = [];
    arr.forEach((v, i) => {
      const rest = arr.slice(0, i).concat(arr.slice(i + 1));
      permutations(rest).forEach(p => out.push([v].concat(p)));
    });
    return out;
  }

  VB.getPassers = function (entries) {
    let ps = entries.filter(e => e.role === 'OH' || e.role === 'L');
    if (ps.length < 3) {
      const extra = entries.filter(e => !e.front && !ps.includes(e) && e.role !== 'S');
      ps = ps.concat(extra.slice(0, 3 - ps.length));
    }
    return ps;
  };

  function receive(out) {
    const E = out.entries;
    const setter = E.find(e => e.role === 'S');
    const passers = VB.getPassers(E);
    const n = passers.length;
    const lanes = passers.map((_, i) => pt(+(9 * (i + 0.5) / n).toFixed(2), (n === 3 && i === 1) ? 6.3 : 5.9));
    const fixed = {}, prio = {};
    for (const e of E) {
      if (passers.includes(e)) { prio[e.pid] = 3; continue; }
      if (e === setter) {
        prio[e.pid] = 1;
        if (e.front) fixed[e.pid] = pt(5.6, 0.7);
        else {
          const fp = E.find(x => x.pos === PARTNER[e.pos]);
          fixed[e.pid] = passers.includes(fp)
            ? (e.pos === 1 ? pt(8.5, 7.4) : e.pos === 5 ? pt(0.5, 7.4) : pt(4.5, 8.4))
            : pt(5.8, 1.7);
        }
      } else {
        prio[e.pid] = 2;
        const s = VB.SLOT_XY[e.pos];
        fixed[e.pid] = e.front ? pt(s.x, 0.9) : pt(s.x, 8.3);
      }
    }
    let best = null;
    for (const perm of permutations(lanes.map((_, i) => i))) {
      const desired = Object.assign({}, fixed);
      passers.forEach((p, i) => { desired[p.pid] = lanes[perm[i]]; });
      const res = repair(E, desired, prio);
      let cost = VB.checkOverlap(E, res, false).length * 100;
      for (const e of E) cost += prio[e.pid] * dist(res[e.pid], desired[e.pid]);
      if (!best || cost < best.cost) best = { cost, res };
    }
    out.pos = best.res;
    out.checkOverlap = true;
    out.passers = passers.map(p => p.pid);
    if (setter && dist(out.pos[setter.pid], TARGET) > 0.6) out.arrows.push({ from: setter.pid, to: TARGET, kind: 'setter' });
    out.markers.push({ at: TARGET, label: 'Target', kind: 'target' });
    out.setterPid = setter ? setter.pid : null;
  }

  function serve(out) {
    const E = out.entries;
    for (const e of E) {
      out.pos[e.pid] = e.pos === 1 ? Object.assign({}, SERVER_XY) : Object.assign({}, VB.SLOT_XY[e.pos]);
      const g = BASE[out.spots[e.pid]];
      out.ghosts[e.pid] = g;
      out.arrows.push({ from: e.pid, to: g, kind: 'switch' });
    }
    out.checkOverlap = true;
    out.excludePos1 = true;
    out.serverPid = E.find(e => e.pos === 1).pid;
  }

  function defense(out, dir, sys) {
    const table = (DEF[sys] || DEF.perimeter)[dir];
    for (const e of out.entries) {
      const spot = out.spots[e.pid];
      out.pos[e.pid] = Object.assign({}, table[spot]);
      out.ghosts[e.pid] = BASE[spot];
      out.arrows.push({ fromPt: BASE[spot], toPid: e.pid, kind: 'move' });
    }
    const a = ATTACK[dir];
    out.markers.push({ at: a.at, label: a.label, kind: 'attacker' });
    out.lanes = a.lanes.map(l => ({ a: a.at, b: l }));
  }

  VB.computeScenario = function (state, r, scenario) {
    const entries = VB.rotationEntries(state, r, { scenario });
    if (!entries) return null;
    const spots = VB.assignSpots(entries, state.settings.liberoSpot);
    const out = { r, scenario, entries, spots, pos: {}, ghosts: {}, arrows: [], lanes: [], markers: [], checkOverlap: false, excludePos1: false };
    if (scenario === 'receive') receive(out);
    else if (scenario === 'serve') serve(out);
    else defense(out, scenario.slice(4), state.settings.defense);
    return out;
  };

  /* Strength of each rotation, used to compare lineup orders */
  VB.rotationStrength = function (state, computed, slots) {
    const res = [];
    const sk = (pid, k) => (computed.byId[pid] ? computed.byId[pid].skills[k] : 0);
    for (let r = 1; r <= 6; r++) {
      const E = VB.rotationEntries(state, r, { slots });
      if (!E) return null;
      const hitters = E.filter(e => e.front && e.role !== 'S');
      const attack = hitters.reduce((t, e) => t + sk(e.pid, 'attack'), 0) / 3;
      const block = E.filter(e => e.front).reduce((t, e) => t + sk(e.pid, 'block'), 0) / 3;
      const passers = VB.getPassers(E);
      const pass = passers.reduce((t, e) => t + sk(e.pid, 'pass'), 0) / Math.max(1, passers.length);
      const SE = VB.rotationEntries(state, r, { slots, scenario: 'serve' });
      const server = SE.find(e => e.pos === 1);
      const serveS = sk(server.pid, 'serve');
      const total = 0.4 * attack + 0.35 * pass + 0.15 * serveS + 0.1 * block;
      res.push({ r, attack, pass, serve: serveS, block, total, hitters: hitters.length, serverPid: server.pid });
    }
    return res;
  };

  VB.orderScore = rs => {
    const min = Math.min(...rs.map(x => x.total));
    const avg = rs.reduce((t, x) => t + x.total, 0) / rs.length;
    return 0.6 * min + 0.4 * avg;
  };

  VB.suggestOrder = function (state, computed) {
    const base = Object.assign({}, state.lineup.slots);
    const swaps = state.settings.system === '5-1' ? [['OH1', 'OH2'], ['MB1', 'MB2']] : [['S1', 'S2'], ['OH1', 'OH2'], ['MB1', 'MB2']];
    let best = null;
    for (let mask = 0; mask < (1 << swaps.length); mask++) {
      const s = Object.assign({}, base);
      swaps.forEach(([a, b], i) => { if (mask & (1 << i)) [s[a], s[b]] = [s[b], s[a]]; });
      const rs = VB.rotationStrength(state, computed, s);
      if (!rs) return null;
      const score = VB.orderScore(rs);
      if (!best || score > best.score + 1e-9) best = { score, slots: s, mask };
    }
    const cur = VB.orderScore(VB.rotationStrength(state, computed, base));
    return { slots: best.slots, gain: best.score - cur, changed: best.mask !== 0 && best.score > cur + 1e-9 };
  };
})(window.VB);
