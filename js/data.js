/* Volleyball Lineup Lab — data model, constants, storage */
window.VB = window.VB || {};
(function (VB) {
  'use strict';

  VB.STORAGE_KEY = 'vb-lineup-lab-v1';

  VB.POSITIONS = ['S', 'OH', 'MB', 'OPP', 'L', 'DS'];
  VB.POS_NAMES = {
    S: 'Setter',
    OH: 'Outside Hitter',
    MB: 'Middle Blocker',
    OPP: 'Opposite / Right Side',
    L: 'Libero',
    DS: 'Defensive Specialist'
  };
  VB.ROLE_COLORS = {
    S: '#7c3aed',
    OH: '#2563eb',
    MB: '#059669',
    OPP: '#ea580c',
    L: '#dc2626',
    DS: '#0891b2'
  };

  VB.SKILLS = ['serve', 'pass', 'attack', 'set', 'block', 'dig'];
  VB.SKILL_NAMES = {
    serve: 'Serving',
    pass: 'Passing',
    attack: 'Attacking',
    set: 'Setting',
    block: 'Blocking',
    dig: 'Defense / Digging',
    height: 'Height (vs. roster)'
  };

  // Season stat fields (prSum = sum of 0–3 pass grades, edited as "Pass Avg")
  VB.STAT_FIELDS = [
    { key: 'sp', label: 'Sets played', short: 'SP' },
    { key: 'k', label: 'Kills', short: 'K' },
    { key: 'e', label: 'Attack errors', short: 'E' },
    { key: 'ta', label: 'Attack attempts', short: 'TA' },
    { key: 'a', label: 'Assists', short: 'A' },
    { key: 'sa', label: 'Service aces', short: 'SA' },
    { key: 'se', label: 'Service errors', short: 'SE' },
    { key: 'sva', label: 'Serve attempts', short: 'SVA' },
    { key: 'ra', label: 'Reception attempts', short: 'RA' },
    { key: 're', label: 'Reception errors', short: 'RE' },
    { key: 'd', label: 'Digs', short: 'D' },
    { key: 'bs', label: 'Block solos', short: 'BS' },
    { key: 'ba', label: 'Block assists', short: 'BA' }
  ];

  /* Typical stat ranges by level. [low, high] maps to a 0–100 score.
     These are ballpark ranges based on commonly published high school,
     club and NCAA statistics; coaches can tune them on the Lineup tab. */
  VB.BENCH_LABELS = {
    hitPct: 'Hitting % — (K − E) ÷ TA',
    kps: 'Kills per set',
    passAvg: 'Pass rating average (0–3 scale)',
    serveIn: 'Serve-in rate (0–1)',
    acePct: 'Aces per serve (0–1)',
    aps: 'Assists per set',
    dps: 'Digs per set',
    bps: 'Blocks per set (solo + ½ assist)'
  };
  VB.LEVELS = {
    youth: {
      label: 'Youth / Club 12U–14U',
      bench: {
        hitPct: [-0.05, 0.25], kps: [0, 2.5], passAvg: [1.2, 2.3], serveIn: [0.75, 0.95],
        acePct: [0, 0.15], aps: [0, 6], dps: [0, 3], bps: [0, 0.6]
      }
    },
    hs: {
      label: 'High School / Club 15U–18U',
      bench: {
        hitPct: [0.0, 0.32], kps: [0, 3.5], passAvg: [1.5, 2.5], serveIn: [0.82, 0.96],
        acePct: [0, 0.12], aps: [0, 9], dps: [0, 4], bps: [0, 1.0]
      }
    },
    college: {
      label: 'College / Competitive Adult',
      bench: {
        hitPct: [0.1, 0.38], kps: [0, 4], passAvg: [1.8, 2.6], serveIn: [0.86, 0.95],
        acePct: [0, 0.1], aps: [0, 10.5], dps: [0, 4.5], bps: [0, 1.3]
      }
    }
  };

  /* How much each skill matters for each position (each row sums to 1). */
  VB.WEIGHTS = {
    S:   { set: 0.55, dig: 0.12, serve: 0.10, pass: 0.08, block: 0.07, attack: 0.03, height: 0.05 },
    OH:  { attack: 0.35, pass: 0.28, serve: 0.10, dig: 0.10, block: 0.07, height: 0.10 },
    MB:  { block: 0.35, attack: 0.27, height: 0.25, serve: 0.08, dig: 0.05 },
    OPP: { attack: 0.38, block: 0.25, height: 0.15, serve: 0.10, dig: 0.07, set: 0.05 },
    L:   { pass: 0.45, dig: 0.40, serve: 0.15 },
    DS:  { dig: 0.40, pass: 0.35, serve: 0.25 }
  };

  VB.uid = () => Math.random().toString(36).slice(2, 10);

  VB.emptyStats = () => ({
    sp: 0, k: 0, e: 0, ta: 0, a: 0, sa: 0, se: 0, sva: 0,
    ra: 0, prSum: 0, re: 0, d: 0, bs: 0, ba: 0
  });
  VB.defaultRatings = () => ({ serve: 5, pass: 5, attack: 5, set: 5, block: 5, dig: 5 });

  VB.newPlayer = (o = {}) => Object.assign({
    id: VB.uid(),
    name: '',
    number: '',
    height: null,          // inches
    positions: [],         // preferred positions
    available: true,
    lock: '',              // '' | position | 'BENCH'
    ratings: VB.defaultRatings(),
    stats: VB.emptyStats()
  }, o);

  VB.defaultState = () => ({
    version: 1,
    settings: {
      level: 'hs',
      system: '5-1',
      useLibero: true,
      liberoSpot: 'LB',
      defense: 'perimeter',
      benchOverrides: {}
    },
    players: [],
    lineup: { system: '5-1', slots: {} },
    overrides: {},
    session: { log: [] }
  });

  VB.migrate = function (s) {
    const d = VB.defaultState();
    const out = Object.assign(d, s || {});
    out.settings = Object.assign(VB.defaultState().settings, (s && s.settings) || {});
    out.players = ((s && s.players) || []).map(p => {
      const np = VB.newPlayer(p);
      np.ratings = Object.assign(VB.defaultRatings(), p.ratings || {});
      np.stats = Object.assign(VB.emptyStats(), p.stats || {});
      np.positions = Array.isArray(p.positions) ? p.positions : [];
      return np;
    });
    out.lineup = Object.assign({ system: out.settings.system, slots: {} }, (s && s.lineup) || {});
    out.session = Object.assign({ log: [] }, (s && s.session) || {});
    out.overrides = (s && s.overrides) || {};
    return out;
  };

  VB.load = function () {
    try {
      const raw = localStorage.getItem(VB.STORAGE_KEY);
      return raw ? VB.migrate(JSON.parse(raw)) : VB.defaultState();
    } catch (e) {
      console.warn('Could not load saved data', e);
      return VB.defaultState();
    }
  };

  VB.save = function (state) {
    try { localStorage.setItem(VB.STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('Could not save', e); }
  };

  /* Heights: accepts 70, 70", 5'10, 5-10, 5 10, 178cm */
  VB.parseHeight = function (v) {
    if (v == null) return null;
    const s = String(v).trim().toLowerCase();
    if (!s) return null;
    let m = s.match(/^(\d+(?:\.\d+)?)\s*cm$/);
    if (m) return Math.round(parseFloat(m[1]) / 2.54);
    m = s.match(/^(\d)\s*(?:'|ft|-|\s)\s*(\d{1,2})?\s*(?:"|in)?$/);
    if (m) return parseInt(m[1], 10) * 12 + (m[2] ? parseInt(m[2], 10) : 0);
    m = s.match(/^(\d+(?:\.\d+)?)\s*(?:"|in)?$/);
    if (m) {
      const n = parseFloat(m[1]);
      if (n > 100) return Math.round(n / 2.54); // assume cm
      return Math.round(n);
    }
    return null;
  };
  VB.formatHeight = h => (h ? `${Math.floor(h / 12)}'${h % 12}"` : '–');

  VB.demoPlayers = function () {
    const mk = (number, name, height, positions, stats, ratings) => VB.newPlayer({
      number: String(number), name, height, positions,
      stats: Object.assign(VB.emptyStats(), stats),
      ratings: Object.assign(VB.defaultRatings(), ratings)
    });
    return [
      mk(3, 'Maya Chen', 69, ['S'], { sp: 60, k: 40, e: 15, ta: 120, a: 520, sa: 30, se: 18, sva: 280, ra: 20, prSum: 38, re: 2, d: 150, bs: 6, ba: 20 }, { set: 9, serve: 7, dig: 6, pass: 5, attack: 4, block: 4 }),
      mk(10, 'Ava Brooks', 71, ['OH'], { sp: 62, k: 210, e: 70, ta: 640, a: 12, sa: 25, se: 22, sva: 250, ra: 300, prSum: 630, re: 20, d: 160, bs: 8, ba: 30 }, { attack: 8, pass: 6, serve: 6, dig: 6, block: 5, set: 3 }),
      mk(7, 'Jordan Lee', 70, ['OH'], { sp: 58, k: 160, e: 60, ta: 520, a: 10, sa: 35, se: 30, sva: 260, ra: 340, prSum: 760, re: 15, d: 190, bs: 4, ba: 18 }, { attack: 7, pass: 8, serve: 7, dig: 7, block: 4, set: 3 }),
      mk(12, 'Riley Patel', 74, ['MB'], { sp: 60, k: 150, e: 45, ta: 400, a: 2, sa: 15, se: 25, sva: 200, ra: 2, prSum: 3, re: 0, d: 40, bs: 30, ba: 70 }, { block: 8, attack: 7, serve: 5, pass: 3, dig: 3, set: 2 }),
      mk(15, 'Sam Ortiz', 73, ['MB'], { sp: 55, k: 110, e: 50, ta: 360, a: 1, sa: 12, se: 20, sva: 180, d: 30, bs: 18, ba: 55 }, { block: 7, attack: 6, serve: 5, pass: 3, dig: 3, set: 2 }),
      mk(9, 'Taylor Kim', 72, ['OPP'], { sp: 58, k: 140, e: 55, ta: 430, a: 30, sa: 20, se: 18, sva: 220, ra: 30, prSum: 60, re: 3, d: 90, bs: 15, ba: 45 }, { attack: 7, block: 6, serve: 6, set: 5, pass: 4, dig: 5 }),
      mk(2, 'Morgan Diaz', 65, ['L', 'DS'], { sp: 62, a: 25, sa: 28, se: 12, sva: 240, ra: 420, prSum: 1000, re: 12, d: 300 }, { pass: 9, dig: 9, serve: 7, set: 4, attack: 2, block: 1 }),
      mk(5, 'Casey Nguyen', 66, ['DS', 'L'], { sp: 40, a: 8, sa: 22, se: 10, sva: 170, ra: 160, prSum: 360, re: 8, d: 120 }, { pass: 7, dig: 7, serve: 8, set: 3, attack: 3, block: 2 }),
      mk(14, 'Jamie Wright', 71, ['OH', 'OPP'], { sp: 30, k: 60, e: 30, ta: 210, a: 4, sa: 10, se: 12, sva: 110, ra: 90, prSum: 180, re: 9, d: 60, bs: 5, ba: 14 }, { attack: 6, pass: 5, serve: 5, dig: 5, block: 5, set: 3 }),
      mk(11, 'Alex Rivera', 70, ['S', 'OPP'], { sp: 25, k: 30, e: 12, ta: 90, a: 150, sa: 9, se: 8, sva: 90, ra: 6, prSum: 11, re: 1, d: 50, bs: 4, ba: 10 }, { set: 7, attack: 5, serve: 6, dig: 5, block: 4, pass: 4 }),
      mk(18, 'Drew Thompson', 75, ['MB'], { sp: 20, k: 35, e: 20, ta: 120, sa: 4, se: 9, sva: 60, d: 8, bs: 8, ba: 20 }, { block: 6, attack: 5, serve: 4, pass: 2, dig: 2, set: 2 }),
      mk(4, 'Quinn Harper', 64, ['DS'], { sp: 25, a: 3, sa: 14, se: 4, sva: 100, ra: 80, prSum: 170, re: 5, d: 70 }, { pass: 7, dig: 7, serve: 8, set: 3, attack: 2, block: 1 })
    ];
  };
})(window.VB);
