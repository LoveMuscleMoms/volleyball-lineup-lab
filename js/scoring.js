/* Volleyball Lineup Lab — skill ratings and position fit */
(function (VB) {
  'use strict';

  const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
  const lin = (v, r) => (v == null || isNaN(v)) ? null : clamp(((v - r[0]) / (r[1] - r[0])) * 100);
  VB.clamp = clamp;

  // How many attempts before stats count as much as the coach rating
  VB.RELIABILITY_K = { attack: 40, pass: 30, serve: 30, set: 12, dig: 12, block: 12 };

  VB.getBench = function (state) {
    const lvl = VB.LEVELS[state.settings.level] ? state.settings.level : 'hs';
    const ov = (state.settings.benchOverrides || {})[lvl] || {};
    const b = {};
    for (const k in VB.LEVELS[lvl].bench) b[k] = (ov[k] || VB.LEVELS[lvl].bench[k]).slice();
    return b;
  };

  VB.derived = function (p) {
    const s = p.stats;
    const sp = s.sp || 0;
    return {
      hitPct: s.ta ? (s.k - s.e) / s.ta : null,
      kps: sp ? s.k / sp : null,
      passAvg: s.ra ? s.prSum / s.ra : null,
      serveIn: s.sva ? (s.sva - s.se) / s.sva : null,
      acePct: s.sva ? s.sa / s.sva : null,
      aps: sp ? s.a / sp : null,
      dps: sp ? s.d / sp : null,
      bps: sp ? (s.bs + 0.5 * s.ba) / sp : null
    };
  };

  function statScores(d, b) {
    const avg = (pairs) => {
      const valid = pairs.filter(([v]) => v != null);
      if (!valid.length) return null;
      const wsum = valid.reduce((t, [, w]) => t + w, 0);
      return valid.reduce((t, [v, w]) => t + v * w, 0) / wsum;
    };
    return {
      attack: d.hitPct == null ? null : avg([[lin(d.hitPct, b.hitPct), 0.65], [lin(d.kps, b.kps), 0.35]]),
      pass: lin(d.passAvg, b.passAvg),
      serve: d.serveIn == null ? null : avg([[lin(d.serveIn, b.serveIn), 0.6], [lin(d.acePct, b.acePct), 0.4]]),
      set: lin(d.aps, b.aps),
      dig: lin(d.dps, b.dps),
      block: lin(d.bps, b.bps)
    };
  }

  VB.computeAll = function (state) {
    const bench = VB.getBench(state);
    const heights = state.players.map(p => p.height).filter(h => h > 0);
    const hMin = Math.min(...heights), hMax = Math.max(...heights);
    const byId = {};
    for (const p of state.players) {
      const d = VB.derived(p);
      const ss = statScores(d, bench);
      const s = p.stats;
      const n = { attack: s.ta, pass: s.ra, serve: s.sva, set: s.sp, dig: s.sp, block: s.sp };
      const skills = {}, conf = {};
      for (const k of VB.SKILLS) {
        const rating = (p.ratings[k] || 5) * 10;
        if (ss[k] == null || !n[k]) { skills[k] = rating; conf[k] = 0; continue; }
        const w = n[k] / (n[k] + VB.RELIABILITY_K[k]);
        skills[k] = w * ss[k] + (1 - w) * rating;
        conf[k] = w;
      }
      skills.height = (heights.length >= 2 && hMax > hMin)
        ? (p.height ? clamp(((p.height - hMin) / (hMax - hMin)) * 100) : 50)
        : 50;
      const fits = {};
      for (const pos of VB.POSITIONS) {
        let v = 0;
        for (const [k, w] of Object.entries(VB.WEIGHTS[pos])) v += w * skills[k];
        if (p.positions.includes(pos)) v += 5; // small bonus for a player's preferred spot
        fits[pos] = clamp(v);
      }
      byId[p.id] = { skills, conf, fits, derived: d, statScores: ss };
    }
    return { byId, bench };
  };

  VB.fitBreakdown = function (c, pos) {
    return Object.entries(VB.WEIGHTS[pos])
      .map(([k, w]) => ({ skill: k, weight: w, score: c.skills[k], pts: w * c.skills[k] }))
      .sort((a, b) => b.pts - a.pts);
  };

  VB.bestPositions = function (c) {
    return VB.POSITIONS.map(pos => ({ pos, fit: c.fits[pos] })).sort((a, b) => b.fit - a.fit);
  };
})(window.VB);
