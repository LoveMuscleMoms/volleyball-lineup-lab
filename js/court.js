/* Volleyball Lineup Lab — SVG court renderer */
(function (VB) {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = v => +(+v).toFixed(3);
  let counter = 0;

  /* data: result of VB.computeScenario (with overrides applied)
     opts: { draggable, small, title, highlight:Set<pid> } */
  VB.renderCourt = function (data, state, opts = {}) {
    const pmap = {};
    state.players.forEach(p => { pmap[p.id] = p; });
    const id = 'ct' + (++counter);
    const bad = opts.highlight || new Set();
    const resolve = (pidOrPt) => (typeof pidOrPt === 'string' ? data.pos[pidOrPt] : pidOrPt);

    let s = `<svg class="court${opts.small ? ' small' : ''}" viewBox="-1.3 -3.3 11.6 14.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(opts.title || 'Volleyball court')}">`;
    s += `<defs>
      <marker id="${id}-ar" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#0f2a4a"/></marker>
      <marker id="${id}-ars" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#c2410c"/></marker>
    </defs>`;
    // Floor, opponent side, our court
    s += `<rect x="-1.3" y="-3.3" width="11.6" height="14.5" fill="#2f5f8f"/>`;
    s += `<rect x="0" y="-3.3" width="9" height="3.3" fill="#e9a66c" opacity=".55"/>`;
    s += `<text x="4.5" y="-2.55" class="court-label" text-anchor="middle">OPPONENT</text>`;
    s += `<rect x="0" y="0" width="9" height="9" fill="#f0b27a" stroke="#fff" stroke-width=".07"/>`;
    s += `<line x1="0" y1="3" x2="9" y2="3" stroke="#fff" stroke-width=".06"/>`;
    s += `<line x1="0" y1="-3" x2="9" y2="-3" stroke="#fff" stroke-width=".05" opacity=".7"/>`;
    // Zone numbers
    for (const [p, xy] of Object.entries(VB.SLOT_XY)) {
      s += `<text x="${xy.x}" y="${xy.y + 0.4}" class="zone-num" text-anchor="middle">${p}</text>`;
    }
    s += `<text x="0.05" y="9.55" class="court-label light" text-anchor="start">END LINE · OUR SIDE</text>`;
    // Net
    s += `<line x1="-0.7" y1="0" x2="9.7" y2="0" stroke="#111827" stroke-width=".13"/>`;
    s += `<circle cx="-0.7" cy="0" r=".16" fill="#111827"/><circle cx="9.7" cy="0" r=".16" fill="#111827"/>`;
    s += `<text x="9.65" y="-0.32" class="court-label light" text-anchor="end">NET</text>`;

    // Attack lanes
    for (const l of data.lanes || []) {
      s += `<line x1="${f(l.a.x)}" y1="${f(l.a.y)}" x2="${f(l.b.x)}" y2="${f(l.b.y)}" stroke="#7c2d12" stroke-width=".07" stroke-dasharray=".25 .18" opacity=".55"/>`;
    }
    // Markers
    for (const m of data.markers || []) {
      if (m.kind === 'attacker') {
        s += `<g transform="translate(${f(m.at.x)} ${f(m.at.y)})"><circle r=".42" fill="#111827"/><text y=".15" class="pnum" text-anchor="middle" font-size=".38">A</text><text y="-.6" text-anchor="middle" class="court-label">${esc(m.label)}</text></g>`;
      } else if (m.kind === 'target') {
        s += `<g transform="translate(${f(m.at.x)} ${f(m.at.y)})"><circle r=".3" fill="none" stroke="#c2410c" stroke-width=".07" stroke-dasharray=".12 .08"/><circle r=".07" fill="#c2410c"/></g>`;
      }
    }
    // Ghosts (base positions)
    for (const [pid, g] of Object.entries(data.ghosts || {})) {
      const p = pmap[pid];
      if (!p) continue;
      s += `<g transform="translate(${f(g.x)} ${f(g.y)})" class="ghost"><circle r=".42" fill="rgba(255,255,255,.25)" stroke="#0f2a4a" stroke-width=".05" stroke-dasharray=".12 .09"/><text y=".13" text-anchor="middle" class="gnum">${esc(p.number)}</text></g>`;
    }
    // Arrows
    for (const a of data.arrows || []) {
      const A = a.fromPt || resolve(a.from);
      const B = a.toPid ? data.pos[a.toPid] : a.to;
      if (!A || !B) continue;
      const len = Math.hypot(B.x - A.x, B.y - A.y);
      if (len < 0.55) continue;
      const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
      const x1 = A.x + ux * 0.47, y1 = A.y + uy * 0.47, x2 = B.x - ux * 0.47, y2 = B.y - uy * 0.47;
      const setter = a.kind === 'setter';
      s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${setter ? '#c2410c' : '#0f2a4a'}" stroke-width="${setter ? '.08' : '.055'}" ${setter ? 'stroke-dasharray=".22 .12"' : ''} opacity=".85" marker-end="url(#${id}-${setter ? 'ars' : 'ar'})"/>`;
    }
    // Players
    const entries = data.entries.slice().sort((a, b) => a.pos - b.pos);
    for (const e of entries) {
      const p = pmap[e.pid];
      const xy = data.pos[e.pid];
      if (!p || !xy) continue;
      const color = VB.ROLE_COLORS[e.role] || '#334155';
      const first = (p.name || '').split(/\s+/)[0] || '';
      const isBad = bad.has(e.pid);
      const server = data.serverPid === e.pid;
      s += `<g class="player${opts.draggable ? ' draggable' : ''}" data-pid="${esc(e.pid)}" transform="translate(${f(xy.x)} ${f(xy.y)})">`;
      if (isBad) s += `<circle r=".62" fill="none" stroke="#dc2626" stroke-width=".09"/>`;
      s += `<circle r=".46" fill="${color}" stroke="#fff" stroke-width=".06"/>`;
      s += `<text y=".15" text-anchor="middle" class="pnum">${esc(p.number || '?')}</text>`;
      s += `<text y="-.58" text-anchor="middle" class="prole">${e.role}${server ? ' · serving' : ''}</text>`;
      s += `<text y=".86" text-anchor="middle" class="pname">${esc(first)}</text>`;
      s += `</g>`;
    }
    s += `</svg>`;
    return s;
  };
})(window.VB);
