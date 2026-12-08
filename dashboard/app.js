// Token Launch Radar — dashboard. Renders window.RADAR (written by main.ts
// from the sealed snapshot) with no network: search, filters, sorting, and a
// detail view for every protocol. Deep links: ?detail=<slug>,
// ?category=<name>, ?chain=<name>, ?watchlist=1, ?q=<text>, ?sort=<key>.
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
    sort: params.get('sort') || 'rank', detail: params.get('detail') || ''
  };
  var topImplied = rows.length ? rows[0].implied_value_usd : 1;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function full(n) { return n == null ? '—' : '$' + Math.round(n).toLocaleString('en-US'); }
  function pct(n) { if (n == null) return '—'; return (n > 0 ? '+' : '') + n.toFixed(1) + '%'; }
  function age(n) { if (n == null) return 'unknown'; if (n < 30) return n + 'd'; if (n < 365) return Math.round(n / 30) + 'mo'; return (n / 365).toFixed(1) + 'y'; }
  function uniq(list) { var out = []; list.forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); }); return out.sort(); }

  var categories = uniq(rows.map(function (r) { return r.category; }));
  var chains = uniq([].concat.apply([], rows.map(function (r) { return r.chains; })));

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
    list.sort(function (a, b) {
      if (key === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (key === 'growth') return (b.change_7d || 0) - (a.change_7d || 0);
      if (key === 'age') return (b.age_days || 0) - (a.age_days || 0);
      if (key === 'implied') return b.implied_value_usd - a.implied_value_usd;
      return a.rank - b.rank;
    });
    return list;
  }

  function rowHtml(r) {
    var g = r.change_7d;
    var cls = r.rank === 1 ? 'top1' : (r.rank <= 3 ? 'top3' : '');
    var sel = state.detail === r.slug ? ' sel' : '';
    return '<tr class="' + sel + '" data-slug="' + esc(r.slug) + '">' +
      '<td><span class="rank ' + cls + '">' + r.rank + '</span></td>' +
      '<td class="name">' + esc(r.name) + '<span class="sub">' + esc(r.slug) + (r.watchlist ? ' · <span class="badge">WATCHLIST</span>' : ' · <span class="badge early">EARLY</span>') + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td>' + esc(r.chains.slice(0, 2).join(', ')) + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num ' + (g == null ? '' : (g >= 0 ? 'up' : 'down')) + '">' + pct(g) + '</td>' +
      '<td class="num">' + age(r.age_days) + '</td>' +
      '<td class="num"><b>' + money(r.implied_value_usd) + '</b><div class="bar"><i style="width:' + Math.max(2, Math.round(100 * r.implied_value_usd / topImplied)) + '%"></i></div></td>' +
      '<td class="num">' + r.peer_multiple.toFixed(2) + '×</td></tr>';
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
    return '<section class="panel detail" id="detail"><h2>#' + r.rank + ' — ' + esc(r.name) + '</h2>' +
      '<p class="note">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ')) + ' · listed ' + esc(r.listed_at || 'date not reported') +
      ' · ' + (r.watchlist ? 'on the $50M watchlist' : 'early radar, below the $50M watchlist floor') + ' · records no token.</p>' +
      '<div class="grid">' +
      '<div class="stat"><div class="k">Implied value</div><div class="v">' + money(r.implied_value_usd) + '</div><div class="s">' + full(r.implied_value_usd) + '</div></div>' +
      '<div class="stat"><div class="k">TVL</div><div class="v">' + money(r.tvl_usd) + '</div><div class="s">' + full(r.tvl_usd) + ' · 7d ' + pct(r.change_7d) + '</div></div>' +
      '<div class="stat"><div class="k">Peer multiple</div><div class="v">' + r.peer_multiple.toFixed(2) + '×</div><div class="s">' + (r.peer_category ? 'median of ' + r.peer_count + ' live ' + esc(r.peer_category) + ' peers' : 'global median, fewer than 3 peers in category') + '</div></div>' +
      '<div class="stat"><div class="k">Age with no token</div><div class="v">' + age(r.age_days) + '</div><div class="s">maturity ×' + r.maturity_multiplier.toFixed(2) + ' · growth ×' + r.growth_multiplier.toFixed(2) + ' · chains ×' + r.chain_multiplier.toFixed(2) + '</div></div></div>' +
      '<div class="formula">implied = peer multiple × TVL × (TVL / $100M)<sup>−0.15</sup> × growth × maturity × chains<br>' +
      '<b>' + money(r.implied_value_usd) + '</b> = ' + r.peer_multiple.toFixed(2) + ' × ' + money(r.tvl_usd) + ' × sublinear × ' + r.growth_multiplier.toFixed(2) + ' × ' + r.maturity_multiplier.toFixed(2) + ' × ' + r.chain_multiplier.toFixed(2) +
      ' &nbsp;·&nbsp; base ' + full(r.base_usd) + ' · growth ' + pct(r.growth_pct) + ' (clamped −60% to +120%)</div>' +
      '<h3>Comparables — live-token peers that price this row</h3>' +
      (comps ? '<table class="mini"><thead><tr><th>Peer (token trades)</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">MCap / TVL</th></tr></thead><tbody>' + comps + '</tbody></table>' :
        '<p class="note">No category peers with a traded token in this snapshot — the global median multiple (' + D.global_multiple.toFixed(2) + '×) prices this row instead.</p>') +
      '<h3 style="margin-top:16px">Farm plan — what to do, what it costs, how long it takes</h3>' +
      '<ol class="steps">' + steps + '</ol>' +
      '<p class="risk">Risk: this is a snapshot estimate, not a promise. Nothing here says a token will be issued, or when. A protocol that records no token may still have one its DefiLlama record does not carry. Never pay to claim, never share a seed phrase, and only farm with funds you can afford to lose.</p></section>';
  }

  function render() {
    var list = filtered();
    var detail = state.detail ? rows.filter(function (r) { return r.slug === state.detail; })[0] : null;
    var opts = function (items, cur, all) {
      return '<option value="">' + all + '</option>' + items.map(function (x) { return '<option' + (cur === x ? ' selected' : '') + ' value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('');
    };
    var liveRows = live.map(function (p) {
      return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.category || '—') + '</td><td class="num">' + money(p.mcap_usd) + '</td><td class="num">' + money(p.tvl_usd) + '</td><td class="num">' + (p.multiple == null ? '—' : p.multiple.toFixed(2) + '×') + '</td></tr>';
    }).join('');
    var peerRows = (D.peers || []).map(function (p) {
      return '<tr><td>' + esc(p.category) + '</td><td class="num">' + p.n + '</td><td class="num">' + p.median.toFixed(2) + '×</td></tr>';
    }).join('');
    root.setAttribute('aria-busy', 'false');
    root.innerHTML =
      '<header class="hero"><div class="wrap"><div class="eyebrow">Token Launch Radar · ' + esc(D.model_version) + '</div>' +
      '<h1>Which pre-token protocol is worth farming next?</h1>' +
      '<p class="lede">' + D.board_size + ' protocols that record no token, ranked by what their launch would be worth — priced from the live-token protocols that already trade, not from a list of names. Every row carries its implied value, its comparables, and a concrete farm plan.</p>' +
      '<div class="meta"><span class="pill">Snapshot <b>' + esc(D.as_of) + '</b></span><span class="pill">Source <b>' + esc(D.source) + '</b></span><span class="pill">Watchlist floor <b>$50M TVL</b></span><span class="pill">Global peer multiple <b>' + D.global_multiple.toFixed(2) + '×</b></span></div>' +
      '</div></header><div class="wrap">' +
      '<div class="kpis">' +
      '<div class="kpi"><div class="k">Ranked board</div><div class="v">' + D.board_size + '</div><div class="s">' + D.watchlist_size + ' watchlist + ' + D.early_size + ' early, below the floor</div></div>' +
      '<div class="kpi"><div class="k">Top implied value</div><div class="v">' + money(topImplied) + '</div><div class="s">' + esc(rows[0] ? rows[0].name : '') + ' · rank 1</div></div>' +
      '<div class="kpi"><div class="k">Total implied value</div><div class="v">' + money(D.total_implied_usd) + '</div><div class="s">sum of all ' + D.board_size + ' rows</div></div>' +
      '<div class="kpi"><div class="k">Live-token peers</div><div class="v">' + D.live_size + '</div><div class="s">shown apart, at market values — never ranked</div></div></div>' +
      (detail ? detailHtml(detail) : '') +
      '<section class="panel"><h2>The board</h2><p class="note">Click any row for its detail view, comparables and farm plan. Implied values are snapshot estimates in US dollars.</p>' +
      '<div class="controls" style="margin-top:14px">' +
      '<div class="field grow"><label for="q">Search</label><input id="q" type="search" placeholder="Protocol name or slug…" value="' + esc(state.q) + '"></div>' +
      '<div class="field"><label for="cat">Category</label><select id="cat">' + opts(categories, state.category, 'All categories') + '</select></div>' +
      '<div class="field"><label for="chain">Chain</label><select id="chain">' + opts(chains, state.chain, 'All chains') + '</select></div>' +
      '<div class="field"><label for="tvl">TVL band</label><select id="tvl"><option value="">Any TVL</option><option value="huge"' + (state.tvl === 'huge' ? ' selected' : '') + '>$1B+</option><option value="large"' + (state.tvl === 'large' ? ' selected' : '') + '>$100M–$1B</option><option value="mid"' + (state.tvl === 'mid' ? ' selected' : '') + '>$50M–$100M</option><option value="small"' + (state.tvl === 'small' ? ' selected' : '') + '>&lt; $50M (early)</option></select></div>' +
      '<div class="field"><label for="sort">Sort by</label><select id="sort"><option value="rank"' + (state.sort === 'rank' ? ' selected' : '') + '>Rank</option><option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Implied value</option><option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>TVL</option><option value="growth"' + (state.sort === 'growth' ? ' selected' : '') + '>7-day growth</option><option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Age</option></select></div>' +
      '<label class="toggle"><input id="wl" type="checkbox"' + (state.watchlist ? ' checked' : '') + '> Watchlist only</label></div>' +
      '<p class="countline">Showing <b>' + list.length + '</b> of ' + D.board_size + ' protocols' + (state.category ? ' · category <b>' + esc(state.category) + '</b>' : '') + (state.watchlist ? ' · watchlist only' : '') + '.</p>' +
      (list.length ? '<table class="board"><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">7d</th><th class="num">Age</th><th class="num">Implied value</th><th class="num">Peer ×</th></tr></thead><tbody>' + list.map(rowHtml).join('') + '</tbody></table>' : '<p class="empty">No protocol matches these filters — clear the search or widen the band.</p>') +
      '</section>' +
      '<section class="panel method"><h2>How the ranking works — read it before you farm</h2>' +
      '<p><b>Peer multiple.</b> For each category, take the live-token protocols whose token already trades and find the median of market-cap / TVL. That median prices every pre-token protocol in the category. A category with fewer than 3 live peers uses the global median (' + D.global_multiple.toFixed(2) + '×). Multiples are clamped to 0.05×–1.00× so one outlier cannot set the price.</p>' +
      '<p><b>Sublinear TVL.</b> <code>base = peer multiple × TVL × (TVL / $100M)^−0.15</code>. Doubling TVL lifts the base by about 1.80×, not 2×, so the largest TVL cannot swamp the board on size alone.</p>' +
      '<p><b>Growth and maturity.</b> <code>growth = 1 + clamp(7d change, −60%, +120%) × 0.45</code> — a 4,448% weekly spike counts as +120%. <code>maturity = 0.70 + min(age, 3y) / 3y × 0.45</code> — a protocol that has run longer with no token recorded carries more pent-up launch value. <code>chains = 1 + 0.025 × min(chains − 1, 4)</code>.</p>' +
      '<p><b>What is ranked.</b> Only protocols that record no token (no market cap, no CoinGecko id, no symbol). Wrapped, staked, bridged and versioned products of a token that already trades are excluded, as are exchanges. Live-token protocols are shown apart below, at the market’s own values — never mixed into the ranked board.</p>' +
      '<p><b>What this is not.</b> An implied value is the model’s claim from one frozen snapshot (' + esc(D.as_of) + '), never a prediction that a token will be issued, or when, or at what price. A protocol that records no token may still have one its DefiLlama record does not carry.</p>' +
      '<div class="two"><div><h3>Peer multiples by category</h3><table class="mini"><thead><tr><th>Category</th><th class="num">Live peers</th><th class="num">Median MCap / TVL</th></tr></thead><tbody>' + peerRows + '</tbody></table></div>' +
      '<div><h3>Live-token protocols — the market’s own values</h3><p class="note">Top ' + live.length + ' by market cap. These price the board; they are not ranked.</p><table class="mini"><thead><tr><th>Protocol</th><th>Category</th><th class="num">MCap</th><th class="num">TVL</th><th class="num">×</th></tr></thead><tbody>' + liveRows + '</tbody></table></div></div></section>' +
      '<footer>Token Launch Radar · snapshot ' + esc(D.as_of) + ' · ' + esc(D.source) + ' · Model ' + esc(D.model_version) + ': peer comparables, sublinear TVL, clamped growth, maturity, chain breadth. Estimates only — no token launch is promised.</footer></div>';

    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; render(); var q2 = document.getElementById('q'); q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); });
    document.getElementById('cat').addEventListener('change', function (e) { state.category = e.target.value; render(); });
    document.getElementById('chain').addEventListener('change', function (e) { state.chain = e.target.value; render(); });
    document.getElementById('tvl').addEventListener('change', function (e) { state.tvl = e.target.value; render(); });
    document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
    document.getElementById('wl').addEventListener('change', function (e) { state.watchlist = e.target.checked; render(); });
    Array.prototype.forEach.call(root.querySelectorAll('tbody tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function () { state.detail = tr.getAttribute('data-slug'); render(); var d = document.getElementById('detail'); if (d) d.scrollIntoView(); });
    });
    if (detail) { var d2 = document.getElementById('detail'); }
  }
  render();
})();
