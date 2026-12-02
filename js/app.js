/* Volleyball Lineup Lab — UI */
(function () {
  'use strict';
  const VB = window.VB;

  let state = VB.load();
  let computed = VB.computeAll(state);
  const ui = { tab: 'roster', selectedPid: null, rotation: 1, scenario: 'receive', showAll: false, editingId: null };

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = id => state.players.find(p => p.id === id);
  const label = p => p ? `#${p.number || '?'} ${p.name}` : '—';
  const fmtHit = v => v == null ? '–' : (v < 0 ? '-' : '') + Math.abs(v).toFixed(3).replace(/^0/, '');
  const fmtPct = v => v == null ? '–' : Math.round(v * 100) + '%';
  const fmt2 = v => v == null ? '–' : v.toFixed(2);
  const hue = v => Math.round(VB.clamp(v) * 1.25);

  function pill(v, title) {
    if (v == null || isNaN(v)) return '<span class="pill na">–</span>';
    return `<span class="pill" style="--h:${hue(v)}" title="${esc(title || '')}">${Math.round(v)}</span>`;
  }
  const confText = w => w ? `Stats ${Math.round(w * 100)}% · coach rating ${100 - Math.round(w * 100)}%` : 'Coach rating only (no stats yet)';
  const posTag = pos => `<span class="tag pos-${pos}">${pos}</span>`;

  function cleanLineup() {
    const ids = new Set(state.players.map(p => p.id));
    for (const k of Object.keys(state.lineup.slots)) if (!ids.has(state.lineup.slots[k])) delete state.lineup.slots[k];
    if (state.lineup.system !== state.settings.system) state.lineup = { system: state.settings.system, slots: {} };
  }
  function commit() {
    cleanLineup();
    VB.save(state);
    computed = VB.computeAll(state);
  }
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const sortedPlayers = (list = state.players) => list.slice().sort((a, b) => (parseInt(a.number, 10) || 999) - (parseInt(b.number, 10) || 999) || a.name.localeCompare(b.name));

  /* ---------- tabs ---------- */
  function setTab(tab) {
    if (!$('#tab-' + tab)) tab = 'roster';
    ui.tab = tab;
    $$('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.tab-panel').forEach(p => { p.hidden = p.id !== 'tab-' + tab; });
    render();
    if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  }
  function render() {
    ({ roster: renderRoster, tracker: renderTracker, lineup: renderLineup, rotations: renderRotations, guide: renderGuide })[ui.tab]();
  }

  /* =========================================================
     ROSTER
     ========================================================= */
  function renderRoster() {
    const root = $('#tab-roster');
    const toolbar = `
      <div class="toolbar">
        <button class="btn primary" data-act="add-player">+ Add player</button>
        <button class="btn" data-act="demo">Load demo team</button>
        <span class="spacer"></span>
        <button class="btn" data-act="import-csv" title="Import stats from a CSV (MaxPreps, Hudl, spreadsheet…)">Import CSV</button>
        <button class="btn" data-act="export-csv">Export CSV</button>
        <button class="btn" data-act="template">CSV template</button>
        <button class="btn" data-act="backup" title="Save everything to a file">Backup</button>
        <button class="btn" data-act="restore">Restore</button>
        <button class="btn danger" data-act="clear">Clear all</button>
      </div>`;
    if (!state.players.length) {
      root.innerHTML = `<div class="card">${toolbar}</div>
        <div class="card empty"><div class="big">🏐</div><h2>No players yet</h2>
        <p class="muted">Add your roster one player at a time, import a CSV of season stats, or load the demo team to see how everything works.</p>
        <div class="toolbar" style="justify-content:center"><button class="btn primary" data-act="add-player">+ Add player</button><button class="btn" data-act="demo">Load demo team</button></div></div>`;
      return;
    }
    const rows = sortedPlayers().map(p => {
      const c = computed.byId[p.id], d = c.derived;
      const best = VB.bestPositions(c)[0];
      return `<tr class="${p.available ? '' : 'unavail'}">
        <td><input type="checkbox" data-act="avail" data-id="${p.id}" ${p.available ? 'checked' : ''} title="Available to play"></td>
        <td class="num"><b>${esc(p.number)}</b></td>
        <td><strong>${esc(p.name)}</strong>${p.lock ? ` <span class="tag" title="Locked">🔒 ${esc(p.lock)}</span>` : ''}</td>
        <td>${VB.formatHeight(p.height)}</td>
        <td>${p.positions.map(posTag).join(' ') || '<span class="muted">–</span>'}</td>
        <td class="num">${fmtHit(d.hitPct)}</td>
        <td class="num">${fmt2(d.passAvg)}</td>
        <td class="num">${fmtPct(d.serveIn)}</td>
        ${VB.SKILLS.map(s => `<td>${pill(c.skills[s], confText(c.conf[s]))}</td>`).join('')}
        <td>${posTag(best.pos)} ${Math.round(best.fit)}</td>
        <td class="actions"><button class="btn sm" data-act="edit" data-id="${p.id}">Edit</button> <button class="btn sm ghost danger" data-act="del" data-id="${p.id}" title="Delete player">✕</button></td>
      </tr>`;
    }).join('');
    const avail = state.players.filter(p => p.available).length;
    root.innerHTML = `
      <div class="card">${toolbar}</div>
      <div class="card">
        <div class="row"><h2 style="margin:0">Roster</h2><span class="muted">${state.players.length} players · ${avail} available</span>
          <span class="spacer"></span>
          <label class="inline">Competition level
            <select data-act="setting" data-k="level">${Object.entries(VB.LEVELS).map(([k, v]) => `<option value="${k}" ${state.settings.level === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
          </label>
        </div>
        <p class="muted small">Skill scores are 0–100. They blend season stats with your 1–10 coach ratings, and stats count for more as a player gets more attempts. Hover over a score to see the mix.</p>
        <div class="table-wrap"><table class="data">
          <thead><tr><th title="Available">✓</th><th class="num">#</th><th>Name</th><th>Ht</th><th>Pref</th>
            <th class="num" title="Hitting %">Hit%</th><th class="num" title="Pass rating 0–3">Pass</th><th class="num" title="Serve in %">Srv%</th>
            ${VB.SKILLS.map(s => `<th>${VB.SKILL_NAMES[s].split(' ')[0]}</th>`).join('')}<th>Best fit</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>`;
  }

  /* ---------- player dialog ---------- */
  function openPlayer(id) {
    ui.editingId = id || null;
    const p = id ? P(id) : VB.newPlayer();
    const s = p.stats;
    const passAvg = s.ra ? (s.prSum / s.ra).toFixed(2) : '';
    $('#player-form').innerHTML = `
      <h2>${id ? 'Edit player' : 'Add player'}</h2>
      <div class="form-grid">
        <label>Name<input type="text" name="name" value="${esc(p.name)}" required autofocus></label>
        <label>Jersey #<input type="text" name="number" value="${esc(p.number)}" maxlength="3"></label>
        <label>Height <span class="muted">(5'10, 70 or 178cm)</span><input type="text" name="height" value="${p.height ? VB.formatHeight(p.height) : ''}"></label>
        <label>Lock / bench
          <select name="lock">
            <option value="">Let the optimizer decide</option>
            ${['S', 'OH', 'MB', 'OPP', 'L'].map(x => `<option value="${x}" ${p.lock === x ? 'selected' : ''}>Always play ${VB.POS_NAMES[x]}</option>`).join('')}
            <option value="BENCH" ${p.lock === 'BENCH' ? 'selected' : ''}>Keep on bench</option>
          </select></label>
      </div>
      <h3>Preferred positions</h3>
      <div class="checks">
        ${VB.POSITIONS.map(x => `<label><input type="checkbox" name="positions" value="${x}" ${p.positions.includes(x) ? 'checked' : ''}> ${VB.POS_NAMES[x]}</label>`).join('')}
        <label><input type="checkbox" name="available" ${p.available ? 'checked' : ''}> Available to play</label>
      </div>
      <h3>Coach ratings (1–10)</h3>
      ${VB.SKILLS.map(k => `<div class="rating-row"><span>${VB.SKILL_NAMES[k]}</span>
        <input type="range" min="1" max="10" step="1" name="r_${k}" value="${p.ratings[k]}" oninput="this.nextElementSibling.value=this.value">
        <output>${p.ratings[k]}</output></div>`).join('')}
      <h3>Season stats</h3>
      <div class="form-grid">
        ${VB.STAT_FIELDS.map(f => `<label>${f.label} (${f.short})<input type="number" min="0" step="1" name="s_${f.key}" value="${s[f.key] || 0}"></label>`).join('')}
        <label>Pass rating avg (0–3)<input type="number" min="0" max="3" step="0.01" name="passAvg" value="${passAvg}"></label>
      </div>
      <p class="muted small">Pass rating: 3 = perfect pass, 2 = good, 1 = poor, 0 = error or aced. Hitting % = (kills − errors) ÷ attempts.</p>
      <div class="dialog-actions">
        <button class="btn" value="cancel" formnovalidate>Cancel</button>
        <button class="btn primary" value="save">${id ? 'Save changes' : 'Add player'}</button>
      </div>`;
    $('#player-dialog').returnValue = '';
    $('#player-dialog').showModal();
  }

  function savePlayerForm() {
    const form = $('#player-form');
    const f = new FormData(form);
    const id = ui.editingId;
    const p = id ? P(id) : VB.newPlayer();
    p.name = String(f.get('name') || '').trim() || 'Unnamed';
    p.number = String(f.get('number') || '').trim();
    p.height = VB.parseHeight(f.get('height'));
    p.positions = f.getAll('positions');
    p.available = !!f.get('available');
    p.lock = f.get('lock') || '';
    VB.SKILLS.forEach(k => { p.ratings[k] = +f.get('r_' + k) || 5; });
    VB.STAT_FIELDS.forEach(sf => { p.stats[sf.key] = Math.max(0, Math.round(+f.get('s_' + sf.key) || 0)); });
    const pa = parseFloat(f.get('passAvg'));
    p.stats.prSum = isNaN(pa) ? 0 : Math.min(3, Math.max(0, pa)) * p.stats.ra;
    if (!id) state.players.push(p);
    commit();
    render();
    toast(id ? 'Player updated' : 'Player added');
  }

  /* ---------- CSV ---------- */
  const CSV_COLS = [
    ['number', ['number', 'no', 'jersey', 'num', '#']],
    ['name', ['name', 'player', 'athlete', 'player_name']],
    ['height', ['height', 'ht']],
    ['positions', ['positions', 'position', 'pos']],
    ['available', ['available', 'active']],
    ['sp', ['sets_played', 'sp', 'sets']],
    ['k', ['kills', 'k']],
    ['e', ['attack_errors', 'e', 'errors', 'att_errors', 'hitting_errors']],
    ['ta', ['attack_attempts', 'ta', 'total_attempts', 'att', 'attempts']],
    ['a', ['assists', 'a', 'ast']],
    ['sa', ['aces', 'sa', 'service_aces']],
    ['se', ['serve_errors', 'se', 'service_errors']],
    ['sva', ['serve_attempts', 'sva', 'serves', 'service_attempts', 'total_serves']],
    ['ra', ['reception_attempts', 'ra', 'receptions', 'passes', 'serve_receive_attempts']],
    ['passAvg', ['pass_avg', 'pass_rating', 'pr', 'pass', 'passing_avg']],
    ['re', ['reception_errors', 're', 'rec_errors', 'receive_errors']],
    ['d', ['digs', 'd', 'dig']],
    ['bs', ['block_solos', 'bs', 'solo_blocks', 'blocks_solo']],
    ['ba', ['block_assists', 'ba', 'blocks_assist']],
    ...VB.SKILLS.map(k => ['r_' + k, ['rate_' + k, 'rating_' + k]])
  ];
  const norm = h => String(h).trim().toLowerCase().replace(/[^a-z0-9#]+/g, '_').replace(/^_|_$/g, '');

  function parseCSV(text) {
    const rows = [];
    let row = [], fld = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { fld += '"'; i++; } else q = false; }
        else fld += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(fld); fld = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(fld); rows.push(row); row = []; fld = '';
      } else fld += c;
    }
    if (fld !== '' || row.length) { row.push(fld); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  }
  const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

  function exportCSV(template) {
    const header = CSV_COLS.map(c => c[1][0]);
    const lines = [header.join(',')];
    const list = template ? [VB.newPlayer({ number: '10', name: 'Sample Player', height: 70, positions: ['OH'] })] : sortedPlayers();
    for (const p of list) {
      const s = p.stats;
      const vals = CSV_COLS.map(([k]) => {
        if (k === 'number') return p.number;
        if (k === 'name') return p.name;
        if (k === 'height') return p.height || '';
        if (k === 'positions') return p.positions.join('/');
        if (k === 'available') return p.available ? 'yes' : 'no';
        if (k === 'passAvg') return s.ra ? (s.prSum / s.ra).toFixed(2) : '';
        if (k.startsWith('r_')) return p.ratings[k.slice(2)];
        return s[k] || 0;
      });
      lines.push(vals.map(csvCell).join(','));
    }
    download(template ? 'volleyball-roster-template.csv' : 'volleyball-roster.csv', lines.join('\n'), 'text/csv');
  }

  function importCSV(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) { toast('No rows found in that CSV'); return; }
    const header = rows[0].map(norm);
    const idx = {};
    for (const [key, aliases] of CSV_COLS) {
      const i = header.findIndex(h => aliases.includes(h));
      if (i >= 0) idx[key] = i;
    }
    if (idx.name == null) { toast('CSV needs a "name" column'); return; }
    let added = 0, updated = 0;
    for (const r of rows.slice(1)) {
      const get = k => idx[k] == null ? undefined : String(r[idx[k]] ?? '').trim();
      const name = get('name');
      if (!name) continue;
      const number = get('number') || '';
      let p = state.players.find(x => x.name.toLowerCase() === name.toLowerCase() && (!number || !x.number || x.number === number));
      const isNew = !p;
      if (isNew) p = VB.newPlayer({ name, number });
      if (number) p.number = number;
      if (get('height')) p.height = VB.parseHeight(get('height'));
      if (get('positions')) p.positions = get('positions').toUpperCase().split(/[\/;|, ]+/).map(x => x === 'RS' ? 'OPP' : x === 'MH' ? 'MB' : x).filter(x => VB.POSITIONS.includes(x));
      if (get('available')) p.available = !/^(no|n|false|0)$/i.test(get('available'));
      for (const sf of VB.STAT_FIELDS) { const v = get(sf.key); if (v !== undefined && v !== '') p.stats[sf.key] = Math.max(0, parseFloat(v) || 0); }
      const pa = get('passAvg');
      if (pa !== undefined && pa !== '') p.stats.prSum = Math.min(3, Math.max(0, parseFloat(pa) || 0)) * p.stats.ra;
      for (const k of VB.SKILLS) { const v = get('r_' + k); if (v) p.ratings[k] = Math.min(10, Math.max(1, Math.round(parseFloat(v) || 5))); }
      if (isNew) { state.players.push(p); added++; } else updated++;
    }
    commit(); render();
    toast(`Imported: ${added} added, ${updated} updated`);
  }

  /* =========================================================
     LIVE STAT TRACKER
     ========================================================= */
  const ACTIONS = [
    { group: 'Serve', items: [
      { label: 'Ace', ch: { sva: 1, sa: 1 }, cls: 'good' },
      { label: 'Serve in', ch: { sva: 1 } },
      { label: 'Serve error', ch: { sva: 1, se: 1 }, cls: 'bad' }] },
    { group: 'Attack', items: [
      { label: 'Kill', ch: { ta: 1, k: 1 }, cls: 'good' },
      { label: 'Attack (in play)', ch: { ta: 1 } },
      { label: 'Attack error', ch: { ta: 1, e: 1 }, cls: 'bad' }] },
    { group: 'Serve receive — pass grade', items: [
      { label: '3 · Perfect', ch: { ra: 1, prSum: 3 }, cls: 'good' },
      { label: '2 · Good', ch: { ra: 1, prSum: 2 } },
      { label: '1 · Poor', ch: { ra: 1, prSum: 1 } },
      { label: '0 · Aced / error', ch: { ra: 1, re: 1 }, cls: 'bad' }] },
    { group: 'Defense & blocking', items: [
      { label: 'Dig', ch: { d: 1 }, cls: 'good' },
      { label: 'Solo block', ch: { bs: 1 }, cls: 'good' },
      { label: 'Block assist', ch: { ba: 1 } }] },
    { group: 'Setting', items: [
      { label: 'Assist', ch: { a: 1 }, cls: 'good' }] }
  ];

  function renderTracker() {
    const root = $('#tab-tracker');
    const players = sortedPlayers(state.players.filter(p => p.available));
    if (!players.length) {
      root.innerHTML = `<div class="card empty"><div class="big">📋</div><h2>Add players first</h2><p class="muted">Add players on the Roster tab, then come back here to track stats during a match.</p></div>`;
      return;
    }
    const sel = ui.selectedPid && P(ui.selectedPid) ? ui.selectedPid : null;
    const log = state.session.log;
    // Box score for this session
    const box = {};
    let setsEnded = 0;
    for (const e of log) {
      if (e.type === 'endset') { setsEnded++; continue; }
      const b = box[e.pid] || (box[e.pid] = VB.emptyStats());
      for (const k in e.ch) b[k] += e.ch[k];
    }
    const boxRows = Object.entries(box).map(([pid, s]) => {
      const p = P(pid); if (!p) return '';
      return `<tr><td>${esc(label(p))}</td><td class="num">${s.k}</td><td class="num">${s.e}</td><td class="num">${s.ta}</td><td class="num">${s.ta ? fmtHit((s.k - s.e) / s.ta) : '–'}</td>
        <td class="num">${s.a}</td><td class="num">${s.sa}</td><td class="num">${s.se}</td><td class="num">${s.ra ? fmt2(s.prSum / s.ra) : '–'}</td><td class="num">${s.d}</td><td class="num">${s.bs + s.ba * 0.5}</td></tr>`;
    }).join('');
    const recent = log.slice(-12).reverse().map(e => e.type === 'endset'
      ? `<li><b>— End of set —</b> +1 set played for ${e.pids.length} players</li>`
      : `<li><b>${esc(label(P(e.pid)))}</b>: ${esc(e.label)}</li>`).join('');

    root.innerHTML = `
      <div class="card">
        <div class="row"><h2 style="margin:0">Live stat tracker</h2><span class="muted small">Tap a player, then tap what happened. Every tap adds to their season totals.</span>
          <span class="spacer"></span>
          <button class="btn" data-act="undo" ${log.length ? '' : 'disabled'}>↶ Undo</button>
          <button class="btn navy" data-act="endset" ${log.length ? '' : 'disabled'} title="Adds 1 set played to every player with a stat this set">End set</button>
          <button class="btn" data-act="new-session" ${log.length ? '' : 'disabled'}>New match</button>
        </div>
      </div>
      <div class="tracker">
        <div class="card"><h3 style="margin-top:0">Players</h3>
          <div class="player-grid">${players.map(p => `<button class="pbtn ${sel === p.id ? 'on' : ''}" data-act="track-player" data-id="${p.id}"><b>#${esc(p.number || '?')}</b><span>${esc(p.name)}</span></button>`).join('')}</div>
        </div>
        <div class="card">
          <h3 style="margin-top:0">${sel ? 'Recording for <span style="color:var(--accent-dark)">' + esc(label(P(sel))) + '</span>' : 'Select a player'}</h3>
          ${ACTIONS.map((g, gi) => `<div class="action-group"><h4>${g.group}</h4>${g.items.map((a, ai) => `<button class="abtn ${a.cls || ''}" data-act="track" data-g="${gi}" data-a="${ai}" ${sel ? '' : 'disabled'}>${a.label}</button>`).join('')}</div>`).join('')}
        </div>
      </div>
      <div class="grid2">
        <div class="card"><h2>This match <span class="muted small">(${setsEnded} set${setsEnded === 1 ? '' : 's'} ended)</span></h2>
          ${boxRows ? `<div class="table-wrap"><table class="data"><thead><tr><th>Player</th><th class="num">K</th><th class="num">E</th><th class="num">TA</th><th class="num">Hit%</th><th class="num">A</th><th class="num">SA</th><th class="num">SE</th><th class="num">Pass</th><th class="num">D</th><th class="num">Blk</th></tr></thead><tbody>${boxRows}</tbody></table></div>` : '<p class="muted">No stats recorded yet this match.</p>'}
        </div>
        <div class="card"><h2>Recent</h2>${recent ? `<ul class="log">${recent}</ul>` : '<p class="muted">Nothing yet.</p>'}</div>
      </div>`;
  }

  function applyChanges(pid, ch, sign) {
    const p = P(pid);
    if (!p) return;
    for (const k in ch) p.stats[k] = Math.max(0, (p.stats[k] || 0) + sign * ch[k]);
  }
  function setPidsSinceLastEnd() {
    const pids = new Set();
    for (let i = state.session.log.length - 1; i >= 0; i--) {
      const e = state.session.log[i];
      if (e.type === 'endset') break;
      pids.add(e.pid);
    }
    return Array.from(pids);
  }

  /* =========================================================
     LINEUP BUILDER
     ========================================================= */
  function renderLineup() {
    const root = $('#tab-lineup');
    const s = state.settings;
    const sys = VB.SYSTEMS[s.system];
    const avail = state.players.filter(p => p.available);
    const slots = VB.activeSlots(state);
    const L = state.lineup.slots;

    const controls = `
      <div class="card controls">
        <div class="row">
          <label class="inline">System
            <select data-act="setting" data-k="system">${Object.entries(VB.SYSTEMS).map(([k, v]) => `<option value="${k}" ${s.system === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
          <label class="inline">Level
            <select data-act="setting" data-k="level">${Object.entries(VB.LEVELS).map(([k, v]) => `<option value="${k}" ${s.level === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
          <label class="inline"><input type="checkbox" data-act="setting" data-k="useLibero" ${s.useLibero ? 'checked' : ''}> Use a libero</label>
          <span class="spacer"></span>
          <button class="btn primary" data-act="build" ${avail.length ? '' : 'disabled'}>⚡ Build best lineup</button>
        </div>
        <p class="muted small" style="margin:8px 0 0">${esc(sys.desc)}</p>
      </div>`;

    if (avail.length < 6) {
      root.innerHTML = controls + `<div class="card empty"><div class="big">🧩</div><h2>Need at least 6 available players</h2><p class="muted">You have ${avail.length}. Add players on the Roster tab or load the demo team.</p></div>`;
      return;
    }

    const slotCards = slots.map(sl => {
      const pid = L[sl.key];
      const opts = avail.map(p => ({ p, fit: VB.slotFit(computed.byId[p.id], sl.type) })).sort((a, b) => b.fit - a.fit);
      const cur = pid ? computed.byId[pid] : null;
      const fit = cur ? VB.slotFit(cur, sl.type) : null;
      const bt = VB.baseType(sl.type);
      const reasons = cur ? VB.fitBreakdown(cur, bt).slice(0, 3).map(r => `${VB.SKILL_NAMES[r.skill]} ${Math.round(r.score)}`).join(' · ') : '';
      return `<div class="slot" style="--c:${VB.ROLE_COLORS[bt]}">
        <div class="slot-label">${esc(sl.label)}</div>
        <select data-act="slot" data-slot="${sl.key}">
          <option value="">— choose —</option>
          ${opts.map(o => `<option value="${o.p.id}" ${o.p.id === pid ? 'selected' : ''}>${esc(label(o.p))} · ${Math.round(o.fit)}</option>`).join('')}
        </select>
        ${cur ? `<div class="row" style="gap:8px"><div class="bar" style="flex:1"><i style="width:${fit}%;--h:${hue(fit)}"></i></div><b>${Math.round(fit)}</b></div>
          <div class="reasons">Top skills: ${reasons}</div>` : '<div class="reasons">Empty</div>'}
      </div>`;
    }).join('');

    const used = new Set(Object.values(L));
    const bench = sortedPlayers(avail.filter(p => !used.has(p.id))).map(p => {
      const b = VB.bestPositions(computed.byId[p.id])[0];
      return `<span class="chip">${esc(label(p))} · best ${b.pos} ${Math.round(b.fit)}</span>`;
    }).join('') || '<span class="muted">Everyone available is in the lineup.</span>';

    const total = slots.reduce((t, sl) => t + (L[sl.key] ? VB.slotFit(computed.byId[L[sl.key]], sl.type) : 0), 0) / slots.length;

    // Rotation order & strength
    let rotHtml = '';
    if (VB.lineupComplete(state)) {
      const rs = VB.rotationStrength(state, computed);
      const weakest = rs.reduce((a, b) => (b.total < a.total ? b : a));
      const E1 = VB.rotationEntries(state, 1);
      const cell = pos => {
        const e = E1.find(x => x.pos === pos);
        const p = P(e.replaced || e.pid);
        const lib = e.replaced ? `<br><span class="muted small">libero ${esc(label(P(e.pid)))} plays back row</span>` : '';
        return `<div><b>${pos}</b> · ${posTag(e.replaced ? 'MB' : e.role)} ${esc(label(p))}${lib}</div>`;
      };
      const swapBtns = (s.system === '5-1' ? [] : [['S1', 'S2', 'Swap setters']]).concat([['OH1', 'OH2', 'Swap outsides'], ['MB1', 'MB2', 'Swap middles']]);
      rotHtml = `
        <div class="card">
          <h2>Rotation order</h2>
          <div class="grid2" style="grid-template-columns: minmax(260px, 420px) 1fr">
            <div>
              <p class="muted small" style="margin-top:0">Starting positions in Rotation 1 (${s.system === '5-1' ? 'setter' : 'setter 1'} serving from position 1). Players rotate clockwise each time you win the serve back.</p>
              <div class="order-ring">
                <div class="net">NET</div>
                ${cell(4)}${cell(3)}${cell(2)}${cell(5)}${cell(6)}${cell(1)}
              </div>
              <div class="toolbar" style="margin-top:10px">
                ${swapBtns.map(([a, b, t]) => `<button class="btn sm" data-act="swap" data-a="${a}" data-b="${b}">${t}</button>`).join('')}
                <button class="btn sm navy" data-act="suggest">Suggest best order</button>
              </div>
            </div>
            <div>
              <div class="table-wrap"><table class="data strength">
                <thead><tr><th>Rotation</th><th>Front-row attack</th><th>Passing</th><th>Server</th><th>Overall</th></tr></thead>
                <tbody>${rs.map(x => `<tr ${x === weakest ? 'style="background:#fff7ed"' : ''}>
                  <td><a href="#rotations" data-act="goto-rot" data-r="${x.r}">${VB.rotationLabel(state, x.r)}</a>${x === weakest ? ' <span class="tag" title="Lowest overall">weakest</span>' : ''}</td>
                  <td><span class="bar"><i style="width:${x.attack}%;--h:${hue(x.attack)}"></i></span>${Math.round(x.attack)} <span class="muted small">(${x.hitters} hitters)</span></td>
                  <td><span class="bar"><i style="width:${x.pass}%;--h:${hue(x.pass)}"></i></span>${Math.round(x.pass)}</td>
                  <td class="small">${esc(label(P(x.serverPid)))}</td>
                  <td><b>${Math.round(x.total)}</b></td></tr>`).join('')}</tbody>
              </table></div>
              <p class="muted small">Overall = 40% front-row attack + 35% passing + 15% serving + 10% blocking. The weakest rotation is where opponents will try to score; you can start the set in a different rotation to give it less time on the court.</p>
            </div>
          </div>
          <div class="toolbar"><button class="btn primary" data-act="goto" data-tab="rotations">See rotations on the court →</button></div>
        </div>`;
    } else {
      rotHtml = `<div class="card callout">Fill every spot (or click <b>Build best lineup</b>) to see the rotation order and the strength of each rotation.</div>`;
    }

    // Fit matrix
    const matrix = `
      <div class="card">
        <h2>Position fit for every player</h2>
        <p class="muted small">How well each player fits each position (0–100). You can lock a player to a position or keep them on the bench, and the optimizer will plan around it.</p>
        <div class="table-wrap"><table class="data">
          <thead><tr><th>Player</th>${VB.POSITIONS.map(x => `<th title="${VB.POS_NAMES[x]}">${x}</th>`).join('')}<th>Lock</th></tr></thead>
          <tbody>${sortedPlayers(avail).map(p => {
            const c = computed.byId[p.id];
            const best = VB.bestPositions(c)[0].pos;
            return `<tr><td>${esc(label(p))}</td>${VB.POSITIONS.map(x => `<td>${pill(c.fits[x], VB.fitBreakdown(c, x).map(r => `${VB.SKILL_NAMES[r.skill]} ${Math.round(r.score)} × ${r.weight}`).join('\n'))}${x === best ? ' ★' : ''}</td>`).join('')}
              <td><select data-act="lock" data-id="${p.id}"><option value="">Auto</option>${['S', 'OH', 'MB', 'OPP', 'L'].map(x => `<option value="${x}" ${p.lock === x ? 'selected' : ''}>${x}</option>`).join('')}<option value="BENCH" ${p.lock === 'BENCH' ? 'selected' : ''}>Bench</option></select></td></tr>`;
          }).join('')}</tbody>
        </table></div>
      </div>`;

    // Benchmarks
    const bench2 = VB.getBench(state);
    const benchHtml = `
      <details class="card">
        <summary><b>Scoring settings: stat ranges for ${esc(VB.LEVELS[s.level].label)}</b></summary>
        <p class="muted small">A stat at or below <i>Low</i> scores 0, and at or above <i>High</i> it scores 100. The defaults are typical ranges for this level. Change them to fit your league.</p>
        <table class="data compact" style="max-width:640px"><thead><tr><th>Stat</th><th>Low</th><th>High</th></tr></thead><tbody>
          ${Object.entries(bench2).map(([k, v]) => `<tr><td>${esc(VB.BENCH_LABELS[k])}</td>
            <td><input type="number" step="0.01" data-act="bench" data-k="${k}" data-i="0" value="${v[0]}" style="width:90px"></td>
            <td><input type="number" step="0.01" data-act="bench" data-k="${k}" data-i="1" value="${v[1]}" style="width:90px"></td></tr>`).join('')}
        </tbody></table>
        <button class="btn sm" data-act="bench-reset" style="margin-top:8px">Reset to defaults</button>
      </details>`;

    root.innerHTML = controls + `
      <div class="card">
        <div class="row"><h2 style="margin:0">Starting lineup</h2><span class="muted">Average fit <b>${Math.round(total)}</b></span></div>
        <div class="slot-grid" style="margin-top:12px">${slotCards}</div>
        <h3>Bench</h3><div class="bench">${bench}</div>
      </div>` + rotHtml + matrix + benchHtml;
  }

  /* =========================================================
     ROTATIONS
     ========================================================= */
  const overrideKey = r => `${state.settings.system}|${ui.scenario}|${ui.scenario.startsWith('def') ? state.settings.defense : ''}|${r}`;

  function scenarioData(r) {
    const data = VB.computeScenario(state, r, ui.scenario);
    if (!data) return null;
    const ov = state.overrides[overrideKey(r)] || {};
    let custom = false;
    for (const pid in ov) if (data.pos[pid]) { data.pos[pid] = Object.assign({}, ov[pid]); custom = true; }
    data.custom = custom;
    data.violations = data.checkOverlap ? VB.checkOverlap(data.entries, data.pos, data.excludePos1) : [];
    return data;
  }
  const roleName = r => ({ S: 'Setter', OH: 'Outside', MB: 'Middle', OPP: 'Opposite', L: 'Libero', DS: 'Def. specialist' }[r] || r);

  function violationText(v) {
    const a = P(v.a.pid), b = P(v.b.pid);
    return v.type === 'lateral'
      ? `${esc(label(a))} (P${v.a.pos}) must be to the <b>left</b> of ${esc(label(b))} (P${v.b.pos})`
      : `${esc(label(a))} (P${v.a.pos}) must be <b>closer to the net</b> than ${esc(label(b))} (P${v.b.pos})`;
  }

  function notesFor(data) {
    const E = data.entries;
    const n = [];
    if (data.scenario === 'receive') {
      const passers = (data.passers || []).map(pid => esc(label(P(pid))));
      n.push(`<b>Passers:</b> ${passers.join(', ')}`);
      const s = E.find(e => e.role === 'S');
      if (s) n.push(s.front
        ? `<b>Setter</b> ${esc(label(P(s.pid)))} is in the front row, so they start at the net, set from there and can attack the second ball.`
        : `<b>Setter</b> ${esc(label(P(s.pid)))} hides from the passers, then runs to the target (orange arrow) as soon as the ball is served.`);
      const hiders = E.filter(e => !e.front && !(data.passers || []).includes(e.pid) && e.role !== 'S');
      if (hiders.length) n.push(`<b>Not passing:</b> ${hiders.map(e => esc(label(P(e.pid)))).join(', ')}. They stay out of the passing lanes and switch after the serve.`);
      n.push(`Front-row hitters who aren't passing wait at the net, then open up to approach.`);
    } else if (data.scenario === 'serve') {
      const sv = E.find(e => e.pos === 1);
      n.push(`<b>Server:</b> ${esc(label(P(sv.pid)))}`);
      if (sv.servingMB) n.push(`A middle serves in this rotation. The libero comes back in for them after the rally. Under NFHS/NCAA rules, the libero may instead serve in one rotation.`);
      const sw = E.map(e => `${esc(label(P(e.pid)))} → ${VB.SPOT_NAMES[data.spots[e.pid]]}`);
      n.push(`<b>After the serve, switch to:</b><br>${sw.join('<br>')}`);
    } else {
      const sys = VB.DEFENSE_SYSTEMS[state.settings.defense];
      n.push(`<b>${esc(sys.label)}:</b> ${esc(sys.desc)}`);
      const dir = data.scenario.slice(4);
      const blockSpots = dir === 'oppOH' ? ['RF', 'MF'] : dir === 'oppRS' ? ['LF', 'MF'] : ['MF'];
      const blockers = E.filter(e => blockSpots.includes(data.spots[e.pid])).map(e => esc(label(P(e.pid))));
      n.push(`<b>Block:</b> ${blockers.join(' + ')}`);
      n.push(`Dashed circles show the base positions players start from while the opponent is setting. Arrows show where to move once you can tell who is attacking.`);
    }
    return n;
  }

  function renderRotations() {
    const root = $('#tab-rotations');
    if (!VB.lineupComplete(state)) {
      root.innerHTML = `<div class="card empty"><div class="big">🔄</div><h2>Build your lineup first</h2>
        <p class="muted">Rotations need a full starting six. Go to the Lineup Builder and click <b>Build best lineup</b>.</p>
        <button class="btn primary" data-act="goto" data-tab="lineup">Go to Lineup Builder</button></div>`;
      return;
    }
    const s = state.settings;
    const isDef = ui.scenario.startsWith('def');
    const controls = `
      <div class="card controls">
        <div class="seg-group">${Object.entries(VB.SCENARIOS).map(([k, v]) => `<button class="seg ${ui.scenario === k ? 'on' : ''}" data-act="scen" data-v="${k}">${v.label}</button>`).join('')}</div>
        <div class="row" style="margin-top:10px">
          <div class="seg-group">
            ${[1, 2, 3, 4, 5, 6].map(r => `<button class="seg ${!ui.showAll && ui.rotation === r ? 'on' : ''}" data-act="rot" data-v="${r}">${VB.rotationLabel(state, r)}</button>`).join('')}
            <button class="seg ${ui.showAll ? 'on' : ''}" data-act="showall">All 6</button>
          </div>
          <span class="spacer"></span>
          ${isDef ? `<label class="inline">Defense <select data-act="setting" data-k="defense">${Object.entries(VB.DEFENSE_SYSTEMS).map(([k, v]) => `<option value="${k}" ${s.defense === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>` : ''}
          ${s.useLibero && state.lineup.slots.L ? `<label class="inline">Libero plays <select data-act="setting" data-k="liberoSpot"><option value="LB" ${s.liberoSpot === 'LB' ? 'selected' : ''}>Left back</option><option value="MBk" ${s.liberoSpot === 'MBk' ? 'selected' : ''}>Middle back</option></select></label>` : ''}
          <button class="btn" data-act="print">🖨 Print all 6</button>
        </div>
        <p class="muted small" style="margin:8px 0 0">${esc(VB.SCENARIOS[ui.scenario].desc)}</p>
      </div>`;

    const legend = `<div class="legend">${['S', 'OH', 'MB', 'OPP', 'L', 'DS'].map(r => `<span><span class="dot" style="background:${VB.ROLE_COLORS[r]}"></span>${roleName(r)}</span>`).join('')}<span>◌ dashed = base position</span></div>`;

    if (ui.showAll) {
      const figs = [1, 2, 3, 4, 5, 6].map(r => {
        const d = scenarioData(r);
        const bad = new Set(d.violations.flatMap(v => [v.a.pid, v.b.pid]));
        const legal = d.checkOverlap ? (d.violations.length ? '<span style="color:var(--bad)">✕ overlap</span>' : '<span style="color:var(--good)">✓ legal</span>') : '';
        return `<figure><figcaption><a href="#" data-act="rot" data-v="${r}">${VB.rotationLabel(state, r)}</a>${legal}</figcaption>${VB.renderCourt(d, state, { small: true, highlight: bad, title: VB.rotationLabel(state, r) })}</figure>`;
      }).join('');
      root.innerHTML = controls + `<div class="card"><h2 class="print-title">${esc(VB.SCENARIOS[ui.scenario].label)}${isDef ? ' — ' + esc(VB.DEFENSE_SYSTEMS[s.defense].label) : ''} · ${esc(VB.SYSTEMS[s.system].label)}</h2><div class="six-grid">${figs}</div>${legend}</div>`;
      return;
    }

    const r = ui.rotation;
    const d = scenarioData(r);
    const bad = new Set(d.violations.flatMap(v => [v.a.pid, v.b.pid]));
    const legal = d.checkOverlap
      ? (d.violations.length
        ? `<div class="legal no">✕ Overlap violation${d.violations.length > 1 ? 's' : ''}<ul style="margin:6px 0 0;font-weight:500">${d.violations.map(v => `<li>${violationText(v)}</li>`).join('')}</ul></div>`
        : `<div class="legal ok">✓ Legal formation: no overlap${d.excludePos1 ? ' (the server is exempt)' : ''}</div>`)
      : '';
    const who = d.entries.slice().sort((a, b) => a.pos - b.pos).map(e => {
      const p = P(e.pid);
      const extra = d.scenario === 'receive'
        ? ((d.passers || []).includes(e.pid) ? ' · <b>passer</b>' : '')
        : ` → ${VB.SPOT_NAMES[d.spots[e.pid]]}`;
      return `<li><span class="dot" style="background:${VB.ROLE_COLORS[e.role]}"></span><b>P${e.pos}</b> ${esc(label(p))} <span class="muted">${roleName(e.role)}${e.replaced ? ' (in for ' + esc(label(P(e.replaced))) + ')' : ''}</span>${extra}</li>`;
    }).join('');

    root.innerHTML = controls + `
      <div class="card">
        <div class="rot-layout">
          <div>
            <h2 class="print-title">${esc(VB.rotationLabel(state, r))} · ${esc(VB.SCENARIOS[ui.scenario].label)}</h2>
            <div id="court-wrap">${VB.renderCourt(d, state, { draggable: true, highlight: bad, title: VB.rotationLabel(state, r) })}</div>
            ${legend}
            <p class="muted small no-print">Drag any player to adjust. Your changes are saved for this rotation and situation.</p>
          </div>
          <div>
            <div class="row"><h2 style="margin:0">${esc(VB.rotationLabel(state, r))}</h2><span class="spacer"></span>
              <button class="btn sm" data-act="rot" data-v="${r === 1 ? 6 : r - 1}">◀ Prev</button>
              <button class="btn sm" data-act="rot" data-v="${r === 6 ? 1 : r + 1}">Next ▶</button>
            </div>
            <div style="margin-top:10px">${legal}</div>
            ${d.custom ? `<div class="callout" style="margin-bottom:10px">You've moved players by hand in this rotation. <button class="btn sm" data-act="reset-pos">Reset to suggested</button></div>` : ''}
            <ul class="who">${who}</ul>
            <h3>Coaching notes</h3>
            <ul>${notesFor(d).map(x => `<li style="margin-bottom:6px">${x}</li>`).join('')}</ul>
          </div>
        </div>
      </div>`;

    enableDrag($('#court-wrap svg'), r);
  }

  function enableDrag(svg, r) {
    if (!svg) return;
    let drag = null;
    const toSvg = ev => {
      const p = svg.createSVGPoint();
      p.x = ev.clientX; p.y = ev.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    };
    svg.addEventListener('pointerdown', ev => {
      const g = ev.target.closest('g.player.draggable');
      if (!g) return;
      ev.preventDefault();
      svg.setPointerCapture(ev.pointerId);
      drag = { g, pid: g.dataset.pid, moved: false, x: 0, y: 0 };
    });
    svg.addEventListener('pointermove', ev => {
      if (!drag) return;
      const q = toSvg(ev);
      drag.x = Math.max(-0.9, Math.min(9.9, q.x));
      drag.y = Math.max(0.2, Math.min(10.6, q.y));
      drag.moved = true;
      drag.g.setAttribute('transform', `translate(${drag.x.toFixed(3)} ${drag.y.toFixed(3)})`);
    });
    const end = () => {
      if (!drag) return;
      if (drag.moved) {
        const key = overrideKey(r);
        state.overrides[key] = state.overrides[key] || {};
        state.overrides[key][drag.pid] = { x: +drag.x.toFixed(2), y: +drag.y.toFixed(2) };
        commit();
        drag = null;
        renderRotations();
      } else drag = null;
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
  }

  /* =========================================================
     GUIDE
     ========================================================= */
  function renderGuide() {
    const skills = ['set', 'attack', 'pass', 'block', 'dig', 'serve', 'height'];
    $('#weights-table').innerHTML = `<div class="table-wrap"><table class="data compact">
      <thead><tr><th>Position</th>${skills.map(k => `<th>${VB.SKILL_NAMES[k].split(' ')[0]}</th>`).join('')}</tr></thead>
      <tbody>${VB.POSITIONS.map(pos => `<tr><td>${posTag(pos)}</td>${skills.map(k => `<td>${VB.WEIGHTS[pos][k] ? Math.round(VB.WEIGHTS[pos][k] * 100) + '%' : '<span class="muted">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  }

  /* =========================================================
     EVENTS
     ========================================================= */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-act]');
    if (!t || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'button')) return;
    const act = t.dataset.act;
    switch (act) {
      case 'add-player': openPlayer(null); break;
      case 'edit': openPlayer(t.dataset.id); break;
      case 'del': {
        const p = P(t.dataset.id);
        if (p && confirm(`Delete ${label(p)}? This removes their stats too.`)) {
          state.players = state.players.filter(x => x.id !== p.id);
          commit(); render(); toast('Player deleted');
        }
        break;
      }
      case 'demo':
        if (state.players.length && !confirm('Replace your current roster with the demo team?')) break;
        state.players = VB.demoPlayers();
        state.lineup = { system: state.settings.system, slots: {} };
        state.overrides = {};
        state.session = { log: [] };
        commit(); render(); toast('Demo team loaded');
        break;
      case 'import-csv': $('#file-csv').click(); break;
      case 'export-csv': exportCSV(false); break;
      case 'template': exportCSV(true); break;
      case 'backup': download(`volleyball-lineup-lab-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), 'application/json'); break;
      case 'restore': $('#file-json').click(); break;
      case 'clear':
        if (confirm('Delete ALL players, stats, lineups and rotation edits from this browser? Make a backup first if you might need them.')) {
          state = VB.defaultState(); commit(); render(); toast('Cleared');
        }
        break;
      case 'track-player': ui.selectedPid = t.dataset.id; renderTracker(); break;
      case 'track': {
        const a = ACTIONS[+t.dataset.g].items[+t.dataset.a];
        if (!ui.selectedPid) break;
        applyChanges(ui.selectedPid, a.ch, 1);
        state.session.log.push({ pid: ui.selectedPid, label: a.label, ch: a.ch, t: Date.now() });
        commit(); renderTracker();
        toast(`${label(P(ui.selectedPid))}: ${a.label}`);
        break;
      }
      case 'undo': {
        const e = state.session.log.pop();
        if (!e) break;
        if (e.type === 'endset') e.pids.forEach(pid => applyChanges(pid, { sp: 1 }, -1));
        else applyChanges(e.pid, e.ch, -1);
        commit(); renderTracker(); toast('Undone');
        break;
      }
      case 'endset': {
        const pids = setPidsSinceLastEnd();
        if (!pids.length) { toast('No stats recorded since the last set ended'); break; }
        pids.forEach(pid => applyChanges(pid, { sp: 1 }, 1));
        state.session.log.push({ type: 'endset', pids, t: Date.now() });
        commit(); renderTracker(); toast(`Set ended: +1 set played for ${pids.length} players`);
        break;
      }
      case 'new-session':
        if (confirm('Start a new match? This clears the match box score. Season totals are kept.')) {
          state.session = { log: [] }; commit(); renderTracker();
        }
        break;
      case 'build': {
        const res = VB.buildBestLineup(state, computed);
        state.lineup = { system: state.settings.system, slots: res.slots };
        state.overrides = {};
        commit();
        const sug = VB.lineupComplete(state) ? VB.suggestOrder(state, computed) : null;
        if (sug && sug.changed) { state.lineup.slots = sug.slots; commit(); }
        renderLineup();
        toast(res.missing.length ? `Not enough players for: ${res.missing.join(', ')}` : 'Best lineup built');
        break;
      }
      case 'swap': {
        const s = state.lineup.slots, a = t.dataset.a, b = t.dataset.b;
        [s[a], s[b]] = [s[b], s[a]];
        state.overrides = {};
        commit(); renderLineup();
        break;
      }
      case 'suggest': {
        const sug = VB.suggestOrder(state, computed);
        if (sug && sug.changed) {
          state.lineup.slots = sug.slots; state.overrides = {}; commit(); renderLineup();
          toast(`Order improved (+${sug.gain.toFixed(1)} balance score)`);
        } else toast('Your current order is already the most balanced');
        break;
      }
      case 'goto': setTab(t.dataset.tab); break;
      case 'goto-rot': ev.preventDefault(); ui.rotation = +t.dataset.r; ui.showAll = false; setTab('rotations'); break;
      case 'scen': ui.scenario = t.dataset.v; renderRotations(); break;
      case 'rot': ev.preventDefault(); ui.rotation = +t.dataset.v; ui.showAll = false; renderRotations(); break;
      case 'showall': ui.showAll = true; renderRotations(); break;
      case 'reset-pos': delete state.overrides[overrideKey(ui.rotation)]; commit(); renderRotations(); break;
      case 'print': ui.showAll = true; renderRotations(); setTimeout(() => window.print(), 150); break;
      case 'bench-reset': {
        const bo = state.settings.benchOverrides || {};
        delete bo[state.settings.level];
        commit(); renderLineup(); toast('Stat ranges reset');
        break;
      }
    }
  });

  document.addEventListener('change', ev => {
    const t = ev.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'avail') {
      const p = P(t.dataset.id); if (!p) return;
      p.available = t.checked;
      if (!p.available) for (const k in state.lineup.slots) if (state.lineup.slots[k] === p.id) delete state.lineup.slots[k];
      commit(); render();
    } else if (act === 'setting') {
      const k = t.dataset.k;
      const v = t.type === 'checkbox' ? t.checked : t.value;
      state.settings[k] = v;
      if (k === 'system') { state.lineup = { system: v, slots: {} }; state.overrides = {}; }
      if (k === 'useLibero' && !v) delete state.lineup.slots.L;
      commit(); render();
    } else if (act === 'slot') {
      const s = state.lineup.slots, key = t.dataset.slot, pid = t.value;
      const prev = s[key];
      const other = Object.keys(s).find(k => k !== key && s[k] === pid);
      if (other) { if (prev) s[other] = prev; else delete s[other]; }
      if (pid) s[key] = pid; else delete s[key];
      state.overrides = {};
      commit(); renderLineup();
    } else if (act === 'lock') {
      const p = P(t.dataset.id); if (!p) return;
      p.lock = t.value; commit(); renderLineup();
      toast(p.lock ? `${label(p)} locked: ${p.lock}. Click "Build best lineup" to apply.` : `${label(p)} unlocked`);
    } else if (act === 'bench') {
      const lvl = state.settings.level;
      const bo = state.settings.benchOverrides || (state.settings.benchOverrides = {});
      const cur = VB.getBench(state);
      const k = t.dataset.k, i = +t.dataset.i;
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      cur[k][i] = v;
      if (cur[k][1] <= cur[k][0]) { toast('High must be greater than Low'); renderLineup(); return; }
      bo[lvl] = Object.assign({}, bo[lvl] || {}, { [k]: cur[k] });
      commit(); renderLineup();
    }
  });

  $('#player-dialog').addEventListener('close', () => {
    if ($('#player-dialog').returnValue === 'save') savePlayerForm();
  });
  $('#player-form').addEventListener('submit', ev => {
    // Let "Cancel" close without validation
    if (ev.submitter && ev.submitter.value === 'cancel') return;
  });

  $('#file-csv').addEventListener('change', ev => {
    const file = ev.target.files[0];
    if (!file) return;
    file.text().then(importCSV);
    ev.target.value = '';
  });
  $('#file-json').addEventListener('change', ev => {
    const file = ev.target.files[0];
    if (!file) return;
    file.text().then(txt => {
      try {
        const data = JSON.parse(txt);
        if (!data || !Array.isArray(data.players)) throw new Error('Not a Lineup Lab backup');
        if (!confirm(`Restore backup with ${data.players.length} players? This replaces what's in this browser.`)) return;
        state = VB.migrate(data); commit(); render(); toast('Backup restored');
      } catch (e) { toast('Could not read that file: ' + e.message); }
    });
    ev.target.value = '';
  });

  $$('.tab-btn').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  window.addEventListener('hashchange', () => setTab(location.hash.slice(1)));
  window.addEventListener('afterprint', () => { /* keep view */ });

  setTab(location.hash.slice(1) || (state.players.length ? 'roster' : 'guide'));
})();
