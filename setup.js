// Setup wizard: data source → your company → competitors. Everything stays in localStorage.
window.openSetup = (() => {
  const KEY = 'bdcc-config-v1';
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const dlg = $('setup');
  let step = 1, cfg = null, draft = null;
  try { cfg = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}

  // --- CSV parsing (RFC-4180-ish, handles quotes and newlines in cells)
  function parseCsv(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ''));
  }
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function col(head, ...names) { const n = head.map(norm); for (const want of names) { const i = n.indexOf(norm(want)); if (i >= 0) return i; } for (const want of names) { const i = n.findIndex((x) => x.includes(norm(want))); if (i >= 0) return i; } return -1; }
  function importHubspot(text) {
    const rows = parseCsv(text); if (rows.length < 2) throw new Error('That file has no rows.');
    const head = rows[0];
    const iName = col(head, 'Deal Name', 'dealname', 'Name'), iStage = col(head, 'Deal Stage', 'dealstage', 'Stage'), iAmt = col(head, 'Amount', 'amount'), iType = col(head, 'Deal Type', 'dealtype', 'Type'), iVert = col(head, 'Vertical', 'Industry', 'Sector'), iProb = col(head, 'Deal probability', 'Deal Stage Probability', 'probability'), iClose = col(head, 'Close Date', 'closedate'), iNote = (() => { const i = col(head, 'Next step', 'Deal description', 'Description', 'Notes', 'Last Activity'); return i >= 0 && /date/i.test(head[i]) ? -1 : i; })(), iDate = col(head, 'Last Activity Date', 'Last Modified Date', 'Create Date'), iLost = col(head, 'Closed Lost Reason', 'Is Closed Lost');
    if (iName < 0 || iStage < 0) throw new Error('Could not find "Deal Name" and "Deal Stage" columns. Export deals from HubSpot with the default columns.');
    const money = (v) => { const n = Number(String(v || '').replace(/[^0-9.\-]/g, '')); return isFinite(n) && String(v).trim() !== '' ? n : null; };
    const stageOrder = []; const seen = new Map();
    rows.slice(1).forEach((r) => { const s = (r[iStage] || '').trim(); if (s && !seen.has(s)) { seen.set(s, { probs: [] }); stageOrder.push(s); } if (s && iProb >= 0) { const p = Number(String(r[iProb]).replace('%', '')); if (isFinite(p) && r[iProb] !== '') seen.get(s).probs.push(p > 1 ? p / 100 : p); } });
    const isOut = (name) => /lost|paused|closed lost|dead|churn|disqualif/i.test(name);
    const isWon = (name) => /won|signed|closed won/i.test(name);
    const open = stageOrder.filter((s) => !isOut(s));
    const stages = stageOrder.map((name) => { const probs = seen.get(name).probs; const i = open.indexOf(name); const auto = isWon(name) ? 1 : i < 0 ? 0 : open.length > 1 ? Math.round(((i + 1) / open.length) * 20) / 20 : 0.5; return { id: 'st' + stageOrder.indexOf(name), name, prob: probs.length ? probs.reduce((a, b) => a + b, 0) / probs.length : auto, order: stageOrder.indexOf(name), out: isOut(name) }; });
    stages.sort((a, b) => a.out - b.out || a.prob - b.prob || a.order - b.order).forEach((s, i) => { s.order = i; });
    const sid = new Map(stages.map((s) => [s.name, s.id]));
    const deals = rows.slice(1).map((r, i) => ({ id: 'x' + i, name: (r[iName] || '').trim() || '(no name)', type: iType >= 0 ? (r[iType] || '').trim() : '', vertical: iVert >= 0 ? (r[iVert] || '').trim() : '', stage: sid.get((r[iStage] || '').trim()), amount: iAmt >= 0 ? money(r[iAmt]) : null, sites: null, robotsFirst: null, robotsScale: null, caseId: 'custom', priority: null, noteDate: iDate >= 0 && r[iDate] ? toIso(r[iDate]) : null, note: iNote >= 0 ? (r[iNote] || '').trim() : '' })).filter((d) => d.stage);
    return { stages, deals };
  }
  function toIso(v) { const d = new Date(v); return isNaN(d) ? null : d.toISOString().slice(0, 10); }

  // --- steps
  const THREATS = ['High', 'Medium', 'Low'];
  function render() {
    $('su-eyebrow').textContent = `Set up · Step ${step} of 3`;
    [...$('su-steps').children].forEach((i, j) => i.classList.toggle('on', j < step));
    $('su-back').disabled = step === 1; $('su-next').textContent = step === 3 ? 'Save and open' : 'Continue'; $('su-hint').textContent = '';
    const b = $('su-body'); b.replaceChildren();
    if (step === 1) {
      $('su-title').textContent = 'Where does your pipeline live?';
      b.append(h('p', null, 'Pick a source. A HubSpot export loads straight into this page; nothing leaves your browser.'));
      const opts = h('div', 'opts');
      const mk = (id, t, d) => { const o = h('button', 'opt'); o.type = 'button'; o.setAttribute('aria-pressed', String(draft.source === id)); o.append(h('b', null, t), h('span', null, d)); o.onclick = () => { draft.source = id; render(); }; return o; };
      opts.append(mk('hubspot', 'Connect HubSpot', 'Import a deals export (CSV). Two clicks in HubSpot.'), mk('paste', 'Paste a table', 'Any CSV with a deal name, stage and amount.'), mk('sample', 'Sample data', 'Explore the demo with invented companies.'));
      b.append(opts);
      if (draft.source === 'hubspot') {
        const ol = h('ol', 'steps-list'); ['In HubSpot open Sales → Deals, choose the pipeline you want.', 'Click Export (top right) → File format CSV → All properties or default columns → Export.', 'HubSpot emails you a download link. Drop that .csv here.'].forEach((t) => ol.append(h('li', null, t))); b.append(ol);
        const drop = h('div', 'drop', draft.deals ? `✓ ${draft.deals.length} deals, ${draft.stages.length} stages loaded. Drop another file to replace.` : 'Drop your HubSpot deals .csv here, or click to choose'); if (draft.deals) drop.classList.add('ok');
        const inp = h('input'); inp.type = 'file'; inp.accept = '.csv,text/csv'; inp.hidden = true;
        drop.onclick = () => inp.click(); inp.onchange = () => load(inp.files[0]);
        drop.ondragover = (e) => { e.preventDefault(); }; drop.ondrop = (e) => { e.preventDefault(); load(e.dataTransfer.files[0]); };
        const load = (f) => { if (!f) return; f.text().then((t) => { try { Object.assign(draft, importHubspot(t)); render(); } catch (err) { $('su-hint').textContent = err.message; } }); };
        b.append(drop, inp);
        const why = h('p', 'src', 'Live API access needs a server (HubSpot blocks browser calls), so this page works from an export. The production version at RoboForce ran live queries through MCP.'); why.style.marginTop = '12px'; b.append(why);
      }
      if (draft.source === 'paste') {
        const lab = h('label', 'full', 'CSV with a header row: Deal Name, Deal Stage, Amount, Deal Type, Vertical'); const ta = h('textarea'); ta.placeholder = 'Deal Name,Deal Stage,Amount,Deal Type,Vertical\nAcme Solar,Demo,250000,Pilot,Solar\n…'; ta.value = draft.pasted || ''; ta.oninput = () => { draft.pasted = ta.value; }; lab.append(ta); b.append(lab);
        const btn = h('button', 'btn sm', 'Load table'); btn.type = 'button'; btn.style.marginTop = '8px'; btn.onclick = () => { try { Object.assign(draft, importHubspot(draft.pasted || '')); $('su-hint').textContent = `${draft.deals.length} deals loaded`; } catch (err) { $('su-hint').textContent = err.message; } }; b.append(btn);
        if (draft.deals) $('su-hint').textContent = `${draft.deals.length} deals loaded`;
      }
      if (draft.source === 'sample') b.append(h('p', null, 'You can switch to your own data any time from the Set up button.'));
    }
    if (step === 2) {
      $('su-title').textContent = 'Your company';
      b.append(h('p', null, 'Used in headings and the ROI model. Leave the defaults to keep the RoboForce demo framing.'));
      const g = h('div', 'fgrid');
      const f = (k, label, ph) => { const l = h('label', null, label); const i = h('input'); i.type = 'text'; i.placeholder = ph; i.value = draft.company[k] || ''; i.oninput = () => { draft.company[k] = i.value; }; l.append(i); return l; };
      g.append(f('name', 'Company', 'RoboForce'), f('product', 'What you sell', 'TITAN robot'), f('owner', 'Your name', 'Sujas Nahar'), f('industry', 'Main industry', 'Solar EPCs'));
      b.append(g);
    }
    if (step === 3) {
      $('su-title').textContent = 'Who do you compete with?';
      b.append(h('p', null, 'Add the companies that sell into the same work. High = same job, same industry, with real deployments. Medium = adjacent. Low = general-purpose or far off.'));
      const list = h('div'); const head = h('div', 'cprow'); ['Company', 'What they do', 'Threat', ''].forEach((t) => head.append(h('span', 'mono', t))); list.append(head);
      draft.competitors.forEach((c, i) => {
        const r = h('div', 'cprow');
        const n = h('input'); n.type = 'text'; n.placeholder = 'Company'; n.value = c.company || ''; n.oninput = () => { c.company = n.value; };
        const w = h('input'); w.type = 'text'; w.placeholder = 'What they do, and where you overlap'; w.value = c.what || ''; w.oninput = () => { c.what = w.value; };
        const t = h('select'); THREATS.forEach((x) => t.append(new Option(x, x))); t.value = c.threat || 'Medium'; t.onchange = () => { c.threat = t.value; };
        const x = h('button', 'x', '✕'); x.type = 'button'; x.title = 'Remove'; x.onclick = () => { draft.competitors.splice(i, 1); render(); };
        r.append(n, w, t, x); list.append(r);
      });
      b.append(list);
      const add = h('button', 'btn sm', '+ Add competitor'); add.type = 'button'; add.onclick = () => { draft.competitors.push({ id: 'u' + Date.now(), company: '', what: '', threat: 'Medium', group: 'Added by you' }); render(); };
      const reset = h('button', 'btn sm', 'Use sample competitors'); reset.type = 'button'; reset.style.marginLeft = '8px'; reset.onclick = () => { draft.competitors = []; render(); };
      const row = h('div'); row.style.marginTop = '8px'; row.append(add, reset); b.append(row);
      if (!draft.competitors.length) { const n = h('p', 'src', 'No competitors added: the sample landscape will be shown.'); n.style.marginTop = '10px'; b.append(n); }
    }
  }
  function startDraft(cfg) {
    draft = { source: cfg && cfg.deals ? 'hubspot' : 'sample', stages: cfg && cfg.stages || null, deals: cfg && cfg.deals || null, company: { ...((cfg && cfg.company) || {}) }, competitors: (cfg && cfg.competitors ? cfg.competitors.map((c) => ({ ...c })) : []), pasted: '' };
  }
  $('su-back').onclick = () => { if (step > 1) { step--; render(); } };
  $('su-next').onclick = () => {
    if (step === 1 && draft.source !== 'sample' && !draft.deals) { $('su-hint').textContent = draft.source === 'hubspot' ? 'Drop a CSV first, or choose Sample data.' : 'Load the table first, or choose Sample data.'; return; }
    if (step < 3) { step++; render(); return; }
    const out = { company: draft.company, competitors: draft.competitors.filter((c) => c.company && c.company.trim()).map((c) => ({ ...c, group: c.group || 'Added by you' })) };
    if (draft.source !== 'sample' && draft.deals) { out.stages = draft.stages; out.deals = draft.deals; }
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { $('su-hint').textContent = 'Could not save in this browser.'; return; }
    location.hash = ''; location.reload();
  };
  $('su-skip').onclick = () => { if (!cfg) { try { localStorage.setItem(KEY, JSON.stringify({})); } catch (e) {} } dlg.close(); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  return (at) => { step = at || 1; startDraft(cfg); render(); if (!dlg.open) dlg.showModal(); };
})();
