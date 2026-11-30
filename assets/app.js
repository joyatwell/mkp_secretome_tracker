/* MKP Secretome Program Tracker — application logic (vanilla JS, no build). */
(function () {
  'use strict';

  var LS_URL = 'mkp.sheetUrl';
  var STAGE_COLORS = { 1: 'var(--s1)', 2: 'var(--s2)', 3: 'var(--s3)' };
  var BAR_LABELS = {
    'Culture CDMO': '3 secretome lots',
    'Protein Array Provider': 'GF multiplex',
    'Functional Assay CRO': 'Migration + neutralization',
    'Wound-Healing CRO': 'Diabetic wound study',
    'Histology Reader': 'Blinded scoring',
    'GMP CDMO': 'Tech transfer → GMP lots',
    'GLP Tox Lab': 'GLP tox',
    'Regulatory Consultant': 'Pre-IND → IND',
    'Clinical CRO': 'Phase 1 DFU'
  };

  var state = {
    vendors: MKP.DEFAULT_VENDORS.slice(),
    source: 'default',          // 'default' | 'sheet' | 'error' | 'loading'
    syncedAt: null,
    stageFilter: 'All',
    statusFilter: 'All',
    mode: 'par',
    slip: 0,
    openStage: null,
    selectedVendor: MKP.SCORECARD_DEFAULT,
    drawerReturn: null
  };

  /* ---------------- utilities ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* storage blocked */ } }
  function normKey(k) { return String(k || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  function stageNum(v) { var m = String(v || '').match(/\d/); return m ? +m[0] : 0; }
  function statusKind(v) {
    var s = String(v || '').toLowerCase();
    if (s.indexOf('risk') > -1) return 'risk';
    if (s.indexOf('track') > -1) return 'on';
    if (s.indexOf('queue') > -1) return 'queued';
    return 'other';
  }
  function statusLabel(kind) { return { on: 'On Track', risk: 'At Risk', queued: 'Queued' }[kind]; }
  /* Index into MKP.STEPS; -1 = not yet started. */
  function stepIndex(v) {
    var s = String(v || '').toLowerCase();
    if (/data\s*qc|complete/.test(s)) return 5;
    if (s.indexOf('active') > -1 || s.indexOf('execution') > -1) return 4;
    if (s.indexOf('start') > -1) return 3;
    if (/\bqa\b|qual/.test(s)) return 2;
    if (s.indexOf('msa') > -1 || s.indexOf('sow') > -1 || s.indexOf('contract') > -1) return 1;
    if (s.indexOf('rfi') > -1) return 0;
    return -1;
  }
  function isNone(v) { var s = String(v || '').trim().toLowerCase(); return !s || s === 'none' || s === 'n/a' || s === '-'; }

  /* ---------------- CSV (RFC 4180) ---------------- */
  /* Handles quoted fields containing commas, newlines and escaped quotes (""). */
  function parseCSV(text) {
    var rows = [], row = [], field = '', i = 0, inQ = false, c;
    text = String(text).replace(/^﻿/, '');
    while (i < text.length) {
      c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === ',') { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (f) { return f.trim() !== ''; }); });
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(vendors) {
    var lines = [MKP.COLUMNS.map(csvCell).join(',')];
    vendors.forEach(function (v) { lines.push(MKP.COLUMNS.map(function (c) { return csvCell(v[c]); }).join(',')); });
    return lines.join('\r\n') + '\r\n';
  }
  /* CSV rows → vendor objects keyed by MKP.COLUMNS (headers matched case/space-insensitively). */
  function rowsToVendors(rows) {
    if (rows.length < 2) throw new Error('The sheet has no data rows.');
    var header = rows[0].map(normKey);
    var map = {};
    MKP.COLUMNS.forEach(function (col) { var idx = header.indexOf(normKey(col)); if (idx > -1) map[col] = idx; });
    if (map.Vendor == null) throw new Error('Missing a “Vendor” column header. Use the CSV template headers.');
    var missing = MKP.COLUMNS.filter(function (c) { return map[c] == null; });
    var out = rows.slice(1).map(function (r) {
      var o = {};
      MKP.COLUMNS.forEach(function (col) { o[col] = map[col] != null ? (r[map[col]] || '').trim() : ''; });
      return o;
    }).filter(function (o) { return o.Vendor; });
    if (!out.length) throw new Error('No vendor rows found.');
    out.missing = missing;
    return out;
  }

  /* ---------------- Google Sheet sync ---------------- */
  function toCsvUrl(url) {
    url = String(url || '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('Enter a full https:// link.');
    if (/docs\.google\.com\/spreadsheets\/d\/e\//.test(url)) {
      if (/\/pubhtml/.test(url)) url = url.replace(/\/pubhtml/, '/pub');
      if (!/output=csv/.test(url)) url += (url.indexOf('?') > -1 ? '&' : '?') + 'output=csv';
      return url;
    }
    var m = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (m && !/output=csv|format=csv/.test(url)) {
      var gid = (url.match(/[#&?]gid=(\d+)/) || [])[1];
      return 'https://docs.google.com/spreadsheets/d/' + m[1] + '/export?format=csv' + (gid ? '&gid=' + gid : '');
    }
    return url;
  }
  function fetchSheet(url) {
    var csvUrl = toCsvUrl(url);
    return fetch(csvUrl, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('Sheet returned HTTP ' + res.status + '. Is it published to the web as CSV?');
      return res.text();
    }).then(function (text) {
      if (/^\s*</.test(text)) throw new Error('Link returned a web page, not CSV. Use File → Share → Publish to web → CSV.');
      return rowsToVendors(parseCSV(text));
    });
  }
  function syncFrom(url, fromModal) {
    state.source = 'loading';
    renderBadge();
    var btn = $('#btn-do-sync');
    if (fromModal) { btn.disabled = true; setModalMsg('Syncing…', ''); }
    return fetchSheet(url).then(function (vendors) {
      state.vendors = vendors;
      state.source = 'sheet';
      state.syncedAt = new Date();
      if (fromModal) {
        var note = vendors.missing.length ? ' Missing columns left blank: ' + vendors.missing.join(', ') + '.' : '';
        setModalMsg('Synced ' + vendors.length + ' vendors.' + note, 'ok');
      }
    }).catch(function (err) {
      state.vendors = MKP.DEFAULT_VENDORS.slice();
      state.source = 'error';
      var msg = (err && err.message) || 'Could not reach the sheet.';
      if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = 'Could not reach the sheet (network or sharing settings).';
      if (fromModal) setModalMsg(msg + ' Showing the built-in Month 5 snapshot.', 'err');
    }).then(function () {
      if (fromModal) btn.disabled = false;
      renderAllData();
    });
  }
  function setModalMsg(text, kind) { var el = $('#modal-msg'); el.textContent = text; el.className = 'modal-msg' + (kind ? ' ' + kind : ''); }

  function downloadTemplate() {
    var blob = new Blob(['﻿' + toCSV(MKP.DEFAULT_VENDORS)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mkp_vendor_tracker_template.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  /* ---------------- timeline model ---------------- */
  function computeTimeline(mode, slipWeeks) {
    var T = MKP.TIMELINE, L = T.lead, wpm = T.weeksPerMonth;
    var whRow = T.rows.filter(function (r) { return r.slipDriver; })[0];
    var wh = whRow[mode];
    var leadStart = L[mode].leadStart;
    var readyBy = wh.exe[0] - L.acclimMonths;
    var leadEnd = leadStart + (L.quotedWeeks + slipWeeks) / wpm;
    var delay = Math.max(0, leadEnd - readyBy);
    var pivot = wh.exe[0];
    function shift(seg) { return seg && seg[0] >= pivot - 1e-9 ? [seg[0] + delay, seg[1] + delay] : seg; }
    var rows = T.rows.map(function (r) {
      var m = r[mode];
      return { name: r.name, stage: r.stage, openEnded: r.openEnded, slipDriver: r.slipDriver,
        con: shift(m.con), exe: shift(m.exe),
        shifted: delay > 0 && m.exe[0] >= pivot - 1e-9 };
    });
    var gates = T.gates[mode].map(function (g) { return { at: g.at > pivot ? g.at + delay : g.at, label: g.label }; });
    var finish = rows[rows.length - 1].exe[1];
    var bufferWeeks = Math.max(0, (readyBy - leadStart) * wpm - L.quotedWeeks);
    return {
      rows: rows, gates: gates, finish: finish, delay: delay,
      delayWeeks: Math.round(delay * wpm),
      lead: [leadStart, leadEnd], readyBy: readyBy, over: delay > 0,
      bufferWeeks: bufferWeeks, stage2Start: pivot + delay
    };
  }
  function monthOf(x) { return Math.max(1, Math.ceil(x - 0.05)); }

  /* ---------------- derived metrics ---------------- */
  function metrics() {
    var v = state.vendors;
    var active = v.filter(function (x) { return stepIndex(x.CurrentStep) === 4; });
    var risk = v.filter(function (x) { return statusKind(x.Status) === 'risk'; });
    var par = computeTimeline('par', 0), seq = computeTimeline('seq', 0);
    var nextGate = MKP.TIMELINE.gates.par.filter(function (g) { return g.at > MKP.TIMELINE.today; })[0];
    return { total: v.length, active: active.length, risk: risk, saved: seq.finish - par.finish, nextGate: nextGate };
  }

  /* ---------------- renderers ---------------- */
  function renderKPIs() {
    var m = metrics();
    var v = state.vendors;
    var activeList = v.filter(function (x) { return stepIndex(x.CurrentStep) === 4; });
    var riskNames = m.risk.map(function (r) { return r.Vendor; }).join(', ');
    var gateMonth = monthOf(m.nextGate.at);
    var monthsToGate = gateMonth - Math.ceil(MKP.TIMELINE.today);
    var stage1 = MKP.STAGES[0];
    var parallel = v.filter(function (x) { return stageNum(x.Stage) === 2 && statusKind(x.Status) !== 'queued'; });

    function li(title, body) { return '<li><b>' + esc(title) + '</b>' + (body ? '<span>' + esc(body) + '</span>' : '') + '</li>'; }

    var cards = [
      { label: 'Current Phase', value: 'Month 5', sub: 'Mid Stage 1', cls: 'kpi-accent',
        title: stage1.title + ' · ' + stage1.months,
        detail: '<ul class="kp-list">' +
          li('Stage 1 executing', activeList.length + ' vendor' + (activeList.length === 1 ? '' : 's') + ' producing and testing secretome lots.') +
          li('Stage 2 contracting in parallel', parallel.length ? parallel.map(function (x) { return x.Vendor; }).join(', ') + ' started at Month 5.' : 'Not started.') +
          li(monthsToGate + ' months to the gate', 'Month ' + gateMonth + ' ' + m.nextGate.label + '.') + '</ul>' },
      { label: 'Active Vendors', value: m.active + ' of ' + m.total, sub: 'in active execution',
        title: 'In active execution',
        detail: activeList.length
          ? '<ul class="kp-list">' + activeList.map(function (x) { return li(x.Vendor, 'Next: ' + (x.NextMilestone || '—')); }).join('') + '</ul>'
          : '<p class="kp-empty">No vendors in active execution.</p>' },
      { label: 'Flagged At Risk', value: String(m.risk.length), sub: m.risk.length ? riskNames : 'No vendors flagged', cls: m.risk.length ? 'kpi-risk' : '',
        title: m.risk.length ? 'Why ' + (m.risk.length === 1 ? 'it is' : 'they are') + ' at risk' : 'At risk',
        detail: m.risk.length
          ? m.risk.map(function (x) {
              return '<div class="kp-risk"><b>' + esc(x.Vendor) + '</b>' +
                (!isNone(x.Blocker) ? '<p><span class="kp-tag kp-tag-amber">Issue</span>' + esc(x.Blocker) + '</p>' : '') +
                (x.Mitigation ? '<p><span class="kp-tag kp-tag-teal">Mitigation</span>' + esc(x.Mitigation) + '</p>' : '') + '</div>';
            }).join('')
          : '<p class="kp-empty">No vendors flagged at risk.</p>' },
      { label: 'Next Stage Gate', value: 'Month ' + gateMonth, sub: m.nextGate.label,
        title: 'Kill criteria at this gate',
        detail: '<ul class="kp-list kp-kill">' + stage1.kill.map(function (k) { return '<li><span>' + esc(k) + '</span></li>'; }).join('') + '</ul>' }
    ];
    $('#kpis').innerHTML = cards.map(function (c, i) {
      return '<div class="card kpi ' + (c.cls || '') + '" tabindex="0" aria-describedby="kp-' + i + '">' +
        '<svg class="kpi-info" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>' +
        '<div class="kpi-label">' + esc(c.label) + '</div>' +
        '<div class="kpi-value">' + esc(c.value) + '</div><div class="kpi-sub">' + esc(c.sub) + '</div>' +
        '<div class="kpi-pop" role="tooltip" id="kp-' + i + '"><p class="kp-title">' + esc(c.title) + '</p>' + c.detail + '</div></div>';
    }).join('');
    $('#dash-source').textContent = state.source === 'sheet' ? 'Vendor metrics synced from Google Sheet' : 'Vendor metrics from built-in Month 5 snapshot';
  }

  function renderStages() {
    var html = '', deeps = '';
    MKP.STAGES.forEach(function (s, i) {
      var vs = state.vendors.filter(function (v) { return stageNum(v.Stage) === s.id; });
      var open = state.openStage === s.id;
      var color = STAGE_COLORS[s.id];
      html += '<article class="card stage" data-open="' + open + '" style="--o-d:' + (i + 1) + ';--o-m:' + (2 * i + 1) + '">' +
        '<div class="stage-top"><span class="stage-num" style="color:' + color + '"><i style="background:' + color + '"></i>Stage ' + s.id + '</span>' +
        '<span class="stage-dur">' + esc(s.months) + '</span></div>' +
        '<h3 class="stage-title">' + esc(s.title) + '</h3>' +
        '<div class="stage-vendors"><b>' + vs.length + ' Vendor' + (vs.length === 1 ? '' : 's') + ':</b> ' + esc(vs.map(function (v) { return v.Vendor; }).join(', ') || '—') + '</div>' +
        '<p class="stage-goal">' + esc(s.goal) + '</p>' +
        '<button class="stage-btn" data-stage="' + s.id + '" aria-expanded="' + open + '" aria-controls="deep-' + s.id + '">' +
        (open ? 'Collapse ▴' : 'View Deep-Dive Plan ▾') + '</button></article>';

      deeps += '<div class="deep" id="deep-' + s.id + '" data-open="' + open + '" style="--o-d:10;--o-m:' + (2 * i + 2) + '"' + (open ? '' : ' inert') + '>' +
        '<div class="deep-inner"><div class="card deep-card">' +
        '<div class="deep-head"><div><p class="eyebrow" style="color:' + color + '">Stage ' + s.id + ' deep-dive · ' + esc(s.months) + '</p>' +
        '<h3 class="h2 serif">' + esc(s.title) + '</h3></div></div>' +
        '<div class="deep-grid"><div>' +
        '<h4>Objective</h4><p>' + esc(s.objective) + '</p>' +
        '<h4>Stage-gate kill criteria</h4><ul class="kill">' + s.kill.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul>' +
        '<h4>Dependencies</h4><ul class="deps">' + s.deps.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul>' +
        '</div><div><div class="judge"><div class="judge-title">' +
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--terracotta)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M5 8h14M7 8l-3 7a3 3 0 0 0 6 0zM17 8l-3 7a3 3 0 0 0 6 0z"/></svg>' +
        'My Judgment vs. Claude</div>' +
        '<div class="judge-row"><span class="judge-tag c">Claude</span><span>' + esc(s.judgment.claude) + '</span></div>' +
        '<div class="judge-row"><span class="judge-tag m">My call</span><span>' + esc(s.judgment.mine) + '</span></div>' +
        '</div></div></div></div></div></div>';
    });
    $('#stages').innerHTML = html + deeps;
  }

  function pct(x) { return (x / MKP.TIMELINE.axisMax * 100).toFixed(3) + '%'; }
  function seg(range) { return 'left:' + pct(range[0]) + ';width:' + pct(range[1] - range[0]); }

  function renderGantt() {
    var tl = computeTimeline(state.mode, state.slip);
    var other = computeTimeline(state.mode === 'par' ? 'seq' : 'par', state.slip);
    var parFinish = state.mode === 'par' ? tl.finish : other.finish;
    var seqFinish = state.mode === 'seq' ? tl.finish : other.finish;
    var risky = state.vendors.filter(function (v) { return statusKind(v.Status) === 'risk'; }).map(function (v) { return v.Vendor; });

    var ticks = [1, 6, 12, 18, 24, 30, 36, 42, 48, 54].map(function (m) {
      return '<span class="g-tick" style="left:' + pct(m - 1) + '">M' + m + '</span>';
    }).join('');
    var html = '<div class="g-axis"><div></div><div class="g-ticks">' + ticks + '</div></div>';

    var stageNames = { 1: 'Stage 1 · In Vitro', 2: 'Stage 2 · In Vivo', 3: 'Stage 3 · Clinical' };
    var lastStage = 0;
    tl.rows.forEach(function (r) {
      var c = STAGE_COLORS[r.stage];
      if (r.stage !== lastStage) {
        html += '<div class="g-stage"><div class="g-stage-label" style="color:' + c + '">' + stageNames[r.stage] + '</div><div></div></div>';
        lastStage = r.stage;
      }
      var bars = '';
      if (r.con) bars += '<div class="bar bar-con" style="--c:' + c + ';' + seg(r.con) + '" title="' + esc(r.name) + ': RFI, contracting & QA qualification"></div>';
      bars += '<div class="bar bar-exe' + (r.openEnded ? ' bar-open' : '') + (r.shifted ? ' bar-shifted' : '') + '" style="--c:' + c + ';' + seg(r.exe) +
        '" title="' + esc(r.name) + ': execution, Month ' + (Math.floor(r.exe[0]) + 1) + '–' + monthOf(r.exe[1]) + (r.openEnded ? '+' : '') + '">' +
        '<span class="bar-label" style="left:0">' + esc(BAR_LABELS[r.name] || '') + '</span></div>';
      if (r.slipDriver) {
        bars += '<div class="bar bar-lead' + (tl.over ? ' over' : '') + '" style="' + seg(tl.lead) + '" title="Animal colony lead time: ' + (MKP.TIMELINE.lead.quotedWeeks + state.slip) + ' wks"></div>';
      }
      html += '<div class="g-row"><div class="g-name' + (risky.indexOf(r.name) > -1 ? ' risk' : '') + '" title="' + esc(r.name) + '">' + esc(r.name) + '</div>' +
        '<div class="g-track">' + bars + '</div></div>';
    });

    var gateLabels = tl.gates.map(function (g) {
      var edge = g.at > MKP.TIMELINE.axisMax - 6 ? ';transform:translateX(-100%)' : '';
      return '<span style="left:' + pct(g.at) + edge + '">M' + monthOf(g.at) + ' ' + esc(g.label) + '</span>';
    }).join('');
    html += '<div class="g-footer"><div></div><div class="g-gatelabels">' + gateLabels + '</div></div>';

    var overlay = '<div class="g-overlay">';
    var saved = seqFinish - parFinish;
    if (saved > 0.2) {
      overlay += '<div class="g-saved" style="left:' + pct(parFinish) + ';width:' + pct(saved) + '"><span>' +
        (state.mode === 'par' ? '~' + Math.round(saved) + ' mo saved' : '+' + Math.round(saved) + ' mo') + '</span></div>';
    }
    tl.gates.forEach(function (g) { overlay += '<div class="g-gate" style="left:' + pct(g.at) + '"><i></i></div>'; });
    overlay += '<div class="g-today" style="left:' + pct(MKP.TIMELINE.today) + '"><span>Today · M5</span></div></div>';

    var g = $('#gantt');
    g.innerHTML = html + overlay;
    g.setAttribute('aria-label', (state.mode === 'par' ? 'Parallelized' : 'Sequential') + ' contracting timeline. Phase 1 readiness at Month ' + monthOf(tl.finish) + '.');
    renderSim(tl, parFinish, seqFinish);
  }

  function renderSim(tl, parFinish, seqFinish) {
    var slider = $('#slip');
    slider.value = state.slip;
    slider.style.setProperty('--p', (state.slip / 12 * 100) + '%');
    $('#slip-out').textContent = '+' + state.slip + ' wks';
    $$('.seg-btn').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.mode === state.mode)); });

    var base = computeTimeline(state.mode, 0);
    var impactWeeks = Math.round((tl.finish - base.finish) * MKP.TIMELINE.weeksPerMonth);
    var buf = tl.bufferWeeks;
    var used = Math.min(state.slip, buf);
    var usedPct = buf > 0 ? Math.min(100, used / buf * 100) : 100;
    var s2 = Math.floor(tl.stage2Start + 1e-6) + 1;
    var base2 = Math.floor(base.stage2Start + 1e-6) + 1;
    var p1 = monthOf(tl.finish);
    var html;

    if (impactWeeks === 0) {
      html = '<div class="callout callout-ok"><div class="callout-title"><span class="big">0 wks</span> program date impact</div>' +
        (state.slip === 0
          ? '<p>Stage 2 starts on time at <b>Month ' + s2 + '</b>; Phase 1 readiness at <b>Month ' + p1 + '</b>.</p>'
          : '<p><b>+' + state.slip + ' wk</b> animal slip fully absorbed. Stage 2 still starts at <b>Month ' + s2 + '</b>; Phase 1 readiness holds at <b>Month ' + p1 + '</b>.</p>') +
        (state.mode === 'par'
          ? '<p>Starting contracting at Month 5 absorbs up to <b>4 months</b> of total animal lead time before Stage 2 start moves.</p>'
          : '');
    } else {
      html = '<div class="callout callout-warn"><div class="callout-title"><span class="big">+' + impactWeeks + ' wks</span> program date impact</div>' +
        '<p>Stage 2 start slips <b>+' + impactWeeks + ' wks</b>' + (s2 !== base2 ? ' (Month ' + base2 + ' → ' + s2 + ')' : ' (late Month ' + s2 + ')') + '; Histology, GMP, GLP Tox, IND and Phase 1 cascade right. Phase 1 readiness moves to <b>Month ' + p1 + '</b>.</p>' +
        (state.mode === 'par'
          ? '<p>The ~' + Math.round(buf) + '-wk buffer from Month 5 contracting is used up; only ' + (state.slip - Math.round(buf)) + ' wk' + (state.slip - Math.round(buf) === 1 ? '' : 's') + ' of the ' + state.slip + '-wk slip reach the program date.</p>'
          : '<p>Sequential contracting reserves animals only after the Month 9 gate, so almost the full slip passes straight through to every downstream vendor. Switch to parallel to compare.</p>');
    }
    html += '<div class="buffer"><div class="buffer-bar"><i style="width:' + usedPct + '%;background:' + (tl.over ? 'var(--amber)' : 'var(--teal)') + '"></i></div>' +
      '<div class="buffer-meta"><span>' + (buf < 1.5 ? 'No lead-time buffer (animals reserved after Month 9 gate)' : 'Lead-time buffer used: ' + Math.round(used) + ' of ' + Math.round(buf) + ' wks') + '</span>' +
      '<span>Program finish: Month ' + p1 + (state.mode === 'par' ? ' vs. ' + monthOf(seqFinish) + ' sequential' : ' vs. ' + monthOf(parFinish) + ' parallel') + '</span></div></div></div>';
    $('#sim-callout').innerHTML = html;
  }

  /* ---- vendor tracker ---- */
  function filteredVendors() {
    return state.vendors.filter(function (v) {
      var okStage = state.stageFilter === 'All' || stageNum(v.Stage) === stageNum(state.stageFilter);
      var okStatus = state.statusFilter === 'All' || statusKind(v.Status) === statusKind(state.statusFilter);
      return okStage && okStatus;
    });
  }
  function renderPills() {
    function count(fn) { return state.vendors.filter(fn).length; }
    var stages = ['All', 'Stage 1', 'Stage 2', 'Stage 3'];
    var statuses = ['All', 'On Track', 'At Risk', 'Queued'];
    $('#stage-pills').innerHTML = stages.map(function (s) {
      var n = s === 'All' ? state.vendors.length : count(function (v) { return stageNum(v.Stage) === stageNum(s); });
      return '<button class="pill" data-filter="stage" data-value="' + s + '" aria-pressed="' + (state.stageFilter === s) + '">' + s + '<span class="n">' + n + '</span></button>';
    }).join('');
    $('#status-pills').innerHTML = statuses.map(function (s) {
      var n = s === 'All' ? state.vendors.length : count(function (v) { return statusKind(v.Status) === statusKind(s); });
      return '<button class="pill" data-filter="status" data-value="' + s + '" aria-pressed="' + (state.statusFilter === s) + '">' + s + '<span class="n">' + n + '</span></button>';
    }).join('');
  }
  function statusPill(v) {
    var k = statusKind(v.Status);
    return '<span class="status status-' + k + '">' + esc(statusLabel(k) || v.Status || '—') + '</span>';
  }
  function stageTag(v) {
    var n = stageNum(v.Stage);
    return '<span class="stage-tag" style="--c:' + (STAGE_COLORS[n] || 'var(--gray)') + '"><i></i>' + esc(v.Stage || '—') + '</span>';
  }
  function renderVendors() {
    renderPills();
    var list = filteredVendors();
    $('#vendor-rows').innerHTML = list.map(function (v) {
      var idx = state.vendors.indexOf(v);
      var si = stepIndex(v.CurrentStep);
      var mini = MKP.STEPS.map(function (_, i) { return '<i class="' + (i < si ? 'done' : i === si ? 'cur' : '') + '"></i>'; }).join('');
      return '<tr tabindex="0" data-idx="' + idx + '" class="' + (statusKind(v.Status) === 'risk' ? 'row-risk' : '') + (v.Vendor === state.selectedVendor ? ' row-selected' : '') + '" aria-label="Open details for ' + esc(v.Vendor) + '">' +
        '<td class="c-vendor"><div class="v-name">' + esc(v.Vendor) + '</div><div class="v-type">' + esc(v.VendorType) + '</div></td>' +
        '<td class="c-stage">' + stageTag(v) + '</td>' +
        '<td class="c-step"><div class="step-text">' + esc(v.CurrentStep || '—') + '</div><div class="mini-steps" aria-hidden="true">' + mini + '</div></td>' +
        '<td class="c-status">' + statusPill(v) + '</td>' +
        '<td class="c-tat td-muted">' + esc(v.TurnaroundTime || '—') + '</td>' +
        '<td class="c-next td-muted">' + esc(v.NextMilestone || '—') + '</td></tr>';
    }).join('');
    $('#vendor-empty').hidden = list.length > 0;
  }
  function renderBadge() {
    var b = $('#sync-badge');
    b.className = 'badge';
    if (state.source === 'sheet') {
      b.classList.add('synced');
      b.textContent = 'Synced with Google Sheet · ' + state.syncedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } else if (state.source === 'error') {
      b.classList.add('error');
      b.textContent = 'Sync failed · Using Built-in Month 5 Snapshot';
    } else if (state.source === 'loading') {
      b.classList.add('loading');
      b.textContent = 'Syncing Google Sheet…';
    } else {
      b.textContent = 'Using Built-in Month 5 Snapshot';
    }
  }

  /* ---- drawer ---- */
  function openDrawer(idx, trigger) {
    var v = state.vendors[idx];
    if (!v) return;
    state.drawerReturn = trigger || document.activeElement;
    var k = statusKind(v.Status);
    var si = stepIndex(v.CurrentStep);
    $('#drawer-kicker').textContent = (v.VendorType || 'Vendor') + ' · ' + (v.Stage || '');
    $('#drawer-title').textContent = v.Vendor;
    var steps = MKP.STEPS.map(function (s, i) {
      var cls = i < si ? 'done' : i === si ? 'cur' : '';
      return '<li class="' + cls + '"><span class="dot">' + (i < si ? '✓' : '') + '</span>' + esc(s) + '</li>';
    }).join('');
    var hasBlocker = !isNone(v.Blocker);
    var blockerCard = hasBlocker
      ? '<div class="bm bm-block' + (k === 'risk' ? ' hero' : '') + '"><h5>⚠ Blocker</h5><p>' + esc(v.Blocker) + '</p></div>'
      : '<div class="bm bm-none"><h5>Blocker</h5><p class="muted">None reported.</p></div>';
    var mitCard = v.Mitigation ? '<div class="bm bm-mit' + (k === 'risk' ? ' hero' : '') + '"><h5>' + (hasBlocker ? '✓ Mitigation' : '✓ Status note') + '</h5><p>' + esc(v.Mitigation) + '</p></div>' : '';

    $('#drawer-body').innerHTML =
      '<div class="d-meta">' + statusPill(v) + stageTag(v) + '</div>' +
      (k === 'risk' ? blockerCard + mitCard + '<div style="height:10px"></div>' : '') +
      '<div class="d-section"><h4>Scope</h4><p>' + esc(v.ScopeSummary || '—') + '</p></div>' +
      '<div class="d-section"><h4>Step progress · ' + esc(v.CurrentStep || 'Not started') + '</h4><ol class="steps' + (k === 'risk' ? ' risk' : '') + '">' + steps + '</ol></div>' +
      '<div class="d-section facts"><div class="fact"><span>Turnaround</span><b>' + esc(v.TurnaroundTime || '—') + '</b></div>' +
      '<div class="fact"><span>Next milestone</span><b>' + esc(v.NextMilestone || '—') + '</b></div></div>' +
      (k === 'risk' ? '' : '<div class="d-section"><h4>Blocker &amp; mitigation</h4>' + blockerCard + mitCard + '</div>') +
      '<button class="btn btn-ghost d-sc-link" id="drawer-sc">' + (MKP.SCORECARDS[v.Vendor] ? 'View selection scorecard ↓' : 'Selection status ↓') + '</button>';

    var scrim = $('#scrim'), drawer = $('#drawer');
    scrim.hidden = false;
    requestAnimationFrame(function () { scrim.classList.add('show'); drawer.classList.add('open'); });
    drawer.setAttribute('aria-hidden', 'false');
    drawer.scrollTop = 0; $('#drawer-body').scrollTop = 0;
    setTimeout(function () { $('#drawer-close').focus(); }, 50);
  }
  function closeDrawer() {
    var scrim = $('#scrim'), drawer = $('#drawer');
    if (!drawer.classList.contains('open')) return;
    drawer.classList.remove('open'); scrim.classList.remove('show');
    drawer.setAttribute('aria-hidden', 'true');
    setTimeout(function () { scrim.hidden = true; }, 300);
    if (state.drawerReturn && state.drawerReturn.focus) state.drawerReturn.focus();
  }

  /* ---- risk register & assumptions ---- */
  function renderRisks() {
    $('#risk-rows').innerHTML = MKP.RISKS.map(function (r) {
      return '<tr><td class="r-risk">' + esc(r.risk) + '</td><td class="td-muted">' + esc(r.control) + '</td>' +
        '<td><span class="stage-tag" style="--c:' + STAGE_COLORS[r.stage] + '"><i></i>Stage ' + r.stage + '</span></td></tr>';
    }).join('');
    $('#assumptions').innerHTML = MKP.ASSUMPTIONS.map(function (a) {
      return '<li><b>' + esc(a.title) + '</b><span>' + esc(a.body) + '</span></li>';
    }).join('');
  }

  /* ---- vendor selection scorecards ---- */
  function scoreTotal(S, v) {
    return v.scores.reduce(function (sum, sc, i) { return sum + sc * S.criteria[i].weight; }, 0) / 5;
  }
  function selectVendor(name) {
    state.selectedVendor = name;
    renderScorecard();
    $$('#vendor-rows tr').forEach(function (tr) {
      var v = state.vendors[+tr.dataset.idx];
      tr.classList.toggle('row-selected', !!v && v.Vendor === name);
    });
  }
  function renderScorecard() {
    var awarded = state.vendors.filter(function (v) { return MKP.SCORECARDS[v.Vendor]; });
    // fall back to the first awarded vendor if the selection is gone (e.g. after a sheet sync)
    var known = state.vendors.some(function (v) { return v.Vendor === state.selectedVendor; });
    if (!known) state.selectedVendor = awarded.length ? awarded[0].Vendor : null;
    var name = state.selectedVendor;
    var vendor = state.vendors.filter(function (v) { return v.Vendor === name; })[0];
    var S = MKP.SCORECARDS[name];

    $('#sc-chips').innerHTML = awarded.map(function (v) {
      return '<button class="pill" data-sc="' + esc(v.Vendor) + '" aria-pressed="' + (v.Vendor === name) + '">' + esc(v.Vendor) + '</button>';
    }).join('');
    $('#sc-title').textContent = name ? name + ' selection' : '';

    if (!S) {
      $('#sc-note').textContent = '';
      $('#scorecard').innerHTML = '<div class="sc-empty"><p class="sc-empty-title">' + (vendor ? esc(vendor.Vendor) + ': selection not started' : 'No scorecards yet') + '</p>' +
        '<p>' + (vendor && vendor.NextMilestone ? 'Next: ' + esc(vendor.NextMilestone) + '. ' : '') +
        'Criteria and weights are locked before the RFI goes out, then candidates are scored against them.</p></div>';
      return;
    }
    $('#sc-note').textContent = S.note;
    var ranked = S.vendors.slice().sort(function (a, b) { return scoreTotal(S, b) - scoreTotal(S, a); });
    var head = '<tr><th scope="col">Criterion</th><th scope="col" class="num">Weight</th>' +
      ranked.map(function (v, i) {
        return '<th scope="col" class="sc-v' + (i === 0 ? ' win' : '') + '">' + esc(v.name) +
          '<em>' + esc(v.label) + '</em><span>' + esc(v.role) + '</span></th>';
      }).join('') + '</tr>';
    var rows = S.criteria.map(function (c, ci) {
      return '<tr><td>' + esc(c.name) + '</td><td class="num td-muted">' + c.weight + '%</td>' +
        ranked.map(function (v, i) {
          var sc = v.scores[ci];
          var dots = '';
          for (var k = 1; k <= 5; k++) dots += '<i class="' + (k <= sc ? 'on' : '') + '"></i>';
          return '<td class="sc-cell' + (i === 0 ? ' win' : '') + (sc <= 2 ? ' low' : '') + '"><span class="dots" aria-label="' + sc + ' of 5">' + dots + '</span></td>';
        }).join('') + '</tr>';
    }).join('');
    var total = '<tr class="sc-total"><td>Weighted score</td><td class="num td-muted">100%</td>' +
      ranked.map(function (v, i) {
        var t = scoreTotal(S, v);
        return '<td class="sc-cell' + (i === 0 ? ' win' : '') + '"><b>' + t.toFixed(0) + '</b><span class="sc-bar"><i style="width:' + t + '%"></i></span></td>';
      }).join('') + '</tr>';
    var gaps = '<tr class="sc-gaps"><td>Gaps &amp; non-answers flagged</td><td></td>' +
      ranked.map(function (v, i) {
        return '<td class="' + (i === 0 ? 'win' : '') + '"><ul>' + v.gaps.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></td>';
      }).join('') + '</tr>';
    $('#scorecard').innerHTML = '<div class="sc-scroll"><table class="sctable"><thead>' + head + '</thead><tbody>' + rows + total + gaps + '</tbody></table></div>' +
      '<p class="sc-foot">' + esc(S.foot) + '</p>';
  }

  /* ---- growth factor popover ---- */
  var gfTrigger = null;
  function openGF(btn) {
    var key = btn.dataset.gf, g = MKP.GROWTH_FACTORS[key];
    if (!g) return;
    if (gfTrigger === btn) { closeGF(); return; }
    if (gfTrigger) gfTrigger.setAttribute('aria-expanded', 'false');
    gfTrigger = btn;
    btn.setAttribute('aria-expanded', 'true');
    $('#gf-pop-abbr').textContent = key;
    $('#gf-pop-title').textContent = g.name;
    $('#gf-pop-body').innerHTML =
      '<div class="gf-sec"><h4>What it is</h4><p>' + esc(g.what) + '</p></div>' +
      '<div class="gf-sec"><h4>How it works in wound healing</h4><p>' + esc(g.how) + '</p></div>' +
      '<div class="gf-sec gf-why"><h4>Why it matters for this program</h4><p>' + esc(g.why) + '</p></div>';
    var pop = $('#gf-pop');
    pop.hidden = false;
    positionGF();
    $('#gf-pop-close').focus({ preventScroll: true });
  }
  function positionGF() {
    if (!gfTrigger) return;
    var pop = $('#gf-pop'), r = gfTrigger.getBoundingClientRect();
    if (window.innerWidth <= 720) { pop.style.left = pop.style.top = pop.style.width = ''; return; }  // CSS bottom sheet
    var vw = document.documentElement.clientWidth, w = Math.min(360, vw - 32);
    pop.style.width = w + 'px';
    var left = Math.min(Math.max(16, r.left + r.width / 2 - w / 2), vw - w - 16);
    var ph = pop.offsetHeight;
    var below = r.bottom + 10, above = r.top - 10 - ph;
    var top = (below + ph > window.innerHeight - 8 && above > 8) ? above : below;
    pop.style.left = (left + window.scrollX) + 'px';
    pop.style.top = (top + window.scrollY) + 'px';
  }
  function closeGF() {
    $('#gf-pop').hidden = true;
    if (gfTrigger) { gfTrigger.setAttribute('aria-expanded', 'false'); gfTrigger.focus({ preventScroll: true }); }
    gfTrigger = null;
  }

  /* ---- program update generator ---- */
  function buildUpdate() {
    var m = metrics();
    var tl = computeTimeline(state.mode, state.slip);
    var base = computeTimeline(state.mode, 0);
    var impactWeeks = Math.round((tl.finish - base.finish) * MKP.TIMELINE.weeksPerMonth);
    var src = state.source === 'sheet' ? 'Google Sheet (synced ' + state.syncedAt.toLocaleDateString() + ')' : 'built-in Month 5 snapshot';
    var rag = m.risk.length ? 'AMBER' : 'GREEN';
    var L = [];
    L.push('MKP SECRETOME PROGRAM: MONTH 5 UPDATE');
    L.push('Source: ' + src + ' · Plan: ' + (state.mode === 'par' ? 'parallelized' : 'sequential') + ' contracting');
    L.push('');
    L.push('OVERALL: ' + rag);
    if (m.risk.length) {
      L.push(m.risk.length + ' vendor' + (m.risk.length > 1 ? 's' : '') + ' at risk (' + m.risk.map(function (v) { return v.Vendor; }).join(', ') + '). ' +
        (impactWeeks === 0 ? 'Mitigation in place; no change to program dates.' : 'Current scenario moves program dates by +' + impactWeeks + ' wks.'));
    } else {
      L.push('All vendors on track or queued as planned.');
    }
    L.push(m.active + ' of ' + m.total + ' vendors in active execution. Next gate: Month ' + monthOf(m.nextGate.at) + ' (' + m.nextGate.label + ').');
    L.push('Phase 1 readiness: Month ' + monthOf(tl.finish) + (impactWeeks ? ' (+' + impactWeeks + ' wks vs. plan)' : ' (on plan)') + '. Parallel contracting saves ~' + Math.round(m.saved) + ' months vs. sequential.');
    if (state.slip > 0) L.push('Scenario modeled: +' + state.slip + '-wk animal lead-time slip at the Wound-Healing CRO.');
    L.push('');
    MKP.STAGES.forEach(function (st) {
      var vs = state.vendors.filter(function (v) { return stageNum(v.Stage) === st.id; });
      L.push('STAGE ' + st.id + ': ' + st.title.toUpperCase() + ' (' + st.months + ')');
      if (!vs.length) L.push('  No vendors listed.');
      vs.forEach(function (v) {
        var k = statusKind(v.Status);
        L.push('  • ' + v.Vendor + ' [' + (statusLabel(k) || v.Status || '—') + ']: ' + (v.CurrentStep || '—') + '. Next: ' + (v.NextMilestone || '—'));
      });
      L.push('');
    });
    if (m.risk.length) {
      L.push('RISKS & MITIGATIONS');
      m.risk.forEach(function (v) {
        L.push('  • ' + v.Vendor);
        if (!isNone(v.Blocker)) L.push('    Issue: ' + v.Blocker);
        if (v.Mitigation) L.push('    Mitigation: ' + v.Mitigation);
      });
      L.push('');
    }
    L.push('DECISIONS NEEDED');
    var d = 1;
    m.risk.forEach(function (v) { L.push('  ' + (d++) + '. Approve mitigation spend for ' + v.Vendor + ' (see above).'); });
    L.push('  ' + (d++) + '. Confirm potency acceptance threshold with science lead ahead of the Month ' + monthOf(m.nextGate.at) + ' gate.');
    L.push('  ' + (d++) + '. Confirm appetite to keep qualifying Stage 3 vendors before the Stage 2 readout (GMP CDMO RFI planned for Month 15).');
    L.push('');
    L.push('Prepared by Joy C. Atwell, M.S. · Drafted from the program tracker.');
    return L.join('\n');
  }
  function openUpdate() {
    $('#update-kicker').textContent = 'Draft · ' + new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    $('#update-text').value = buildUpdate();
    $('#update-msg').textContent = '';
    $('#update-modal').hidden = false;
    setTimeout(function () { $('#btn-copy-update').focus(); }, 30);
  }
  function closeUpdate() { $('#update-modal').hidden = true; $('#btn-update').focus(); }
  function copyUpdate() {
    var ta = $('#update-text'), msg = $('#update-msg');
    function fallback() {
      ta.focus(); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      msg.textContent = ok ? 'Copied.' : 'Select the text and copy it manually.';
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(ta.value).then(function () { msg.textContent = 'Copied.'; }, fallback);
    } else fallback();
  }

  /* ---- modal ---- */
  function openModal() {
    $('#modal').hidden = false;
    $('#sheet-url').value = lsGet(LS_URL) || MKP.DEFAULT_SHEET_URL || '';
    setModalMsg(state.source === 'sheet' ? 'Currently synced with your sheet.' : state.source === 'error' ? 'Last sync failed. Showing the built-in snapshot.' : '', state.source === 'error' ? 'err' : state.source === 'sheet' ? 'ok' : '');
    setTimeout(function () { $('#sheet-url').focus(); }, 30);
  }
  function closeModal() { $('#modal').hidden = true; $('#btn-sync').focus(); }

  /* ---- tabs ---- */
  var VIEWS = ['about', 'dashboard', 'vendors'];  // tab order; default view is still 'dashboard'
  function showView(name, push) {
    if (VIEWS.indexOf(name) < 0) name = 'dashboard';
    if (gfTrigger) { gfTrigger.setAttribute('aria-expanded', 'false'); gfTrigger = null; $('#gf-pop').hidden = true; }
    VIEWS.forEach(function (v) {
      $('#view-' + v).hidden = v !== name;
      var t = $('#tab-' + v);
      t.setAttribute('aria-selected', String(v === name));
      t.tabIndex = v === name ? 0 : -1;
    });
    if (push) {
      if (history.replaceState) history.replaceState(null, '', '#' + name); else location.hash = name;
    }
  }

  function renderAllData() {
    renderKPIs();
    renderStages();
    renderGantt();
    renderVendors();
    renderBadge();
    renderRisks();
    renderScorecard();
  }

  /* ---------------- events ---------------- */
  function bind() {
    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () { showView(t.dataset.view, true); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      t.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var i = VIEWS.indexOf(t.dataset.view) + (e.key === 'ArrowRight' ? 1 : -1);
        var next = VIEWS[(i + VIEWS.length) % VIEWS.length];
        showView(next, true); $('#tab-' + next).focus();
      });
    });
    window.addEventListener('hashchange', function () { showView(location.hash.slice(1)); });

    $('#stages').addEventListener('click', function (e) {
      var b = e.target.closest('.stage-btn');
      if (!b) return;
      var id = +b.dataset.stage;
      state.openStage = state.openStage === id ? null : id;
      // toggle in place (keeps animation smooth instead of re-rendering)
      MKP.STAGES.forEach(function (s) {
        var open = state.openStage === s.id;
        var card = $('.stage-btn[data-stage="' + s.id + '"]').closest('.stage');
        var deep = $('#deep-' + s.id);
        card.dataset.open = open; deep.dataset.open = open;
        if (open) deep.removeAttribute('inert'); else deep.setAttribute('inert', '');
        var btn = $('.stage-btn', card);
        btn.setAttribute('aria-expanded', open);
        btn.textContent = open ? 'Collapse ▴' : 'View Deep-Dive Plan ▾';
      });
      if (state.openStage) {
        var deep = $('#deep-' + state.openStage);
        setTimeout(function () {
          var r = deep.getBoundingClientRect();
          if (r.top > window.innerHeight - 120 || r.top < 60) deep.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 250);
      }
    });

    $$('.seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.mode = b.dataset.mode; renderGantt(); });
    });
    $('#slip').addEventListener('input', function (e) { state.slip = +e.target.value; renderGantt(); });
    $$('.presets .chip').forEach(function (c) {
      c.addEventListener('click', function () { state.slip = +c.dataset.slip; renderGantt(); });
    });

    document.addEventListener('click', function (e) {
      var p = e.target.closest('.pill[data-filter]');
      if (!p) return;
      if (p.dataset.filter === 'stage') state.stageFilter = p.dataset.value; else state.statusFilter = p.dataset.value;
      renderVendors();
    });
    $('#vendor-rows').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-idx]');
      if (!tr) return;
      selectVendor(state.vendors[+tr.dataset.idx].Vendor);
      openDrawer(+tr.dataset.idx, tr);
    });
    $('#vendor-rows').addEventListener('keydown', function (e) {
      var tr = e.target.closest('tr[data-idx]');
      if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectVendor(state.vendors[+tr.dataset.idx].Vendor); openDrawer(+tr.dataset.idx, tr); }
    });
    $('#drawer-close').addEventListener('click', closeDrawer);
    $('#sc-chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sc]');
      if (b) selectVendor(b.dataset.sc);
    });
    $('#drawer-body').addEventListener('click', function (e) {
      if (!e.target.closest('#drawer-sc')) return;
      closeDrawer();
      setTimeout(function () { $('#scorecard-head').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 320);
    });
    $('#scrim').addEventListener('click', closeDrawer);

    $('#btn-template').addEventListener('click', downloadTemplate);
    $('#btn-sync').addEventListener('click', openModal);
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });
    $('#btn-do-sync').addEventListener('click', function () {
      var url = $('#sheet-url').value.trim();
      if (!url) { setModalMsg('Paste a published Google Sheets CSV link first.', 'err'); return; }
      try { toCsvUrl(url); } catch (err) { setModalMsg(err.message, 'err'); return; }
      lsSet(LS_URL, url);
      syncFrom(url, true);
    });
    $('#sheet-url').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#btn-do-sync').click(); });
    $('#btn-reset').addEventListener('click', function () {
      lsDel(LS_URL);
      if (MKP.DEFAULT_SHEET_URL) {
        // back to the program's default Google Sheet (built-in data stays the fallback)
        $('#sheet-url').value = MKP.DEFAULT_SHEET_URL;
        syncFrom(MKP.DEFAULT_SHEET_URL, true);
        return;
      }
      $('#sheet-url').value = '';
      state.vendors = MKP.DEFAULT_VENDORS.slice();
      state.source = 'default';
      state.syncedAt = null;
      renderAllData();
      setModalMsg('Reset to the built-in Month 5 snapshot. Saved link cleared.', 'ok');
    });

    $$('.more-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var open = b.getAttribute('aria-expanded') !== 'true';
        var panel = document.getElementById(b.getAttribute('aria-controls'));
        b.setAttribute('aria-expanded', String(open));
        panel.dataset.open = String(open);
        if (open) panel.removeAttribute('inert'); else panel.setAttribute('inert', '');
      });
    });
    $$('.gf').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openGF(b); }); });
    $('#gf-pop-close').addEventListener('click', closeGF);
    document.addEventListener('click', function (e) {
      if (gfTrigger && !e.target.closest('#gf-pop') && !e.target.closest('.gf')) closeGF();
    });
    window.addEventListener('resize', positionGF);

    $('#btn-update').addEventListener('click', openUpdate);
    $('#update-close').addEventListener('click', closeUpdate);
    $('#update-modal').addEventListener('click', function (e) { if (e.target.id === 'update-modal') closeUpdate(); });
    $('#btn-copy-update').addEventListener('click', copyUpdate);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('#gf-pop').hidden) closeGF();
      else if (!$('#update-modal').hidden) closeUpdate();
      else if (!$('#modal').hidden) closeModal();
      else closeDrawer();
    });
  }

  /* ---------------- boot ---------------- */
  bind();
  showView(location.hash.slice(1) || 'dashboard');
  renderAllData();
  // a link pasted in this browser overrides the program default; built-in data is the fallback
  var sheetUrl = lsGet(LS_URL) || MKP.DEFAULT_SHEET_URL;
  if (sheetUrl) syncFrom(sheetUrl, false);

  /* exposed for quick console checks */
  MKP._test = { parseCSV: parseCSV, toCSV: toCSV, rowsToVendors: rowsToVendors, computeTimeline: computeTimeline, toCsvUrl: toCsvUrl };
})();
