/* Volleyball Lineup Lab — lineup optimizer (Hungarian assignment) */
(function (VB) {
  'use strict';

  VB.SYSTEMS = {
    '5-1': {
      label: '5-1 (one setter)',
      desc: 'One setter runs the offense in all six rotations. Three front-row hitters in half the rotations; the most common system from high school up.',
      slots: [
        { key: 'S', type: 'S', label: 'Setter' },
        { key: 'OH1', type: 'OH', label: 'Outside Hitter 1' },
        { key: 'OH2', type: 'OH', label: 'Outside Hitter 2' },
        { key: 'MB1', type: 'MB', label: 'Middle Blocker 1' },
        { key: 'MB2', type: 'MB', label: 'Middle Blocker 2' },
        { key: 'OPP', type: 'OPP', label: 'Opposite' },
        { key: 'L', type: 'L', label: 'Libero' }
      ],
      order: ['S', 'OH1', 'MB1', 'OPP', 'OH2', 'MB2']
    },
    '6-2': {
      label: '6-2 (two setters, back row sets)',
      desc: 'Two setter/opposites line up opposite each other. Whichever is in the back row sets, the front-row one hits — always three front-row attackers.',
      slots: [
        { key: 'S1', type: 'S62', label: 'Setter / Opposite 1' },
        { key: 'S2', type: 'S62', label: 'Setter / Opposite 2' },
        { key: 'OH1', type: 'OH', label: 'Outside Hitter 1' },
        { key: 'OH2', type: 'OH', label: 'Outside Hitter 2' },
        { key: 'MB1', type: 'MB', label: 'Middle Blocker 1' },
        { key: 'MB2', type: 'MB', label: 'Middle Blocker 2' },
        { key: 'L', type: 'L', label: 'Libero' }
      ],
      order: ['S1', 'OH1', 'MB1', 'S2', 'OH2', 'MB2']
    },
    '4-2': {
      label: '4-2 (two setters, front row sets)',
      desc: 'Two setters line up opposite each other; whichever is in the front row sets. Simple to run and common for younger teams — two front-row hitters.',
      slots: [
        { key: 'S1', type: 'S42', label: 'Setter 1' },
        { key: 'S2', type: 'S42', label: 'Setter 2' },
        { key: 'OH1', type: 'OH', label: 'Outside Hitter 1' },
        { key: 'OH2', type: 'OH', label: 'Outside Hitter 2' },
        { key: 'MB1', type: 'MB', label: 'Middle Blocker 1' },
        { key: 'MB2', type: 'MB', label: 'Middle Blocker 2' },
        { key: 'L', type: 'L', label: 'Libero' }
      ],
      order: ['S1', 'OH1', 'MB1', 'S2', 'OH2', 'MB2']
    }
  };

  VB.baseType = t => (t === 'S62' || t === 'S42') ? 'S' : t;

  VB.slotFit = function (c, type) {
    if (type === 'S62') return 0.6 * c.fits.S + 0.4 * c.fits.OPP;
    if (type === 'S42') return 0.7 * c.fits.S + 0.3 * c.fits.OH;
    return c.fits[type];
  };

  VB.activeSlots = function (state) {
    return VB.SYSTEMS[state.settings.system].slots.filter(s => s.key !== 'L' || state.settings.useLibero);
  };

  VB.slotType = function (state, key) {
    const s = VB.SYSTEMS[state.settings.system].slots.find(x => x.key === key);
    return s ? s.type : null;
  };

  /* Hungarian algorithm for an n×m cost matrix (n ≤ m). Returns column index per row. */
  VB.hungarian = function (a) {
    const n = a.length, m = a[0].length;
    const INF = 1e18;
    const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0);
    const p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i;
      let j0 = 0;
      const minv = new Array(m + 1).fill(INF);
      const used = new Array(m + 1).fill(false);
      do {
        used[j0] = true;
        const i0 = p[j0];
        let delta = INF, j1 = 0;
        for (let j = 1; j <= m; j++) {
          if (used[j]) continue;
          const cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (let j = 0; j <= m; j++) {
          if (used[j]) { u[p[j]] += delta; v[j] -= delta; }
          else minv[j] -= delta;
        }
        j0 = j1;
      } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const ans = new Array(n).fill(-1);
    for (let j = 1; j <= m; j++) if (p[j]) ans[p[j] - 1] = j - 1;
    return ans;
  };

  VB.buildBestLineup = function (state, computed) {
    const slots = VB.activeSlots(state);
    const players = state.players.filter(p => p.available);
    const n = slots.length, m = Math.max(players.length, n);
    const BIG = 10000;
    const cost = slots.map(sl => {
      const row = [];
      for (let j = 0; j < m; j++) {
        if (j >= players.length) { row.push(BIG * 10); continue; }
        const p = players[j];
        let v = 100 - VB.slotFit(computed.byId[p.id], sl.type);
        if (p.lock) v += (VB.baseType(sl.type) === p.lock) ? -BIG : BIG;
        row.push(v);
      }
      return row;
    });
    const assign = n ? VB.hungarian(cost) : [];
    const out = {}, missing = [];
    assign.forEach((j, i) => {
      if (j >= 0 && j < players.length) out[slots[i].key] = players[j].id;
      else missing.push(slots[i].label);
    });
    // Within each pair, put the stronger player in the "1" slot (next to the setter in the order)
    const pairs = state.settings.system === '5-1' ? [['OH1', 'OH2'], ['MB1', 'MB2']] : [['S1', 'S2'], ['OH1', 'OH2'], ['MB1', 'MB2']];
    for (const [a, b] of pairs) {
      if (!out[a] || !out[b]) continue;
      const t = VB.slotType(state, a);
      if (VB.slotFit(computed.byId[out[b]], t) > VB.slotFit(computed.byId[out[a]], t)) [out[a], out[b]] = [out[b], out[a]];
    }
    return { slots: out, missing };
  };
})(window.VB);
