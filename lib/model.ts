// Token Launch Radar — comparables model (radar-2).
//
// One sealed DefiLlama snapshot in, one ranked board out. No protocol name is
// ever special-cased: the same function scores every row, from the snapshot's
// own figures only (TVL, 7-day change, listed date, chains, category, and the
// live-token protocols' market caps, which price the comparables).
//
//   peer multiple  = median market-cap / TVL of live-token protocols in the
//                    same category (at least 3 peers), else the global median
//                    across all live-token protocols; clamped to [0.05, 1.00]
//   base           = peer multiple x TVL x (TVL / $100M) ^ -0.15
//                    (sublinear: doubling TVL lifts base by ~1.80x, not 2x,
//                    so the biggest TVL cannot swamp the board on size alone)
//   growth         = clamp(change_7d, -60, +120) per cent
//   growthMult     = 1 + growth / 100 x 0.45
//   maturity       = 0.70 + min(age_days, 1095) / 1095 x 0.45
//                    (age unknown: 365 days, i.e. 0.85; older with no token
//                    recorded = longer runway, more pent-up launch value)
//   chainMult      = 1 + 0.025 x min(chains - 1, 4)   (1.00 - 1.10)
//   implied        = max(1, round(base x growthMult x maturity x chainMult))
//
// A protocol is pre-token when DefiLlama records no token for it: no market
// cap, no CoinGecko id, no symbol. The board ranks pre-token protocols only.
// The watchlist (40 slugs, TVL >= $50M) is the floor, never the ceiling: the
// board adds every other rankable pre-token protocol below the floor, so the
// early radar — the protocols the list leaves out — is covered too. Rankable
// applies the watchlist's own exclusion rule to the early rows: no CEX, no
// Bridge / Canonical Bridge / Liquid Staking / Liquid Restaking / Restaked
// BTC, no versioned name (a trailing V2, v2, 2.0 or the like), no whole word
// wrapped / staked / staking in the name, and no name starting with an
// exchange's name — a wrapped or staked product of a token that already
// trades is not a protocol still waiting on a launch of its own.
// Live-token protocols are never ranked: they are shown apart, in the Live
// token view, at the market's own values, and they are the comparables that
// price the board.
//
// "Records no token" is DefiLlama's record, never proof: a protocol on the
// list may still have a token its record does not carry, and no implied
// value here predicts whether or when a token is issued.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  peer_floor: number;
  peer_cap: number;
  peer_min_peers: number;
  tvl_reference_usd: number;
  tvl_elasticity: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_step: number;
  chain_max_extra: number;
}

export const MODEL: ModelConstants = {
  peer_floor: 0.05,
  peer_cap: 1.0,
  peer_min_peers: 3,
  tvl_reference_usd: 100_000_000,
  tvl_elasticity: 0.15,
  growth_weight: 0.45,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.7,
  maturity_range: 0.45,
  maturity_days: 1095,
  unknown_age_days: 365,
  chain_step: 0.025,
  chain_max_extra: 4,
};

export const MODEL_VERSION = 'radar-2-comparables';

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface PeerInfo {
  category: string | null;
  peer_count: number;
  peer_multiple: number;
  peer_median_raw: number | null;
  global_multiple: number;
  peers: { name: string; mcap_usd: number; tvl_usd: number; multiple: number }[];
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    peer_multiple: number;
    peer_count: number;
    peer_category: string | null;
    base_usd: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    age_days: number | null;
  };
  comparables: { name: string; mcap_usd: number; tvl_usd: number; multiple: number }[];
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  peer_category: string | null;
  base_usd: number;
  growth_pct: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  watchlist: boolean;
  comparables: { name: string; mcap_usd: number; tvl_usd: number; multiple: number }[];
  farm_steps: string[];
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  global_multiple: number;
  total_implied_usd: number;
  rows: RadarRow[];
  live: LiveRow[];
  peers: { category: string; n: number; median: number }[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_START = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;
const EXCLUDED_CATEGORIES = new Set([
  'CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC',
]);

/** Whether a protocol may be ranked: pre-token and not a wrapped, staked, bridged or versioned product. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_START.test(p.name)) return false;
  return true;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Live-token comparables: median mcap/TVL per category and globally. */
export function peerStats(snapshot: Snapshot, model: ModelConstants = MODEL): {
  byCategory: Map<string, { n: number; median: number; peers: LiveRow[] }>;
  global: number;
} {
  const live = snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .map((p) => ({
      slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d,
      multiple: p.mcap_usd! / p.tvl_usd,
    }));
  const global = median(live.map((p) => p.multiple)) ?? 0.2;
  const byCategory = new Map<string, { n: number; median: number; peers: LiveRow[] }>();
  for (const p of live) {
    const key = p.category ?? 'Uncategorised';
    const cur = byCategory.get(key) ?? { n: 0, median: 0, peers: [] as LiveRow[] };
    cur.peers.push(p);
    byCategory.set(key, cur);
  }
  for (const [key, cur] of byCategory) {
    cur.n = cur.peers.length;
    cur.median = median(cur.peers.map((p) => p.multiple!)) ?? global;
    cur.peers.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0));
  }
  return { byCategory, global: clamp(global, model.peer_floor, model.peer_cap) };
}

export function peerFor(
  p: SnapshotProtocol, stats: ReturnType<typeof peerStats>, model: ModelConstants = MODEL,
): PeerInfo {
  const key = p.category ?? 'Uncategorised';
  const cat = stats.byCategory.get(key);
  const useCategory = cat !== undefined && cat.n >= model.peer_min_peers;
  const raw = useCategory ? cat!.median : stats.global;
  const multiple = clamp(raw, model.peer_floor, model.peer_cap);
  const peers = (useCategory ? cat!.peers : [])
    .slice(0, 3)
    .map((q) => ({ name: q.name, mcap_usd: q.mcap_usd!, tvl_usd: q.tvl_usd, multiple: round4(q.multiple!) }));
  return {
    category: useCategory ? key : null,
    peer_count: useCategory ? cat!.n : 0,
    peer_multiple: round4(multiple),
    peer_median_raw: useCategory ? round4(cat!.median) : null,
    global_multiple: round4(stats.global),
    peers,
  };
}

export function impliedValue(
  protocol: SnapshotProtocol, asOf: string, peer: PeerInfo, model: ModelConstants = MODEL,
): { implied: number; base: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = clamp(rawGrowth, model.growth_floor, model.growth_cap);
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = 1 + model.chain_step * Math.min(Math.max(protocol.chains.length - 1, 0), model.chain_max_extra);
  const sizeFactor = Math.pow(protocol.tvl_usd / model.tvl_reference_usd, -model.tvl_elasticity);
  const base = peer.peer_multiple * protocol.tvl_usd * sizeFactor;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * chainMult));
  return { implied, base: Math.round(base), growthPct, growthMult: round4(growthMult), maturityMult: round4(maturityMult), chainMult: round4(chainMult), age };
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open, without borrowing against it at first.`;
  if (c.includes('dex')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} in a narrow, active range and keep the position open.`;
  if (c.includes('yield') || c.includes('leveraged farm') || c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares, instead of chasing the highest advertised yield.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app, rather than bridging straight back.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token in the same wallet.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position, then close it only after a week.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}, then leave it to resolve instead of trading in and out.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it for the full qualifying period.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it, keeping the receipt in the farming wallet.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active for the full qualifying period.`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC to ${name}'s chain and use one of its native apps every week, keeping the same wallet.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open for the full qualifying period.`;
}

function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** A protocol's farm plan: six steps, each an action with a cost and a time, derived from its own record. */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  return [
    { text: `Use a fresh wallet that holds only the funds you plan to farm with ${p.name}, and keep its seed phrase offline on paper.`, cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
    { text: actionFor(p, capital, chain), cost: `$${capital} of capital and about $${gas} of gas`, time: '15 minutes to set up' },
    { text: `Make one qualifying action each week on ${p.name}, such as a deposit, a borrow, a swap or a vote, and never leave the wallet idle for a month.`, cost: 'about $2 of gas a week', time: '10 minutes a week' },
    { text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot, and do not withdraw and re-deposit to game it.`, cost: `the $${capital} stays in the position`, time: `${hold} days` },
    { text: `Before you withdraw anything, open ${p.name}'s own points or rewards page from its official site and claim only from the link it publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
    { text: `Write the wallet, the dates and every transaction in a farm log, and never share the seed phrase with anyone offering to help you claim.`, cost: 'nothing but the log', time: '5 minutes' },
  ];
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const stats = peerStats(snapshot, model);
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // Early radar: rankable pre-token protocols below the floor, by implied
  // value (not TVL alone), so a fast-growing smaller protocol can outrank a
  // larger stagnant one. Never a replacement for a watchlist row.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .map((p) => ({ p, v: impliedValue(p, snapshot.as_of, peerFor(p, stats, model), model) }))
    .sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  for (const e of early) chosen.set(e.p.slug, e.p);

  const scored = [...chosen.values()].map((p) => {
    const peer = peerFor(p, stats, model);
    const v = impliedValue(p, snapshot.as_of, peer, model);
    return { p, peer, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    watchlist: snapshot.watchlist.includes(s.p.slug),
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      peer_multiple: s.peer.peer_multiple,
      peer_count: s.peer.peer_count,
      peer_category: s.peer.category,
      base_usd: s.v.base,
      growth_pct: s.v.growthPct,
      growth_multiplier: s.v.growthMult,
      maturity_multiplier: s.v.maturityMult,
      chain_multiplier: s.v.chainMult,
      age_days: s.v.age,
    },
    comparables: s.peer.peers,
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, 24)
    .map((p) => ({
      slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank, slug: row.slug, name: row.name, category: row.category,
    chains: row.chains, tvl_usd: row.tvl_usd, change_7d: row.change_7d,
    listed_at: row.listed_at, age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    peer_multiple: row.model.peer_multiple, peer_count: row.model.peer_count,
    peer_category: row.model.peer_category,
    base_usd: row.model.base_usd, growth_pct: row.model.growth_pct,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    watchlist: row.watchlist, comparables: row.comparables, farm_steps: row.farm_steps,
  };
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const stats = peerStats(snapshot, model);
  const early = board.filter((r) => !r.watchlist).length;
  const peers = [...stats.byCategory.entries()]
    .filter(([, v]) => v.n >= 3)
    .map(([category, v]) => ({ category, n: v.n, median: round4(v.median) }))
    .sort((a, b) => b.n - a.n);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_multiple: round4(stats.global),
    total_implied_usd: board.reduce((s, r) => s + r.implied_value_usd, 0),
    rows: board.map(radarRow),
    live,
    peers,
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug, name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value`;
  }
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** The dashboard's dataset as one script, no fetch and no network. The source
 *  string is shown without its scheme so no dashboard file names an address. */
export function dataScript(radar: RadarData): string {
  const shown = { ...radar, source: radar.source.replace(/^DefiLlama https:\/\//, 'DefiLlama ') };
  return `window.RADAR=${JSON.stringify(shown)};\n`;
}
