(() => {
  const SAMPLE = window.DATA;
  const KEY = 'bdcc-config-v1';
  let CFG = null; try { CFG = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  const D = buildData(CFG);
  function buildData(cfg) {
    const d = JSON.parse(JSON.stringify(SAMPLE));
    d.company = { name: 'RoboForce', product: 'TITAN', ...((cfg && cfg.company) || {}) };
    d.custom = !!(cfg && cfg.deals && cfg.deals.length);
    if (d.custom) {
      d.stages = cfg.stages; d.deals = cfg.deals; d.intel = {}; d.scenarios = {};
      d.icp = cfg.icp || []; d.cases = SAMPLE.cases;
    }
    if (cfg && cfg.competitors && cfg.competitors.length) d.competitors = cfg.competitors;
    return d;
  }
  const OUT = new Set(D.stages.filter((s) => s.out).map((s) => s.id));
  const stageById = new Map(D.stages.map((s) => [s.id, s]));
  const dealById = new Map(D.deals.map((d) => [d.id, d]));
  D.deals.forEach((d) => { d.prob = stageById.get(d.stage).prob; d.adj = d.amount == null ? null : Math.round(d.amount * d.prob); if (!d.caseId) d.caseId = 'custom'; });
  document.getElementById('eyebrow').textContent = D.company.name + ' · BD Command Center';
  if (D.custom) { document.getElementById('banner-text').innerHTML = '<b>Your data.</b> ' + D.deals.length + ' deals loaded from your HubSpot export, stored only in this browser. Market news, events and ICP tiers are still sample content.'; }

  // helpers
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const money = (v) => (v == null ? '—' : Math.abs(v) >= 10000 ? '$' + compact.format(v) : '$' + Math.round(v).toLocaleString());
  const full = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString());
  const pct = (v) => (v == null ? '—' : Math.round(v * 100) + '%');
  const fdate = (iso) => { if (!iso) return '—'; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() !== new Date(D.today).getFullYear() ? 'numeric' : undefined }); };
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const pill = (t, cls) => h('span', 'pill' + (cls ? ' ' + cls : ''), t);
  const link = (href, text) => { const a = h('a', null, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

  // theme
  const themeBtn = $('theme');
  const setTheme = (t) => { document.documentElement.dataset.theme = t; themeBtn.textContent = t === 'dark' ? 'Light mode' : 'Dark mode'; try { localStorage.setItem('theme', t); } catch (e) {} };
  let saved = null; try { saved = localStorage.getItem('theme'); } catch (e) {}
  setTheme(saved || 'dark');
  themeBtn.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

  // tabs
  const TABS = ['overview', 'pipeline', 'events', 'news', 'competitors', 'icp', 'roi'];
  let tab = 'overview';
  function show(t, scroll) {
    tab = t;
    TABS.forEach((x) => { $(x).hidden = x !== t; document.querySelector(`.tab[data-tab="${x}"]`).setAttribute('aria-selected', String(x === t)); });
    history.replaceState(null, '', '#' + t);
    if (scroll) $('top').scrollIntoView();
    draw();
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  const start = location.hash.slice(1);

  // pipeline state
  let sel = null, vsel = '', sortKey = 'stage', sortDir = 1;
  const toggleStage = (id) => { sel = sel === id ? null : id; draw(); };
  const toggleVert = (v) => { vsel = vsel === v ? '' : v; draw(); };
  const selClass = (el, id, cur) => { el.classList.toggle('sel', !!cur && cur === id); el.classList.toggle('dim', !!cur && cur !== id); };

  function model() {
    const deals = vsel ? D.deals.filter((d) => (d.vertical || '(none)') === vsel) : D.deals;
    const by = new Map();
    D.stages.forEach((s) => by.set(s.id, { count: 0, amount: 0, adj: 0 }));
    deals.forEach((d) => { const r = by.get(d.stage); r.count++; r.amount += d.amount || 0; r.adj += d.adj || 0; });
    const open = deals.filter((d) => !OUT.has(d.stage));
    return { deals, by, open, totals: { count: open.length, amount: open.reduce((s, d) => s + (d.amount || 0), 0), adj: open.reduce((s, d) => s + (d.adj || 0), 0) } };
  }

  function tipFor(card, row, lines) {
    const tip = card.querySelector('.tip');
    row.addEventListener('mousemove', (e) => {
      tip.replaceChildren(h('div', 'tip-h', lines[0]), ...lines.slice(1).map((l) => h('div', null, l)));
      tip.hidden = false;
      const cr = card.getBoundingClientRect();
      let x = e.clientX - cr.left + 12, y = e.clientY - cr.top + 12;
      if (x + tip.offsetWidth > cr.width - 4) x = Math.max(4, e.clientX - cr.left - tip.offsetWidth - 12);
      if (y + tip.offsetHeight > cr.height - 4) y = Math.max(4, e.clientY - cr.top - tip.offsetHeight - 12);
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    });
    row.addEventListener('mouseleave', () => { tip.hidden = true; });
  }

  function barRow(card, label, amt, adj, max, extra, muted, onClick, tipLines, selId, cur) {
    const r = h('button', 'crow' + (muted ? ' muted' : '')); r.type = 'button';
    selClass(r, selId, cur);
    const area = h('span', 'barea');
    const bar = h('span', 'bar'); bar.style.width = amt > 0 ? `max(3px, calc((100% - 8.5rem) * ${(amt / max).toFixed(4)}))` : '0px';
    const inner = h('span', 'bar-in'); inner.style.width = amt > 0 && adj != null ? `${Math.min(100, (adj / amt) * 100).toFixed(2)}%` : (adj == null ? '100%' : '0%');
    bar.append(inner);
    const lbl = h('span', 'blbl', extra || money(amt)); if (adj != null && amt > 0 && !extra) lbl.append(h('span', null, ` · ${money(adj)} adj.`));
    area.append(bar, lbl);
    r.append(h('span', 'clabel', label), area);
    r.setAttribute('aria-label', tipLines.join(', '));
    r.addEventListener('click', onClick);
    tipFor(card, r, tipLines);
    return r;
  }

  function drawPipeline() {
    const m = model();
    // vertical select
    const vs = $('vsel'); const verts = [...new Set(D.deals.map((d) => d.vertical || '(none)'))].sort();
    if (vs.options.length !== verts.length + 1) { vs.replaceChildren(new Option('All industries', ''), ...verts.map((v) => new Option(v, v))); vs.onchange = () => { vsel = vs.value; draw(); }; }
    vs.value = vsel;
    const f = $('filters'); f.replaceChildren();
    if (sel) { const b = h('button', 'btn', `Showing ${stageById.get(sel).name} ×`); b.type = 'button'; b.onclick = () => { sel = null; draw(); }; f.append(b); }
    if (vsel) { const b = h('button', 'btn', `Showing ${vsel} ×`); b.type = 'button'; b.onclick = () => { vsel = ''; draw(); }; f.append(b); }
    // takeaway
    const openStages = D.stages.filter((s) => !s.out);
    $('t-count-n').textContent = openStages.length ? `Stages ${openStages[0].name} → ${openStages[openStages.length - 1].name}` : '';
    let top = null; openStages.forEach((s) => { const r = m.by.get(s.id); if (r.amount > 0 && (!top || r.amount > top.r.amount)) top = { s, r }; });
    const noAmt = openStages.filter((s) => { const ds = m.deals.filter((d) => d.stage === s.id); return ds.length && ds.every((d) => d.amount == null); }).map((s) => s.name);
    const tk = $('takeaway'); tk.replaceChildren();
    if (top) tk.append(vsel ? `In ${vsel}, most open value sits in ` : 'Most open value sits in ', h('b', null, top.s.name), ' (', h('b', null, money(top.r.amount)), ' of it). ');
    if (noAmt.length) tk.append('No amounts entered yet in ', h('b', null, noAmt.join(' and ')), '.');
    // tiles
    $('t-open').textContent = money(m.totals.amount); $('t-adj').textContent = money(m.totals.adj); $('t-count').textContent = m.totals.count; $('t-lost').textContent = money(D.stages.filter((x) => x.out).reduce((a, x) => a + m.by.get(x.id).amount, 0));
    // funnel
    const fn = $('funnel'); const nodes = [];
    const band = (s, t, out) => {
      const b = h('div', 'band' + (out ? ' band-out' : ''));
      if (!out) { b.style.width = `min(100%, max(${(100 - t * 52).toFixed(1)}%, 17rem))`; b.style.background = t < 0.5 ? `color-mix(in srgb, var(--accent) ${Math.round(22 + 156 * t)}%, white)` : `color-mix(in srgb, var(--accent), black ${Math.round((t - 0.5) * 84)}%)`; b.style.color = t < 0.38 ? '#1b1b1b' : '#fff'; }
      selClass(b, s.id, sel);
      const head = h('button', 'band-head'); head.type = 'button'; head.setAttribute('aria-pressed', String(sel === s.id)); head.onclick = () => toggleStage(s.id);
      const r = m.by.get(s.id); const stats = h('span', 'band-stats');
      stats.textContent = r.count ? `${r.count} ${r.count === 1 ? 'deal' : 'deals'} · ${money(r.amount)} · ${money(r.adj)} adj.` : (vsel ? 'No deals in this view' : 'No deals');
      head.append(h('span', 'band-name', s.name), stats); b.append(head);
      const ds = m.deals.filter((d) => d.stage === s.id).sort((a, c) => (c.amount || 0) - (a.amount || 0));
      if (ds.length) { const chips = h('div', 'chips'); ds.forEach((d) => { const a = h('button', 'chip'); a.type = 'button'; a.title = d.vertical + ' · open the account card'; a.append(h('span', null, d.name)); if (d.amount != null) a.append(h('b', null, money(d.amount))); a.onclick = () => openAccount(d.id); chips.append(a); }); b.append(chips); }
      return b;
    };
    openStages.forEach((s, i) => nodes.push(band(s, openStages.length > 1 ? i / (openStages.length - 1) : 0, false)));
    if (D.stages.some((s) => s.out)) nodes.push(h('div', 'divider', 'Out of the funnel'), ...D.stages.filter((s) => s.out).map((s) => band(s, 0, true)));
    fn.replaceChildren(...nodes);
    // bars
    const maxAmt = Math.max(1, ...D.stages.map((s) => m.by.get(s.id).amount)); const maxCnt = Math.max(1, ...D.stages.map((s) => m.by.get(s.id).count));
    const vc = $('value-card'), cc = $('count-card');
    $('value-bars').replaceChildren(...D.stages.map((s) => { const r = m.by.get(s.id); return barRow(vc, s.name, r.amount, r.adj, maxAmt, null, s.out, () => toggleStage(s.id), [s.name, `Deals: ${r.count}`, `Amount: ${full(r.amount)}`, `Probability-adjusted: ${full(r.adj)}`], s.id, sel); }));
    $('count-bars').replaceChildren(...D.stages.map((s) => { const r = m.by.get(s.id); return barRow(cc, s.name, r.count, null, maxCnt, String(r.count), s.out, () => toggleStage(s.id), [s.name, `Deals: ${r.count}`, `Amount: ${full(r.amount)}`], s.id, sel); }));
    // verticals
    const vt = new Map(); D.deals.filter((d) => !OUT.has(d.stage)).forEach((d) => { const t = vt.get(d.vertical || '(none)') || { count: 0, amount: 0, adj: 0 }; t.count++; t.amount += d.amount || 0; t.adj += d.adj || 0; vt.set(d.vertical || '(none)', t); });
    const vrows = [...vt.entries()].sort((a, b) => b[1].amount - a[1].amount); const vmax = Math.max(1, ...vrows.map((r) => r[1].amount));
    const vcard = $('vert-card');
    $('vert-bars').replaceChildren(...vrows.map(([v, r]) => barRow(vcard, v, r.amount, r.adj, vmax, null, false, () => toggleVert(v), [v, `Open deals: ${r.count}`, `Amount: ${full(r.amount)}`, `Probability-adjusted: ${full(r.adj)}`], v, vsel)));
    drawDeals(m);
  }

  function drawDeals(m) {
    m = m || model();
    const q = $('q').value.trim().toLowerCase();
    let rows = m.deals.map((d) => ({ d, stageName: stageById.get(d.stage).name, order: stageById.get(d.stage).order }));
    if (sel) rows = rows.filter((x) => x.d.stage === sel);
    if (q) rows = rows.filter((x) => [x.d.name, x.d.type, x.d.vertical, x.stageName, x.d.note].some((v) => v && String(v).toLowerCase().includes(q)));
    const val = (x) => (sortKey === 'stage' ? x.order : x.d[sortKey]);
    rows.sort((a, b) => { const x = val(a), y = val(b); if ((x == null) !== (y == null)) return x == null ? 1 : -1; if (x != null && x !== y) { const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y)); if (c) return c * sortDir; } return a.d.name.localeCompare(b.d.name); });
    document.querySelectorAll('#deals th').forEach((th) => { const b = th.querySelector('button'); if (b) th.setAttribute('aria-sort', b.dataset.sort === sortKey ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'); });
    $('deals').querySelector('tbody').replaceChildren(...rows.map(({ d, stageName }) => {
      const tr = h('tr', 'click' + (OUT.has(d.stage) ? ' muted' : '')); tr.onclick = () => openAccount(d.id);
      tr.append(h('td', null, d.name), h('td', null, d.type || '—'), h('td', null, d.vertical || '—'), h('td', null, stageName), h('td', 'num', pct(d.prob)), h('td', 'num', full(d.amount)), h('td', 'num', full(d.adj)), h('td', null, d.noteDate ? fdate(d.noteDate) : '—'), h('td', null, d.note || ''));
      return tr;
    }));
    $('dcount').textContent = `${rows.length} of ${D.deals.length} deals` + (sel ? ` · ${stageById.get(sel).name}` : '') + (vsel ? ` · ${vsel}` : '');
  }
  document.querySelectorAll('#deals th button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.sort; if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = ['amount', 'adj', 'prob', 'noteDate'].includes(k) ? -1 : 1; } drawDeals(); }));
  $('q').addEventListener('input', () => drawDeals());

  // highlights
  let hlCat = 'All';
  function drawHighlights() {
    const all = D.roboticsNews.slice().sort((a, b) => b.importance - a.importance || b.date.localeCompare(a.date));
    const cats = ['All', ...new Set(all.map((n) => n.category))];
    $('hl-chips').replaceChildren(...cats.map((c) => { const b = h('button', 'fchip', c); b.type = 'button'; b.setAttribute('aria-pressed', String(c === hlCat)); b.onclick = () => { hlCat = c; drawHighlights(); }; return b; }));
    const list = all.filter((n) => hlCat === 'All' || n.category === hlCat);
    const head = (n) => { const m = h('div', 'hl-meta'); m.append(pill(n.category, n.category === 'Energy & solar' ? 'ok' : ''), h('span', null, fdate(n.date) + ' · ' + n.source)); if (n.importance >= 5) m.append(h('span', 'hot', 'BIG')); return m; };
    const [lead, ...rest] = list; const box = $('hl-news');
    if (!lead) { box.replaceChildren(h('div', 'empty', 'No stories in this category.')); }
    if (!lead) return;
    const L = h('article', 'hl-lead'); L.append(head(lead), h('h3', 'hl-title', lead.headline), h('p', 'hl-sum', lead.summary)); const w = h('p', 'hl-why'); w.append(h('b', null, 'Why it matters for us: '), lead.why); L.append(w);
    const grid = h('div', 'hl-grid'); rest.forEach((n) => { const c = h('article', 'hl-item'); c.append(head(n), h('h4', 'hl-title', n.headline), h('p', 'hl-sum', n.summary), h('p', 'hl-why', n.why)); grid.append(c); });
    box.replaceChildren(L, grid);
    // brief
    const hi = D.competitors.filter((c) => c.threat === 'High').length;
    const next = D.events.filter((e) => e.start >= D.today).sort((a, b) => a.start.localeCompare(b.start))[0];
    const m = model();
    const parts = [];
    if (all[0]) parts.push('Top story: ', h('b', null, all[0].headline), '. ');
    parts.push(h('b', null, money(m.totals.adj)), ' probability-adjusted pipeline across ', h('b', null, String(m.totals.count)), ' open deals. ', h('b', null, String(hi)), ' high-threat competitor' + (hi === 1 ? '' : 's') + ' tracked.');
    if (next) parts.push(' Next event: ', h('b', null, next.name), ` in ${days(D.today, next.start)} days.`);
    $('brief').replaceChildren(...parts);
    // competitor moves
    const T = { High: 0, Medium: 1, Low: 2 };
    const moves = D.competitors.filter((c) => c.threat !== 'Low' && c.latest && c.latestDate && days(c.latestDate, D.today) <= 60).sort((a, b) => b.latestDate.localeCompare(a.latestDate) || T[a.threat] - T[b.threat]).slice(0, 6);
    if (!moves.length) { $('hl-comp').replaceChildren(h('div', 'empty', 'No competitor moves yet. Add competitors in Set up.')); } else
    $('hl-comp').replaceChildren(...moves.map((c) => { const r = h('div', 'row'); r.style.cursor = 'default'; const main = h('div'); const t = h('div', 'row-t', c.company); t.append(pill(c.threat, c.threat === 'High' ? 'bad' : 'hi')); main.append(t, h('div', 'row-s', c.latest)); const rr = h('div', 'row-r'); rr.append(h('span', null, fdate(c.latestDate)), h('span', null, c.group)); r.append(main, rr); return r; }));
    // events
    const ev = D.events.filter((e) => e.end >= D.today && days(D.today, e.start) <= 45).slice(0, 8);
    $('next-events').replaceChildren(...ev.map((e) => { const d = new Date(e.start + 'T00:00:00'); const r = h('div', 'ev'); const dd = h('div', 'ev-d'); dd.append(h('small', null, d.toLocaleDateString('en-US', { month: 'short' })), h('b', null, String(d.getDate()))); const main = h('div'); main.append(h('div', 'ev-n', e.name), h('div', 'ev-s', [e.location, e.category, e.going ? e.going + ' going' : null].filter(Boolean).join(' · '))); const rr = h('div', 'row-r'); rr.append(pill('Score ' + e.score, e.score >= 75 ? 'hi' : '')); r.append(dd, main, rr); return r; }));
    // glance
    const open = D.stages.filter((s) => !s.out); const max = Math.max(1, ...open.map((s) => m.by.get(s.id).count));
    $('glance').replaceChildren(...open.map((s) => { const v = m.by.get(s.id); const b = h('button', 'gbar'); b.type = 'button'; b.title = 'Open in the Pipeline tab'; b.onclick = () => { sel = s.id; show('pipeline', true); }; const tr = h('span', 'track'); const i = h('i'); i.style.width = (v.count / max * 100).toFixed(1) + '%'; tr.append(i); const gv = h('span', 'gv'); gv.append(h('b', null, String(v.count)), h('span', null, ' · ' + money(v.amount))); b.append(h('span', null, s.name), tr, gv); return b; }));
    // account news
    const items = []; Object.entries(D.intel).forEach(([id, i]) => { const d = dealById.get(id); if (!d || OUT.has(d.stage)) return; i.news.forEach((n) => items.push({ d, n })); });
    items.sort((a, b) => ((b.n.hot ? 1 : 0) - (a.n.hot ? 1 : 0)) || b.n.date.localeCompare(a.n.date));
    const seen = new Set(); const top = []; for (const it of items) { if (top.length >= 7) break; if (seen.has(it.d.id) && !it.n.hot) continue; seen.add(it.d.id); top.push(it); }
    if (!top.length) { $('acct-news').replaceChildren(h('div', 'empty', D.custom ? 'In production an AI agent researched news per account every week. Not available on an imported export.' : 'No account news.')); return; }
    $('acct-news').replaceChildren(...top.map(({ d, n }) => { const r = h('button', 'row'); r.type = 'button'; r.onclick = () => openAccount(d.id); const main = h('div'); const t = h('div', 'row-t', d.name); if (n.hot) t.append(h('span', 'hot', 'HOT')); t.append(pill(n.kind, n.kind === 'risk' ? 'bad' : n.kind === 'win' || n.kind === 'milestone' ? 'ok' : '')); main.append(t, h('div', 'row-s', n.headline)); const rr = h('div', 'row-r'); rr.append(h('span', null, fdate(n.date)), h('span', null, stageById.get(d.stage).name)); r.append(main, rr); return r; }));
  }

  // events tab
  function drawEvents() {
    $('evtable').querySelector('tbody').replaceChildren(...D.events.slice().sort((a, b) => a.start.localeCompare(b.start)).map((e) => { const tr = h('tr'); tr.append(h('td', null, fdate(e.start)), h('td', null, e.name), h('td', null, e.category), h('td', null, e.location), h('td', 'num', String(e.score)), h('td', 'num', String(e.going))); return tr; }));
  }

  // news tab
  let nf = 'congrats';
  document.querySelectorAll('[data-nf]').forEach((b) => b.addEventListener('click', () => { nf = b.dataset.nf; document.querySelectorAll('[data-nf]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); drawNews(); }));
  async function copy(text, btn) { try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch (e) { btn.textContent = 'Select the note to copy'; } setTimeout(() => { btn.textContent = 'Copy note'; }, 1800); }
  function drawNews() {
    let list = Object.entries(D.intel).map(([id, i]) => ({ d: dealById.get(id), i }));
    if (nf === 'congrats') list = list.filter((x) => x.i.congrats);
    if (nf === 'risk') list = list.filter((x) => x.i.news.some((n) => n.kind === 'risk'));
    const box = $('newsgrid');
    if (!list.length) { box.replaceChildren(h('div', 'empty', D.custom ? 'In production an AI agent researched each account and drafted congrats notes weekly. Not available on an imported export.' : 'Nothing here.')); return; }
    box.replaceChildren(...list.map(({ d, i }) => {
      const c = h('div', 'nw'); c.append(h('b', null, d.name));
      const latest = i.news[0]; c.append(h('p', null, fdate(latest.date) + ' · ' + latest.headline));
      i.news.filter((n) => n.kind === 'risk').forEach((n) => { const p = h('p'); p.append(pill('Risk', 'bad'), ' ', n.headline); c.append(p); });
      if (i.congrats) { c.append(h('p', null, 'Occasion: ' + i.congratsOccasion), h('div', 'cg', i.congrats)); const b = h('button', 'btn', 'Copy note'); b.type = 'button'; b.style.alignSelf = 'flex-start'; b.onclick = () => copy(i.congrats, b); c.append(b); }
      if (i.angle) c.append(h('p', null, 'Angle: ' + i.angle));
      return c;
    }));
  }

  // competitors
  let cpThreat = 'All', cpQ = '';
  const THREAT = { High: 0, Medium: 1, Low: 2 };
  function drawCompetitors() {
    const all = D.competitors;
    const tile = (l, v, n) => { const d = h('div', 'card'); d.style.padding = '14px'; d.append(h('div', 'tile-l', l), h('div', 'tile-v', String(v)), h('div', 'tile-n', n)); return d; };
    $('cp-tiles').replaceChildren(tile('Tracked', all.length, 'competitors'), tile('High threat', all.filter((c) => c.threat === 'High').length, 'same job, same industry, deployed'), tile('Medium', all.filter((c) => c.threat === 'Medium').length, 'adjacent jobs or early'), tile('News in 30 days', all.filter((c) => c.latestDate && days(c.latestDate, D.today) <= 30).length, 'companies with a new move'));
    const groups = [...new Set(all.map((c) => c.group || 'Other'))];
    const map = h('div', 'cp-grid'); map.append(h('div', 'cp-gh', ''), ...['High', 'Medium', 'Low'].map((t) => h('div', 'cp-gh', t)));
    groups.forEach((g) => { map.append(h('div', 'cp-gl', g)); ['High', 'Medium', 'Low'].forEach((t) => { const cell = h('div', 'cp-cell'); all.filter((c) => (c.group || 'Other') === g && c.threat === t).forEach((c) => { const b = h('button', 'cp-name ' + t.toLowerCase(), c.company); b.type = 'button'; b.onclick = () => { cpThreat = 'All'; cpQ = c.company; $('cp-q').value = c.company; drawCompetitors(); }; cell.append(b); }); map.append(cell); }); });
    $('cp-map').replaceChildren(map);
    $('cp-threat').replaceChildren(...['All', 'High', 'Medium', 'Low'].map((t) => { const b = h('button', 'fchip', t); b.type = 'button'; b.setAttribute('aria-pressed', String(t === cpThreat)); b.onclick = () => { cpThreat = t; drawCompetitors(); }; return b; }));
    $('cp-q').oninput = (e) => { cpQ = e.target.value; drawCompetitors(); };
    const k = cpQ.trim().toLowerCase();
    const list = all.filter((c) => (cpThreat === 'All' || c.threat === cpThreat) && (!k || [c.company, c.what, c.overlap].join(' ').toLowerCase().includes(k))).sort((a, b) => THREAT[a.threat] - THREAT[b.threat] || String(b.latestDate || '').localeCompare(String(a.latestDate || '')));
    $('cp-list').replaceChildren(...(list.length ? list.map((c) => { const card = h('article', 'cp-card'); const hh = h('div', 'cp-ch'); hh.append(h('h3', null, c.company), pill(c.threat, c.threat === 'High' ? 'bad' : c.threat === 'Medium' ? 'hi' : ''), h('span', 'cp-grp', c.group)); card.append(hh, h('p', null, c.what || '')); const dl = h('dl', 'dl'); [['Competes on', c.overlap], ['Funding / stage', c.stage], ['Traction', c.traction], ['HQ', c.hq], ['Latest', c.latest ? (c.latestDate ? fdate(c.latestDate) + ' · ' : '') + c.latest : null]].forEach(([l, v]) => { if (v) dl.append(h('dt', null, l), h('dd', null, v)); }); card.append(dl); return card; }) : [h('div', 'empty', 'No competitors match.')]));
  }

  // ICP
  let icpTier = 'All', icpHs = 'All', icpQ = '';
  function drawIcp() {
    const rows = D.icp.map((t) => ({ t, deal: t.inCrm ? dealById.get(t.inCrm) : null }));
    if (D.custom) { $('icp-note').textContent = 'The tiers below are the sample ICP. In production a morning agent kept this list current against the CRM.'; }
    const tile = (l, v, n) => { const d = h('div', 'card'); d.style.padding = '14px'; d.append(h('div', 'tile-l', l), h('div', 'tile-v', String(v)), h('div', 'tile-n', n)); return d; };
    $('icp-tiles').replaceChildren(tile('Targets', rows.length, 'across 3 tiers'), tile('Not in CRM yet', rows.filter((r) => !r.deal).length, 'open for outreach'), tile('Tier 1 not in CRM', rows.filter((r) => !r.deal && r.t.tier === 1).length, 'highest fit'), tile('Fresh triggers', rows.filter((r) => days(r.t.triggerDate, D.today) <= 30).length, 'buying signals in 30 days'));
    const chips = (id, opts, cur, set) => $(id).replaceChildren(...opts.map(([v, l]) => { const b = h('button', 'fchip', l); b.type = 'button'; b.setAttribute('aria-pressed', String(v === cur)); b.onclick = () => { set(v); drawIcp(); }; return b; }));
    chips('icp-tier', [['All', 'All tiers'], [1, 'Tier 1'], [2, 'Tier 2'], [3, 'Tier 3']], icpTier, (v) => { icpTier = v; });
    chips('icp-hs', [['All', 'All'], ['new', 'Not in CRM'], ['in', 'In CRM']], icpHs, (v) => { icpHs = v; });
    $('icp-q').oninput = (e) => { icpQ = e.target.value; drawIcp(); };
    const k = icpQ.trim().toLowerCase();
    const list = rows.filter((r) => (icpTier === 'All' || r.t.tier === icpTier) && (icpHs === 'All' || (icpHs === 'new' ? !r.deal : !!r.deal)) && (!k || [r.t.company, r.t.segment, r.t.wayIn, r.t.hq].join(' ').toLowerCase().includes(k))).sort((a, b) => a.t.tier - b.t.tier || b.t.triggerDate.localeCompare(a.t.triggerDate));
    $('icp-table').querySelector('tbody').replaceChildren(...(list.length ? list.map(({ t, deal }) => { const tr = h('tr'); const c5 = h('td'); if (deal) { const b = h('button', 'btn', stageById.get(deal.stage).name); b.type = 'button'; b.onclick = () => openAccount(deal.id); c5.append(b); } else c5.append(pill('Not yet', 'hi')); tr.append(h('td', null, t.company), h('td', null, 'Tier ' + t.tier), h('td', null, t.segment), h('td', null, t.size), c5, h('td', null, fdate(t.triggerDate) + ' · ' + t.trigger), h('td', null, t.wayIn)); return tr; }) : [(() => { const tr = h('tr'); const td = h('td', null, 'No targets match.'); td.colSpan = 7; tr.append(td); return tr; })()]));
  }

  // ROI
  const FIELDS = ['lines', 'units', 'workers', 'wspeed', 'labor', 'robots', 'rspeed', 'price', 'hours', 'jobs', 'win'];
  const caseById = new Map(D.cases.map((c) => [c.id, c]));
  function compute(v) {
    const total = v.lines * v.units;
    const crewDays = total / (v.workers * v.wspeed * v.hours);
    const robotDays = total / (v.robots * v.rspeed * v.hours);
    const crewCost = crewDays * v.hours * v.workers * v.labor;
    const robotCost = v.robots * v.price * (robotDays / 22);
    const savings = crewCost - robotCost;
    const winYear = robotCost * v.jobs * (v.win / 100);
    return { total, crewDays, robotDays, crewCost, robotCost, savings, savingsPct: crewCost ? savings / crewCost : 0, winYear, fleet: Math.ceil(v.robots * v.jobs * (v.win / 100)) };
  }
  function read() { const v = {}; FIELDS.forEach((f) => { v[f] = Number($('i-' + f).value) || 0; }); return v; }
  function load(c) { FIELDS.forEach((f) => { $('i-' + f).value = c[f]; }); $('case-src').textContent = c.src; }
  const cs = $('case'); cs.replaceChildren(...D.cases.map((c) => new Option(c.label, c.id)));
  cs.onchange = () => { load(caseById.get(cs.value)); drawRoi(); };
  load(D.cases[0]);
  FIELDS.forEach((f) => $('i-' + f).addEventListener('input', drawRoi));
  function stat(l, v, n, hl) { const s = h('div', 'stat' + (hl ? ' hl' : '')); s.append(h('small', null, l), h('b', null, v)); if (n) s.append(h('span', 'src', n)); return s; }
  function drawRoi() {
    const v = read(); const r = compute(v); const dd = (x) => (isFinite(x) ? x.toFixed(1) + ' days' : '—');
    $('roi-out1').replaceChildren(stat('Customer saves', pct(r.savingsPct), full(r.savings) + ' on this job', r.savings > 0), stat('Time with a crew', dd(r.crewDays), full(r.crewCost) + ' labor'), stat('Time with robots', dd(r.robotDays), full(r.robotCost) + ' robot fees'), stat('Units in the job', r.total.toLocaleString(), 'lines × units'));
    $('roi-out2').replaceChildren(stat('We can win per year', money(r.winYear), `${v.jobs} jobs × ${v.win}% share`, true), stat('Fleet at scale', r.fleet + ' robots', 'robots busy across won jobs'), stat('Revenue per job', money(r.robotCost), 'robot fees on one job'));
    const max = Math.max(r.crewCost, r.robotCost, 1); const card = $('roi').querySelector('.card');
    $('roi-chart').replaceChildren(barRow(card, 'Crew today', r.crewCost, null, max, full(r.crewCost), true, () => {}, ['Crew today', full(r.crewCost)], 'a', null), barRow(card, 'With robots', r.robotCost, null, max, full(r.robotCost), false, () => {}, ['With robots', full(r.robotCost)], 'b', null));
    // every customer
    $('roi-all').querySelector('tbody').replaceChildren(...D.deals.filter((d) => !OUT.has(d.stage)).map((d) => {
      const c = caseById.get(d.caseId); const known = d.sites != null; const vv = { ...c }; if (known) { vv.jobs = d.sites * 4; vv.robots = d.robotsFirst || c.robots; }
      const rr = compute(vv); const tr = h('tr', 'click'); tr.onclick = () => { cs.value = c.id; load(vv); show('roi', true); drawRoi(); };
      tr.append(h('td', null, d.name), h('td', null, c.label), h('td', null, stageById.get(d.stage).name), h('td', 'num', pct(rr.savingsPct)), h('td', 'num', money(rr.winYear)), h('td', 'num', (known ? d.robotsScale : rr.fleet) + ' robots'), h('td', null, known ? 'Customer numbers' : 'Sample'));
      return tr;
    }));
  }

  // account card
  const dlg = $('ac'); let openId = null, acTab = 'scenario';
  $('ac-x').onclick = () => dlg.close(); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  function openAccount(id) { openId = id; acTab = 'scenario'; drawAccount(); if (!dlg.open) dlg.showModal(); }
  function drawAccount() {
    const d = dealById.get(openId); const sc = D.scenarios[openId]; const it = D.intel[openId] || { news: [] };
    $('ac-title').textContent = d.name; $('ac-sub').textContent = [d.vertical, d.type].filter(Boolean).join(' · ');
    const meta = $('ac-meta'); meta.replaceChildren(pill(stageById.get(d.stage).name, 'ok')); if (d.priority === 'High') meta.append(pill('High', 'hi')); if (d.amount != null) meta.append(pill(money(d.amount)));
    const risks = it.news.filter((n) => n.kind === 'risk');
    const counts = { scenario: sc ? sc.points.length : 0, intel: it.news.length, risk: risks.length + (sc && sc.watch ? 1 : 0) + (d.amount == null ? 1 : 0), roi: 0 };
    $('ac-tabs').replaceChildren(...[['scenario', 'Scenario'], ['intel', 'Market intel'], ['risk', 'Risks'], ['roi', 'ROI']].map(([id, l]) => { const b = h('button', 'ac-tab', l); b.type = 'button'; b.setAttribute('aria-selected', String(acTab === id)); if (counts[id]) b.append(' ', h('span', 'pill', String(counts[id]))); b.onclick = () => { acTab = id; drawAccount(); }; return b; }));
    const p = h('div');
    if (acTab === 'scenario') { if (!sc) p.append(h('p', 'src', D.custom ? 'In production an AI agent wrote a scenario for every late-stage deal from CRM notes and email.' : 'No scenario written for this account yet. Scenarios cover deals at in-person demo or later.'), h('p', null, d.note ? 'Latest note: ' + d.note : 'No notes on this deal.')); else { p.append(h('p', null, sc.situation)); const n = h('div', 'next'); n.append(h('small', null, 'Next step'), h('div', null, sc.next)); p.append(n, h('div', 'ac-hh', 'Scenario points')); const ol = h('ol', 'points'); sc.points.forEach((x) => ol.append(h('li', null, x))); p.append(ol, h('div', 'ac-hh', 'Latest CRM note'), h('p', 'src', fdate(d.noteDate) + ' · ' + d.note)); } }
    if (acTab === 'intel') { if (!it.news.length) p.append(h('p', 'src', D.custom ? 'In production an AI agent researched news for every account weekly.' : 'No market research for this account yet.')); if (it.congrats) { const cg = h('div', 'cg'); cg.append(h('b', null, 'Congrats · ' + it.congratsOccasion + '\n'), it.congrats); p.append(cg); const b = h('button', 'btn', 'Copy note'); b.type = 'button'; b.style.margin = '8px 0 12px'; b.onclick = () => copy(it.congrats, b); p.append(b); } const t = h('div', 'thread'); it.news.forEach((n) => { const post = h('div', 'post ' + n.kind); const top = h('div', 'post-d'); top.append(h('span', null, fdate(n.date)), pill(n.kind.toUpperCase())); post.append(top, h('div', 'post-h', n.headline), h('p', 'src', n.summary)); t.append(post); }); p.append(t); }
    if (acTab === 'risk') { const items = []; if (sc && sc.watch) items.push([sc.watch, 'From the deal scenario']); risks.forEach((n) => items.push([n.headline, fdate(n.date) + ' · ' + n.summary])); if (d.amount == null) items.push(['No deal value in the CRM', 'It counts as $0 in the weighted pipeline until an amount is entered.']); if (!items.length) p.append(h('p', 'src', 'No risks flagged for this account.')); items.forEach(([a, b]) => { const r = h('div', 'risk'); r.append(h('div', 'post-h', a), h('p', 'src', b)); p.append(r); }); }
    if (acTab === 'roi') { const c = caseById.get(d.caseId); const vv = { ...c }; if (d.sites != null) { vv.jobs = d.sites * 4; vv.robots = d.robotsFirst || c.robots; } const r = compute(vv); p.append(h('p', 'src', `Use case: ${c.label}. ` + (d.sites != null ? `Sized with ${d.sites} sites (4 jobs a year each) and ${d.robotsFirst} robots at first deployment.` : 'Uses the sample numbers until we learn theirs.'))); p.append(h('div', 'ac-hh', 'Customer ROI on one job')); const o1 = h('div', 'out'); [['Saves', pct(r.savingsPct)], ['Time today', r.crewDays.toFixed(1) + ' days'], ['With robots', r.robotDays.toFixed(1) + ' days'], ['Labor today', money(r.crewCost)]].forEach(([l, v]) => { const x = h('div'); x.append(h('small', null, l), h('b', null, v)); o1.append(x); }); p.append(o1, h('div', 'ac-hh', 'What we can win')); const o2 = h('div', 'out'); [['Per year', money(r.winYear)], ['Fleet at scale', (d.robotsScale || r.fleet) + ' robots']].forEach(([l, v]) => { const x = h('div'); x.append(h('small', null, l), h('b', null, v)); o2.append(x); }); p.append(o2); const b = h('button', 'btn', 'Open in ROI'); b.type = 'button'; b.onclick = () => { dlg.close(); cs.value = c.id; load(vv); show('roi', true); drawRoi(); }; p.append(b); }
    $('ac-body').replaceChildren(p);
    const foot = $('ac-foot'); foot.replaceChildren(); if (it.angle) { const a = h('span'); a.append(h('b', null, 'Angle: '), it.angle); foot.append(a); } foot.append(h('span', 'ac-sub', 'Sample data'));
  }

  $('setup-btn').onclick = () => openSetup(1);
  $('edit-comp').onclick = () => openSetup(3);
  function draw() {
    if (tab === 'overview') drawHighlights();
    if (tab === 'pipeline') drawPipeline();
    if (tab === 'events') drawEvents();
    if (tab === 'news') drawNews();
    if (tab === 'competitors') drawCompetitors();
    if (tab === 'icp') drawIcp();
    if (tab === 'roi') drawRoi();
  }
  const EMBED = /embed/.test(location.search);
  if (EMBED) { document.documentElement.classList.add('embed'); setTheme('dark'); }
  const firstVisit = CFG === null && !start && !EMBED;
  show(TABS.includes(start) ? start : 'overview');
  if (firstVisit) window.openSetup(1);
})();
