// Token Launch Radar — dashboard v2. Renders window.RADAR (written by
// main.ts from the sealed snapshot) with no network: SVG charts, presets,
// a 2–3 protocol comparison view, per-row score breakdowns, risk ratings
// and costed farm economics. Deep links: ?detail=<slug>, ?preset=<name>,
// ?compare=<slug>,<slug>, ?category=<name>, ?chain=<name>, ?watchlist=1,
// ?q=<text>, ?sort=<key>. Ranked value is expected value: value-if-launched
// x launch-odds, soft-capped — see the methodology section on the page.
(function () {
  'use strict';
  var D = window.RADAR;
  var root = document.getElementById('board');
  if (!D || !D.rows) { root.innerHTML = '<p class="empty">No radar data loaded.</p>'; return; }
  var rows = D.rows, live = D.live || [];
  var params = new URLSearchParams(location.search);
  var state = {
    q: params.get('q') || '', category: params.get('category') || '',
    chain: params.get('chain') || '', tvl: params.get('tvl') || '',
    watchlist: params.get('watchlist') === '1',
    sort: params.get('sort') || 'rank', detail: params.get('detail') || '',
    preset: params.get('preset') || '',
    compare: (params.get('compare') || '').split(',').filter(function (s) { return s; }).slice(0, 3)
  };
  var topImplied = rows.length ? rows[0].implied_value_usd : 1;
  var bySlug = {};
  rows.forEach(function (r) { bySlug[r.slug] = r; });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function full(n) { return n == null ? '—' : '$' + Math.round(n).toLocaleString('en-US'); }
  function pct(n) { if (n == null) return '—'; return (n > 0 ? '+' : '') + n.toFixed(1) + '%'; }
  function pct2(n) { return (n * 100).toFixed(0) + '%'; }
  function age(n) { if (n == null) return 'unknown'; if (n < 30) return n + 'd'; if (n < 365) return Math.round(n / 30) + 'mo'; return (n / 365).toFixed(1) + 'y'; }
  function uniq(list) { var out = []; list.forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); }); return out.sort(); }
  function log10(n) { return Math.log(n) / Math.LN10; }

  var categories = uniq(rows.map(function (r) { return r.category; }));
  var chains = uniq([].concat.apply([], rows.map(function (r) { return r.chains; })));

  function applyPreset(name) {
    state.preset = name;
    state.watchlist = false; state.sort = 'rank'; state.q = ''; state.category = ''; state.tvl = '';
    if (name === 'top10') { state.sort = 'rank'; }
    if (name === 'watchlist') { state.watchlist = true; }
    if (name === 'growth') { state.sort = 'growth'; }
    if (name === 'farm') { state.sort = 'farm'; }
    if (name === 'odds') { state.sort = 'odds'; }
    if (name === 'lowrisk') { state.sort = 'risk'; }
  }
  if (state.preset) applyPreset(state.preset);

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var list = rows.filter(function (r) {
      if (state.watchlist && !r.watchlist) return false;
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.tvl === 'huge' && r.tvl_usd < 1e9) return false;
      if (state.tvl === 'large' && (r.tvl_usd < 1e8 || r.tvl_usd >= 1e9)) return false;
      if (state.tvl === 'mid' && (r.tvl_usd < 5e7 || r.tvl_usd >= 1e8)) return false;
      if (state.tvl === 'small' && r.tvl_usd >= 5e7) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var key = state.sort;
    var riskOrd = { Low: 0, Medium: 1, High: 2 };
    list.sort(function (a, b) {
      if (key === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (key === 'growth') return (b.change_7d || 0) - (a.change_7d || 0);
      if (key === 'age') return (b.age_days || 0) - (a.age_days || 0);
      if (key === 'implied') return b.implied_value_usd - a.implied_value_usd;
      if (key === 'farm') return b.farm_value_per_hour_usd - a.farm_value_per_hour_usd;
      if (key === 'odds') return b.odds - a.odds;
      if (key === 'risk') return (riskOrd[a.risk] - riskOrd[b.risk]) || (b.implied_value_usd - a.implied_value_usd);
      return a.rank - b.rank;
    });
    if (state.preset === 'top10') list = list.slice(0, 10);
    return list;
  }

  // ---- SVG charts (no network, no libraries) ----
  function top10Chart() {
    var top = rows.slice(0, 10);
    var W = 520, H = 258, labelW = 132, barX = labelW + 8, barW = W - barX - 64;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Top 10 protocols by implied value" class="chart">';
    top.forEach(function (r, i) {
      var y = 8 + i * 25, w = Math.max(3, Math.round(barW * r.implied_value_usd / topImplied));
      s += '<text x="0" y="' + (y + 11) + '" class="cl">' + esc(r.name.length > 20 ? r.name.slice(0, 19) + '…' : r.name) + '</text>' +
        '<rect x="' + barX + '" y="' + y + '" width="' + w + '" height="15" rx="3" class="cb' + (i < 3 ? ' hot' : '') + '"/>' +
        '<text x="' + (barX + w + 6) + '" y="' + (y + 11) + '" class="cv">' + money(r.implied_value_usd) + '</text>';
    });
    return s + '</svg>';
  }
  function categoryChart() {
    var agg = {};
    rows.forEach(function (r) {
      var k = r.category || 'Uncategorised';
      agg[k] = agg[k] || { total: 0, n: 0 };
      agg[k].total += r.implied_value_usd; agg[k].n += 1;
    });
    var arr = Object.keys(agg).map(function (k) { return { k: k, total: agg[k].total, n: agg[k].n }; })
      .sort(function (a, b) { return b.total - a.total; }).slice(0, 8);
    var max = arr.length ? arr[0].total : 1;
    var W = 520, H = 258, labelW = 132, barX = labelW + 8, barW = W - barX - 118;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Implied value by category" class="chart">';
    arr.forEach(function (a, i) {
      var y = 8 + i * 25, w = Math.max(3, Math.round(barW * a.total / max));
      s += '<text x="0" y="' + (y + 11) + '" class="cl">' + esc(a.k.length > 20 ? a.k.slice(0, 19) + '…' : a.k) + '</text>' +
        '<rect x="' + barX + '" y="' + y + '" width="' + w + '" height="15" rx="3" class="cb"/>' +
        '<text x="' + (barX + w + 6) + '" y="' + (y + 11) + '" class="cv">' + money(a.total) + ' · ' + a.n + '</text>';
    });
    return s + '</svg>';
  }
  function scatterChart() {
    var W = 520, H = 258, padL = 44, padB = 26, padT = 10, padR = 10;
    var xs = rows.map(function (r) { return log10(r.tvl_usd); });
    var ys = rows.map(function (r) { return log10(r.implied_value_usd); });
    var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
    var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    function X(v) { return padL + (v - x0) / (x1 - x0) * (W - padL - padR); }
    function Y(v) { return H - padB - (v - y0) / (y1 - y0) * (H - padB - padT); }
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="TVL against implied value, log scales" class="chart">';
    for (var gx = x0; gx <= x1; gx++) s += '<line x1="' + X(gx) + '" y1="' + Y(y0) + '" x2="' + X(gx) + '" y2="' + Y(y1) + '" class="cg"/><text x="' + X(gx) + '" y="' + (H - 8) + '" class="ca">$' + Math.pow(10, gx - 6) + 'M</text>';
    for (var gy = y0; gy <= y1; gy++) s += '<line x1="' + X(x0) + '" y1="' + Y(gy) + '" x2="' + X(x1) + '" y2="' + Y(gy) + '" class="cg"/><text x="4" y="' + (Y(gy) + 4) + '" class="ca">$' + Math.pow(10, gy - 6) + 'M</text>';
    rows.forEach(function (r) {
      s += '<circle cx="' + X(log10(r.tvl_usd)).toFixed(1) + '" cy="' + Y(log10(r.implied_value_usd)).toFixed(1) + '" r="' + (r.watchlist ? 4.2 : 3) + '" class="' + (r.watchlist ? 'dot-w' : 'dot-e') + '"><title>' + esc(r.name) + ' — TVL ' + money(r.tvl_usd) + ', EV ' + money(r.implied_value_usd) + '</title></circle>';
    });
    s += '<text x="' + (W - 118) + '" y="16" class="ca">● watchlist  ● early</text></svg>';
    return s;
  }
  function histChart() {
    var buckets = [0, 0, 0, 0, 0, 0];
    rows.forEach(function (r) {
      var v = r.implied_value_usd;
      var i = v < 1e5 ? 0 : v < 5e5 ? 1 : v < 1e6 ? 2 : v < 2e6 ? 3 : v < 5e6 ? 4 : 5;
      buckets[i]++;
    });
    var labels = ['< $100K', '$100–500K', '$0.5–1M', '$1–2M', '$2–5M', '$5M+'];
    var max = Math.max.apply(null, buckets);
    var W = 520, H = 258, bw = 62, gap = 18;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Distribution of implied values" class="chart">';
    buckets.forEach(function (n, i) {
      var h = Math.max(n ? 6 : 1, Math.round((H - 52) * n / max));
      var x = 14 + i * (bw + gap);
      s += '<rect x="' + x + '" y="' + (H - 30 - h) + '" width="' + bw + '" height="' + h + '" rx="3" class="cb"/>' +
        '<text x="' + (x + bw / 2) + '" y="' + (H - 36 - h) + '" class="cv c">' + n + '</text>' +
        '<text x="' + (x + bw / 2) + '" y="' + (H - 12) + '" class="ca c">' + labels[i] + '</text>';
    });
    return s + '</svg>';
  }

  function riskBadge(r) { return '<span class="risk r-' + r.toLowerCase() + '">' + r + ' risk</span>'; }

  function rowHtml(r) {
    var g = r.change_7d;
    var cls = r.rank === 1 ? 'top1' : (r.rank <= 3 ? 'top3' : '');
    var sel = state.detail === r.slug ? ' sel' : '';
    var cmp = state.compare.indexOf(r.slug) >= 0 ? ' checked' : '';
    return '<tr class="' + sel + '" data-slug="' + esc(r.slug) + '">' +
      '<td><span class="rank ' + cls + '">' + r.rank + '</span></td>' +
      '<td class="name">' + esc(r.name) + '<span class="sub">' + esc(r.slug) + (r.watchlist ? ' · <span class="badge">WATCHLIST</span>' : (r.watchlist_status === 'above-floor' ? ' · <span class="badge above">ABOVE FLOOR</span>' : ' · <span class="badge early">EARLY</span>')) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td>' + esc(r.chains.slice(0, 1).join(', ')) + (r.chains.length > 1 ? ' +' + (r.chains.length - 1) : '') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num ' + (g == null ? '' : (g >= 0 ? 'up' : 'down')) + '">' + pct(g) + '</td>' +
      '<td class="num">' + age(r.age_days) + '</td>' +
      '<td class="num"><b>' + money(r.implied_value_usd) + '</b><div class="bar"><i style="width:' + Math.max(2, Math.round(100 * r.implied_value_usd / topImplied)) + '%"></i></div><span class="sub2">' + money(r.bootstrap_low_usd) + '–' + money(r.bootstrap_high_usd) + '</span></td>' +
      '<td class="num">' + pct2(r.odds) + '</td>' +
      '<td>' + riskBadge(r.risk) + '</td>' +
      '<td class="num">' + money(r.farm_value_per_hour_usd) + '/h</td>' +
      '<td><input type="checkbox" class="cmp" data-slug="' + esc(r.slug) + '"' + cmp + ' aria-label="Compare ' + esc(r.name) + '"></td></tr>';
  }

  function scoreRows(r) {
    function row(label, value, note) {
      return '<tr><td>' + label + '</td><td class="num">' + value + '</td><td>' + note + '</td></tr>';
    }
    var peerNote = r.peer_source === 'category'
      ? 'median of ' + r.peer_count + ' live ' + esc(r.peer_category || '') + ' peers'
      : r.peer_source === 'sector'
        ? 'no category peers — pooled median of ' + r.peer_count + ' live peers in the ' + esc(r.sector || '') + ' sector'
        : 'no category or sector peers — global median';
    return row('Peer multiple', r.peer_multiple.toFixed(2) + '× (raw ' + r.peer_multiple_raw.toFixed(2) + '×, shrunk toward global ' + D.global_multiple.toFixed(2) + '×)', peerNote) +
      row('Size factor', '×' + r.size_factor.toFixed(3), 'TVL ^ fitted exponent ' + D.fit.exponent + ' at $100M reference — fitted on ' + D.fit.n + ' live protocols, R² ' + D.fit.r2) +
      row('Base value', full(r.base_usd), 'peer multiple × TVL × size factor') +
      row('Growth', '×' + r.growth_multiplier.toFixed(2) + ' (' + pct(r.growth_pct) + ')', '7-day TVL change, clamped −60% to +120%, weight 0.45') +
      row('Maturity', '×' + r.maturity_multiplier.toFixed(2), age(r.age_days) + ' with no token recorded') +
      row('Chain breadth', '×' + r.chain_multiplier.toFixed(2), r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's')) +
      row('Value if launched', '<b>' + full(r.value_if_launched_usd) + '</b>', 'base × growth × maturity × chains') +
      row('Launch odds', pct2(r.odds), 'category ' + pct2(r.odds_category) + ' + age ' + pct2(r.odds_age) + ', each smoothed toward the snapshot token share ' + pct2(D.global_token_share)) +
      row('Expected value, raw', full(Math.round(r.value_if_launched_usd * r.odds)), 'value if launched × odds, before the soft cap') +
      row('Implied value (ranked)', '<b>' + full(r.implied_value_usd) + '</b>', 'soft cap C = ' + money(D.soft_cap_usd) + ' pulls every row toward 5% of the board total') +
      row('Bootstrap range', money(r.bootstrap_low_usd) + ' – ' + money(r.bootstrap_high_usd), '10th–90th percentile over 200 resamples of the peer set') +
      row('Farm economics', '$' + r.farm_cost_usd + ' gas · ' + r.farm_hours + 'h · ' + money(r.farm_value_per_hour_usd) + '/h', 'illustrative $/h at 0.01% of implied value — a comparison yardstick, not income');
  }

  function detailHtml(r) {
    var comps = (r.comparables || []).map(function (c) {
      return '<tr><td>' + esc(c.name) + '</td><td class="num">' + money(c.mcap_usd) + '</td><td class="num">' + money(c.tvl_usd) + '</td><td class="num">' + c.multiple.toFixed(2) + '×</td></tr>';
    }).join('');
    var steps = r.farm_steps.map(function (s, i) {
      var parts = s.split(' Cost: ');
      var main = parts[0] || s;
      var ct = parts[1] ? 'Cost: ' + parts[1] : '';
      return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(main) + (ct ? '<div class="ct">' + esc(ct) + '</div>' : '') + '</li>';
    }).join('');
    var statusNote = r.watchlist_status === 'watchlist' ? 'on the $50M watchlist'
      : r.watchlist_status === 'above-floor' ? 'above the $50M floor but NOT on the house watchlist — ranked because the snapshot’s visible rule does not exclude it'
      : 'early radar, below the $50M watchlist floor';
    return '<section class="panel detail" id="detail"><h2>#' + r.rank + ' — ' + esc(r.name) + '</h2>' +
      '<p class="note">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ')) + ' · listed ' + esc(r.listed_at || 'date not reported') +
      ' · ' + statusNote + ' · records no token. ' + riskBadge(r.risk) + '</p>' +
      '<div class="grid">' +
      '<div class="stat"><div class="k">Implied value (EV)</div><div class="v">' + money(r.implied_value_usd) + '</div><div class="s">' + full(r.implied_value_usd) + ' · range ' + money(r.bootstrap_low_usd) + '–' + money(r.bootstrap_high_usd) + '</div></div>' +
      '<div class="stat"><div class="k">Value if launched</div><div class="v">' + money(r.value_if_launched_usd) + '</div><div class="s">× odds ' + pct2(r.odds) + ' = expected value</div></div>' +
      '<div class="stat"><div class="k">TVL</div><div class="v">' + money(r.tvl_usd) + '</div><div class="s">' + full(r.tvl_usd) + ' · 7d ' + pct(r.change_7d) + '</div></div>' +
      '<div class="stat"><div class="k">Farm economics</div><div class="v">' + money(r.farm_value_per_hour_usd) + '/h</div><div class="s">about $' + r.farm_cost_usd + ' gas · ' + r.farm_hours + 'h over the plan</div></div></div>' +
      '<h3>Score breakdown — every component, no black box</h3>' +
      '<table class="mini"><thead><tr><th>Component</th><th class="num">Value</th><th>What it is</th></tr></thead><tbody>' + scoreRows(r) + '</tbody></table>' +
      '<div class="formula">implied = softcap( peer × TVL × (TVL / $100M)<sup>' + D.fit.exponent + '</sup> × growth × maturity × chains × odds )<br>' +
      '<b>' + money(r.implied_value_usd) + '</b> = softcap( ' + r.peer_multiple.toFixed(2) + ' × ' + money(r.tvl_usd) + ' × ' + r.size_factor.toFixed(3) + ' × ' + r.growth_multiplier.toFixed(2) + ' × ' + r.maturity_multiplier.toFixed(2) + ' × ' + r.chain_multiplier.toFixed(2) + ' × ' + pct2(r.odds) + ' )</div>' +
      '<h3>Comparables — live-token peers that price this row</h3>' +
      (comps ? '<table class="mini"><thead><tr><th>Peer (token trades)</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">MCap / TVL</th></tr></thead><tbody>' + comps + '</tbody></table>' +
        '<p class="note">' + (r.peer_source === 'category' ? 'Category peers, median ' + r.peer_multiple_raw.toFixed(2) + '×.' : r.peer_source === 'sector' ? 'No category with 3+ live peers — the ' + esc(r.sector || '') + ' sector pool of ' + r.peer_count + ' live protocols prices this row (median ' + r.peer_multiple_raw.toFixed(2) + '×). Risk Curators are priced this way, not on the bare global median.' : 'No category or sector peers — the global median ' + D.global_multiple.toFixed(2) + '× prices this row.') + ' Multiples are shrunk toward the global median and capped at 0.60×.</p>'
        : '<p class="note">No category peers with a traded token in this snapshot — the global median multiple (' + D.global_multiple.toFixed(2) + '×) prices this row instead.</p>') +
      '<h3 style="margin-top:16px">Farm plan — what to do, what it costs, how long it takes</h3>' +
      '<ol class="steps">' + steps + '</ol>' +
      '<p class="risk">Risk: this is a snapshot estimate, not a promise. Nothing here says a token will be issued, or when. A protocol that records no token may still have one its DefiLlama record does not carry. The farm $/h figure assumes 0.01% of implied value and exists only to compare rows. Never pay to claim, never share a seed phrase, and only farm with funds you can afford to lose.</p></section>';
  }

  function compareHtml() {
    var picked = state.compare.map(function (s) { return bySlug[s]; }).filter(function (r) { return r; });
    if (picked.length < 2) return '';
    var metrics = [
      ['Rank', function (r) { return '#' + r.rank; }],
      ['Implied value (EV)', function (r) { return '<b>' + money(r.implied_value_usd) + '</b>'; }],
      ['Value if launched', function (r) { return money(r.value_if_launched_usd); }],
      ['Launch odds', function (r) { return pct2(r.odds) + ' <span class="note">(cat ' + pct2(r.odds_category) + ', age ' + pct2(r.odds_age) + ')</span>'; }],
      ['Peer multiple', function (r) { return r.peer_multiple.toFixed(2) + '× <span class="note">' + r.peer_source + (r.peer_source === 'sector' ? ' ' + esc(r.sector || '') : '') + ', ' + r.peer_count + ' peers</span>'; }],
      ['TVL', function (r) { return money(r.tvl_usd); }],
      ['7-day growth', function (r) { return pct(r.change_7d); }],
      ['Age, no token', function (r) { return age(r.age_days); }],
      ['Growth × maturity × chains', function (r) { return r.growth_multiplier.toFixed(2) + ' × ' + r.maturity_multiplier.toFixed(2) + ' × ' + r.chain_multiplier.toFixed(2); }],
      ['Size factor', function (r) { return '×' + r.size_factor.toFixed(3); }],
      ['Bootstrap range', function (r) { return money(r.bootstrap_low_usd) + '–' + money(r.bootstrap_high_usd); }],
      ['Risk', function (r) { return riskBadge(r.risk); }],
      ['Farm cost / time', function (r) { return '$' + r.farm_cost_usd + ' · ' + r.farm_hours + 'h'; }],
      ['Farm value / hour', function (r) { return money(r.farm_value_per_hour_usd) + '/h'; }],
      ['Category', function (r) { return esc(r.category || '—'); }],
      ['Chains', function (r) { return esc(r.chains.join(', ')); }]
    ];
    var head = '<tr><th>Metric</th>' + picked.map(function (r) { return '<th>#' + r.rank + ' ' + esc(r.name) + '</th>'; }).join('') + '</tr>';
    var body = metrics.map(function (m) {
      return '<tr><td>' + m[0] + '</td>' + picked.map(function (r) { return '<td class="num">' + m[1](r) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<section class="panel" id="compare"><h2>Compare — ' + picked.length + ' protocols side by side</h2>' +
      '<p class="note">Tick up to 3 rows in the board to compare them. Same model, same snapshot, every component visible.</p>' +
      '<table class="mini cmp-t"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></section>';
  }

  function render() {
    var list = filtered();
    var detail = state.detail ? bySlug[state.detail] : null;
    var opts = function (items, cur, all) {
      return '<option value="">' + all + '</option>' + items.map(function (x) { return '<option' + (cur === x ? ' selected' : '') + ' value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('');
    };
    var liveRows = live.map(function (p) {
      return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.category || '—') + '</td><td class="num">' + money(p.mcap_usd) + '</td><td class="num">' + money(p.tvl_usd) + '</td><td class="num">' + (p.multiple == null ? '—' : p.multiple.toFixed(2) + '×') + '</td></tr>';
    }).join('');
    var peerRows = (D.peers || []).map(function (p) {
      return '<tr><td>' + esc(p.category) + '</td><td class="num">' + p.n + '</td><td class="num">' + p.raw_median.toFixed(2) + '×</td><td class="num">' + p.median.toFixed(2) + '×</td><td>' + esc(p.source) + '</td></tr>';
    }).join('');
    var presets = [
      ['all', 'All 198'], ['top10', 'Top 10'], ['watchlist', 'Watchlist only'],
      ['growth', 'Highest growth'], ['farm', 'Best farm value'], ['odds', 'Highest odds'], ['lowrisk', 'Lowest risk']
    ].map(function (pr) {
      return '<button class="preset' + (state.preset === pr[0] || (pr[0] === 'all' && !state.preset) ? ' on' : '') + '" data-preset="' + pr[0] + '">' + pr[1] + '</button>';
    }).join('');
    var accounted = '<table class="mini"><thead><tr><th>Bucket</th><th class="num">Protocols</th><th>What it means</th></tr></thead><tbody>' +
      '<tr><td>Ranked on the board</td><td class="num">' + D.board_size + '</td><td>every rankable pre-token protocol: ' + D.watchlist_size + ' watchlist + ' + D.early_size + ' early + ' + D.above_floor_size + ' above the floor, not on the watchlist</td></tr>' +
      '<tr><td>Record a token — set aside</td><td class="num">' + D.records_token_size + '</td><td>their tokens already trade; they price the board, they are never ranked</td></tr>' +
      '<tr><td>Pre-token, not rankable</td><td class="num">' + D.pre_token_excluded_size + '</td><td>excluded by the watchlist rule (bridged / staked / versioned / exchange products) — listed below with the reason</td></tr>' +
      '<tr><td><b>All protocols in the snapshot</b></td><td class="num"><b>' + D.total_protocols + '</b></td><td>every one of the 758 is accounted for, none hidden</td></tr></tbody></table>';
    var excludedRows = (D.excluded || []).slice(0, 30).map(function (e) {
      return '<tr><td>' + esc(e.name) + '</td><td>' + esc(e.category || '—') + '</td><td class="num">' + money(e.tvl_usd) + '</td><td>' + esc(e.reason) + '</td></tr>';
    }).join('');
    root.setAttribute('aria-busy', 'false');
    root.innerHTML =
      '<header class="hero"><div class="wrap"><div class="eyebrow">Token Launch Radar · ' + esc(D.model_version) + ' · Expected value, not a TVL table</div>' +
      '<h1>Which pre-token protocol is worth farming next?</h1>' +
      '<p class="lede">' + D.board_size + ' protocols that record no token, ranked by expected value — what a launch would be worth, times the record-based odds of a launch, priced from the live-token protocols that already trade. Every row shows its score components, its risk, and a costed farm plan.</p>' +
      '<div class="meta"><span class="pill">Snapshot <b>' + esc(D.as_of) + '</b></span><span class="pill">Source <b>' + esc(D.source) + '</b></span><span class="pill">Watchlist floor <b>$50M TVL</b></span><span class="pill">Global peer multiple <b>' + D.global_multiple.toFixed(2) + '×</b></span><span class="pill">Size fit <b>slope ' + D.fit.slope + ' · R² ' + D.fit.r2 + '</b></span></div>' +
      '</div></header><div class="wrap">' +
      '<div class="kpis">' +
      '<div class="kpi"><div class="k">Ranked board</div><div class="v">' + D.board_size + '</div><div class="s">' + D.watchlist_size + ' watchlist + ' + D.early_size + ' early + ' + D.above_floor_size + ' above-floor</div></div>' +
      '<div class="kpi"><div class="k">Top expected value</div><div class="v">' + money(topImplied) + '</div><div class="s">' + esc(rows[0] ? rows[0].name : '') + ' · rank 1 · ' + (rows[0] ? (rows[0].implied_value_usd / D.total_implied_usd * 100).toFixed(1) : '0') + '% of the total</div></div>' +
      '<div class="kpi"><div class="k">Total expected value</div><div class="v">' + money(D.total_implied_usd) + '</div><div class="s">value if launched totals ' + money(D.total_value_if_launched_usd) + '</div></div>' +
      '<div class="kpi"><div class="k">Snapshot accounted</div><div class="v">' + D.total_protocols + '</div><div class="s">' + D.board_size + ' ranked · ' + D.records_token_size + ' with a token · ' + D.pre_token_excluded_size + ' excluded, listed</div></div></div>' +
      '<section class="panel"><h2>The board at a glance</h2><p class="note">Four views of the same 198 rows — no second dataset, no decoration.</p><div class="charts">' +
      '<div><h3>Top 10 by expected value</h3>' + top10Chart() + '</div>' +
      '<div><h3>Expected value by category</h3>' + categoryChart() + '</div>' +
      '<div><h3>TVL vs expected value (log scales)</h3><p class="note">Size alone does not decide rank: the fitted exponent is ' + D.fit.exponent + '.</p>' + scatterChart() + '</div>' +
      '<div><h3>How expected values spread</h3><p class="note">Most rows sit under $2M; the soft cap keeps the top at ' + (rows[0] ? (rows[0].implied_value_usd / D.total_implied_usd * 100).toFixed(1) : '0') + '% of the total.</p>' + histChart() + '</div>' +
      '</div></section>' +
      (detail ? detailHtml(detail) : '') +
      compareHtml() +
      '<section class="panel" id="boardsec"><h2>The board</h2><p class="note">Click any row for its detail view, score breakdown, comparables and farm plan. Tick up to 3 rows to compare them side by side. Implied values are expected values in US dollars.</p>' +
      '<div class="presets">' + presets + '</div>' +
      '<div class="controls" style="margin-top:14px">' +
      '<div class="field grow"><label for="q">Search</label><input id="q" type="search" placeholder="Protocol name or slug…" value="' + esc(state.q) + '"></div>' +
      '<div class="field"><label for="cat">Category</label><select id="cat">' + opts(categories, state.category, 'All categories') + '</select></div>' +
      '<div class="field"><label for="chain">Chain</label><select id="chain">' + opts(chains, state.chain, 'All chains') + '</select></div>' +
      '<div class="field"><label for="tvl">TVL band</label><select id="tvl"><option value="">Any TVL</option><option value="huge"' + (state.tvl === 'huge' ? ' selected' : '') + '>$1B+</option><option value="large"' + (state.tvl === 'large' ? ' selected' : '') + '>$100M–$1B</option><option value="mid"' + (state.tvl === 'mid' ? ' selected' : '') + '>$50M–$100M</option><option value="small"' + (state.tvl === 'small' ? ' selected' : '') + '>&lt; $50M (early)</option></select></div>' +
      '<div class="field"><label for="sort">Sort by</label><select id="sort"><option value="rank"' + (state.sort === 'rank' ? ' selected' : '') + '>Rank</option><option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Implied value</option><option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>TVL</option><option value="growth"' + (state.sort === 'growth' ? ' selected' : '') + '>7-day growth</option><option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Age</option><option value="farm"' + (state.sort === 'farm' ? ' selected' : '') + '>Farm value / hour</option><option value="odds"' + (state.sort === 'odds' ? ' selected' : '') + '>Launch odds</option><option value="risk"' + (state.sort === 'risk' ? ' selected' : '') + '>Risk (low first)</option></select></div>' +
      '<label class="toggle"><input id="wl" type="checkbox"' + (state.watchlist ? ' checked' : '') + '> Watchlist only</label></div>' +
      '<p class="countline">Showing <b>' + list.length + '</b> of ' + D.board_size + ' protocols' + (state.preset ? ' · preset <b>' + esc(state.preset) + '</b>' : '') + (state.category ? ' · category <b>' + esc(state.category) + '</b>' : '') + (state.watchlist ? ' · watchlist only' : '') + (state.compare.length ? ' · comparing <b>' + state.compare.length + '</b>' : '') + '.</p>' +
      (list.length ? '<table class="board"><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">7d</th><th class="num">Age</th><th class="num">Implied value</th><th class="num">Odds</th><th>Risk</th><th class="num">Farm $/h</th><th>Compare</th></tr></thead><tbody>' + list.map(rowHtml).join('') + '</tbody></table>' : '<p class="empty">No protocol matches these filters — clear the search or widen the band.</p>') +
      '</section>' +
      '<section class="panel method"><h2>How the ranking works — read it before you farm</h2>' +
      '<p><b>Expected value, not TVL.</b> Each row’s ranked number is <code>value-if-launched × launch-odds</code>, then soft-capped. The total expected value is ' + money(D.total_implied_usd) + '; the value-if-launched total is ' + money(D.total_value_if_launched_usd) + '. The old way — ranking by value-if-launched alone — put the biggest TVL first and the top row at 13% of the total. Here the top row holds ' + (rows[0] ? (rows[0].implied_value_usd / D.total_implied_usd * 100).toFixed(1) : '0') + '%.</p>' +
      '<p><b>Peer multiple, fitted and shrunk.</b> For each category, the median market-cap / TVL of its live-token peers (3+ peers). A thin category uses its sector pool instead — capital, markets or money — and only 9 of 198 rows fall back to the global median (' + D.global_multiple.toFixed(2) + '×). Every multiple is log-shrunk toward the global median (weight n / (n + 4)) and clamped to 0.05×–0.60×. Risk Curators have 1 live peer, so they price from the 44-peer capital sector pool (0.18×), not the bare global median — the detail view names the pool.</p>' +
      '<p><b>Size curve, fitted — and weak.</b> <code>base = peer multiple × TVL × (TVL / $100M)^' + D.fit.exponent + '</code>, where the exponent is the OLS slope of log market-cap on log TVL over the ' + D.fit.n + ' live-token protocols, minus 1 (slope ' + D.fit.slope + ', intercept ' + D.fit.intercept + ', R² ' + D.fit.r2 + '). Doubling TVL lifts the base by about 1.39×, not 2×. The fit is weak, and the dashboard does not hide it: that is why multiples are shrunk and the cap exists.</p>' +
      '<p><b>Launch odds, honestly labelled.</b> <code>odds = ½ category token share + ½ age-bucket token share</code>, each Laplace-smoothed toward the snapshot’s overall token share (' + pct2(D.global_token_share) + ', prior strength 10), clamped to 5%–60%. It is the share of same-category, same-age protocols in this one snapshot that record a token — a cross-sectional record, not a forecast. No launch outcomes exist in the snapshot, so no AUC or Brier score is claimed for it.</p>' +
      '<p><b>Growth, maturity, chains.</b> <code>growth = 1 + clamp(7d change, −60%, +120%) × 0.45</code>. <code>maturity = 0.70 + min(age, 3y) / 3y × 0.45</code> — a protocol that has run longer with no token recorded carries more pent-up launch value. <code>chains = 1 + 0.025 × min(chains − 1, 4)</code>.</p>' +
      '<p><b>Soft cap.</b> <code>implied = raw / (1 + raw / C)</code> with C = 5% of the board’s raw expected-value total (' + money(D.soft_cap_usd) + '). It is strictly increasing, so no two rows tie on the cap, and the largest row keeps rank 1 at a smaller share.</p>' +
      '<p><b>Uncertainty, shown.</b> Every row carries a bootstrap range: 200 resamples of its peer set (seeded, reproducible), 10th–90th percentile. The model was also tested leave-one-out on the ' + D.validation.n + ' live-token protocols: median |log error| ' + D.validation.median_log_error + ' with ' + Math.round(D.validation.within_2x * 100) + '% of market caps predicted within 2×, against a global-median-only baseline of ' + D.validation.baseline_median_log_error + ' / ' + Math.round(D.validation.baseline_within_2x * 100) + '%. Category medians alone, unshrunk, score worse than that baseline — that test is why the shrinkage and the 0.60× cap are in the model.</p>' +
      '<p><b>Farm economics.</b> Every row’s plan states its gas cost and hours (capital tier, weekly actions, hold days). The $/h figure assumes a farmer eventually receives 0.01% of the row’s implied value, spread over the plan’s hours: a yardstick for comparing rows, never a promised income. No farmer’s share is in the snapshot.</p>' +
      '<p><b>What is ranked.</b> Only protocols that record no token (no market cap, no CoinGecko id, no symbol). Wrapped, staked, bridged and versioned products of a token that already trades are excluded, as are exchanges — and the 20 rankable protocols above the $50M floor that the house watchlist does not name are ranked anyway and flagged, because the snapshot carries no parent-protocol field and its visible rule does not exclude them. Live-token protocols are shown apart below, at the market’s own values — never mixed into the ranked board.</p>' +
      '<p><b>What this is not.</b> An implied value is the model’s claim from one frozen snapshot (' + esc(D.as_of) + '), never a prediction that a token will be issued, or when, or at what price. A protocol that records no token may still have one its DefiLlama record does not carry.</p>' +
      '<div class="two"><div><h3>Peer multiples by category</h3><p class="note">Raw median, then the shrunk multiple the model actually uses.</p><table class="mini"><thead><tr><th>Category</th><th class="num">Live peers</th><th class="num">Raw ×</th><th class="num">Used ×</th><th>Source</th></tr></thead><tbody>' + peerRows + '</tbody></table></div>' +
      '<div><h3>Live-token protocols — the market’s own values</h3><p class="note">Top ' + live.length + ' by market cap. These price the board; they are not ranked.</p><table class="mini"><thead><tr><th>Protocol</th><th>Category</th><th class="num">MCap</th><th class="num">TVL</th><th class="num">×</th></tr></thead><tbody>' + liveRows + '</tbody></table></div></div>' +
      '<h3 style="margin-top:18px">All 758 protocols, accounted for</h3>' + accounted +
      '<details><summary>Pre-token protocols not ranked (' + D.pre_token_excluded_size + ') — first 30, with the reason</summary><table class="mini"><thead><tr><th>Protocol</th><th>Category</th><th class="num">TVL</th><th>Why not ranked</th></tr></thead><tbody>' + excludedRows + '</tbody></table><p class="note">The full list of ' + D.pre_token_excluded_size + ' is in the board data; every excluded row is a wrapped, staked, bridged or versioned product, or an exchange product.</p></details></section>' +
      '<footer>Token Launch Radar · snapshot ' + esc(D.as_of) + ' · ' + esc(D.source) + ' · Model ' + esc(D.model_version) + ': fitted size curve, shrunk peer multiples, record-based launch odds, soft cap, bootstrap ranges. Estimates only — no token launch is promised.</footer></div>';

    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; state.preset = ''; render(); var q2 = document.getElementById('q'); q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); });
    document.getElementById('cat').addEventListener('change', function (e) { state.category = e.target.value; state.preset = ''; render(); });
    document.getElementById('chain').addEventListener('change', function (e) { state.chain = e.target.value; render(); });
    document.getElementById('tvl').addEventListener('change', function (e) { state.tvl = e.target.value; render(); });
    document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; state.preset = ''; render(); });
    document.getElementById('wl').addEventListener('change', function (e) { state.watchlist = e.target.checked; render(); });
    Array.prototype.forEach.call(root.querySelectorAll('.preset'), function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset') === 'all' ? '' : b.getAttribute('data-preset')); render(); });
    });
    Array.prototype.forEach.call(root.querySelectorAll('tbody tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function (e) {
        if (e.target && e.target.className === 'cmp') return;
        state.detail = tr.getAttribute('data-slug'); render(); var d = document.getElementById('detail'); if (d) d.scrollIntoView();
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll('input.cmp'), function (cb) {
      cb.addEventListener('click', function (e) {
        e.stopPropagation();
        var slug = cb.getAttribute('data-slug');
        var at = state.compare.indexOf(slug);
        if (at >= 0) state.compare.splice(at, 1);
        else if (state.compare.length < 3) state.compare.push(slug);
        else { cb.checked = false; return; }
        render();
        var c = document.getElementById('compare'); if (c) c.scrollIntoView();
      });
    });
  }
  var scrolled = false;
  function scrollToDeepLink() {
    if (scrolled) return;
    scrolled = true;
    var el = null;
    if (state.detail) el = document.getElementById('detail');
    else if (state.compare.length >= 2) el = document.getElementById('compare');
    else if (state.preset) el = document.getElementById('boardsec');
    if (el) el.scrollIntoView();
  }
  render();
  scrollToDeepLink();
})();
