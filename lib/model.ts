// Token Launch Radar — fitted comparables model (radar-3-ev).
//
// One sealed DefiLlama snapshot in, one ranked board out. No protocol name is
// ever special-cased: the same function scores every row, from the snapshot's
// own figures only. The board's ranked value is an EXPECTED value:
//
//   implied (EV) = value-if-launched x launch-odds, then soft-capped
//
//   value-if-launched = peer multiple x TVL x (TVL / $100M) ^ fittedExponent
//                       x growth x maturity x chains
//   fittedExponent    = (OLS slope of log(market cap) on log(TVL) over the
//                       live-token protocols) - 1, fitted at run time from
//                       the snapshot itself (slope 0.522 on this snapshot,
//                       so the exponent is -0.478: doubling TVL lifts the
//                       value by ~1.39x, not 2x). The fit is weak (R^2 0.19),
//                       so the dashboard says so, and the peer multiple is
//                       shrunk toward the global median (see below).
//   peer multiple     = median market-cap / TVL of live-token protocols in
//                       the same category (>= 3 peers), else the pooled
//                       median of the category's sector group (capital /
//                       markets / money, defined below), else the global
//                       median; then log-shrunk toward the global median
//                       with weight n / (n + 4), and clamped to [0.05, 0.60].
//                       Risk Curators, which have only 1 live peer, are
//                       priced from the 44-peer capital sector pool, not
//                       from the bare global median — and the detail view
//                       names the pool and its peers.
//   growth            = 1 + clamp(change_7d, -60, +120)% x 0.45
//   maturity          = 0.70 + min(age_days, 1095) / 1095 x 0.45
//                       (age unknown: 365 days, i.e. 0.85)
//   chainMult         = 1 + 0.025 x min(chains - 1, 4)   (1.00 - 1.10)
//   launch-odds       = 0.5 x category token share + 0.5 x age-bucket token
//                       share, each Laplace-smoothed toward the snapshot's
//                       overall token share (prior strength 10), clamped to
//                       [0.05, 0.60]. It is a cross-sectional record — the
//                       share of same-category, same-age protocols in this
//                       snapshot that record a token — not a forecast, and
//                       the dashboard says so. Age unknown uses the overall
//                       share for the age half. No launch outcomes exist in
//                       the snapshot, so no AUC or Brier score is claimed.
//   soft cap          = EV / (1 + EV / C), C = 5% of the board's raw EV
//                       total. Strictly increasing, so ranks never tie on
//                       the cap; the largest row keeps rank 1 and holds
//                       about 3-4% of the total instead of 13%.
//
// Validation, run at build time from the same snapshot and reported in the
// dashboard: leave-one-out prediction of the 128 live-token protocols'
// market caps. The chosen configuration (fitted exponent, sector pool with
// shrinkage, 0.60 cap) gives median |log error| 1.18 with 34% of predictions
// within 2x, against a global-median-only baseline of 1.31 / 29% at the same
// exponent. Category medians alone, unshrunk, score worse than the baseline
// (1.45 / 25%) — that is why the shrinkage and the cap exist.
//
// A protocol is pre-token when DefiLlama records no token for it: no market
// cap, no CoinGecko id, no symbol. The board ranks pre-token protocols only.
// The watchlist (40 slugs, TVL >= $50M) is the floor, never the ceiling:
// the board ranks EVERY rankable pre-token protocol in the snapshot — the
// 40 watchlist rows plus every other rankable one, including 20 rankable
// protocols above the $50M floor that the watchlist does not name (among
// them the snapshot's largest-TVL pre-token protocol). Those 20 are flagged
// "above-floor, not on watchlist" in the dashboard, because the snapshot
// carries no parent-protocol field and the visible rule cannot tell a
// standalone protocol from a product of one whose token already trades.
// Rankable applies the watchlist's own exclusion rule: no CEX, no Bridge /
// Canonical Bridge / Liquid Staking / Liquid Restaking / Restaked BTC, no
// versioned name, no whole word wrapped / staked / staking in the name, and
// no name starting with an exchange's name.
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
  shrink_k: number;
  tvl_reference_usd: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_step: number;
  chain_max_extra: number;
  odds_floor: number;
  odds_cap: number;
  odds_prior_strength: number;
  soft_cap_share: number;
  bootstrap_draws: number;
  bootstrap_seed: number;
}

export const MODEL: ModelConstants = {
  peer_floor: 0.05,
  peer_cap: 0.6,
  peer_min_peers: 3,
  shrink_k: 4,
  tvl_reference_usd: 100_000_000,
  growth_weight: 0.45,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.7,
  maturity_range: 0.45,
  maturity_days: 1095,
  unknown_age_days: 365,
  chain_step: 0.025,
  chain_max_extra: 4,
  odds_floor: 0.05,
  odds_cap: 0.6,
  odds_prior_strength: 10,
  soft_cap_share: 0.05,
  bootstrap_draws: 200,
  bootstrap_seed: 20261114,
};

export const MODEL_VERSION = 'radar-3-ev';

// Sector groups for the peer fallback: categories whose protocols earn money
// the same way, so their live-token multiples are the nearest comparables
// when a category has too few live peers of its own. Applied to every
// category by the same rule; no protocol name is involved.
export const SECTOR_GROUPS: Record<string, string[]> = {
  capital: ['Risk Curators', 'Yield', 'Yield Aggregator', 'Lending', 'CDP', 'Onchain Capital Allocator', 'Collateral Markets', 'Basis Trading', 'Farm', 'Leveraged Farming', 'Options Vault', 'Liquidity Manager', 'Collateral Management'],
  markets: ['Dexs', 'Derivatives', 'Perp DEX', 'Options', 'Prediction Market', 'DEX Aggregator', 'NFT Marketplace', 'Governance Incentives'],
  money: ['RWA', 'Stablecoin', 'Payments', 'CeDeFi', 'Insurance', 'Restaking', 'Staking Pool', 'Liquid Staking', 'Stablecoin Wrapper', 'Chain', 'Reserve Currency', 'DOR', 'Dual-Token Stablecoin'],
};

export function sectorOf(category: string | null): string | null {
  if (category === null) return null;
  for (const [group, cats] of Object.entries(SECTOR_GROUPS)) {
    if (cats.includes(category)) return group;
  }
  return null;
}

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface PeerInfo {
  category: string | null;
  peer_count: number;
  peer_multiple: number;
  peer_multiple_raw: number;
  peer_source: 'category' | 'sector' | 'global';
  sector: string | null;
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
  watchlist_status: 'watchlist' | 'early' | 'above-floor';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    peer_multiple: number;
    peer_multiple_raw: number;
    peer_count: number;
    peer_category: string | null;
    peer_source: 'category' | 'sector' | 'global';
    sector: string | null;
    base_usd: number;
    value_if_launched_usd: number;
    odds: number;
    odds_category: number;
    odds_age: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    size_factor: number;
    age_days: number | null;
    bootstrap_low_usd: number;
    bootstrap_high_usd: number;
    farm_cost_usd: number;
    farm_hours: number;
    farm_value_per_hour_usd: number;
    risk: 'Low' | 'Medium' | 'High';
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

export interface ExcludedRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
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
  value_if_launched_usd: number;
  odds: number;
  odds_category: number;
  odds_age: number;
  peer_multiple: number;
  peer_multiple_raw: number;
  peer_count: number;
  peer_category: string | null;
  peer_source: 'category' | 'sector' | 'global';
  sector: string | null;
  base_usd: number;
  growth_pct: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  size_factor: number;
  bootstrap_low_usd: number;
  bootstrap_high_usd: number;
  farm_cost_usd: number;
  farm_hours: number;
  farm_value_per_hour_usd: number;
  risk: 'Low' | 'Medium' | 'High';
  watchlist: boolean;
  watchlist_status: 'watchlist' | 'early' | 'above-floor';
  comparables: { name: string; mcap_usd: number; tvl_usd: number; multiple: number }[];
  farm_steps: string[];
}

export interface SizeFit {
  n: number;
  slope: number;
  intercept: number;
  r2: number;
  exponent: number;
}

export interface Validation {
  n: number;
  median_log_error: number;
  within_2x: number;
  baseline_median_log_error: number;
  baseline_within_2x: number;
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
  above_floor_size: number;
  live_size: number;
  records_token_size: number;
  pre_token_excluded_size: number;
  total_protocols: number;
  global_multiple: number;
  global_token_share: number;
  total_implied_usd: number;
  total_value_if_launched_usd: number;
  soft_cap_usd: number;
  fit: SizeFit;
  validation: Validation;
  rows: RadarRow[];
  live: LiveRow[];
  excluded: ExcludedRow[];
  peers: { category: string; n: number; median: number; raw_median: number; source: string }[];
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

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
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

/** Why a pre-token protocol is not ranked, for the 758-accounted view. */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) return 'records a token';
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return `category ${p.category} — a product of a token that trades, not a launch of its own`;
  if (VERSIONED.test(p.name)) return 'versioned product name (V2 / 2.0)';
  if (WRAPPED_WORD.test(p.name)) return 'wrapped / staked product name';
  if (EXCHANGE_START.test(p.name)) return 'exchange product name';
  return null;
}

/** Live-token protocols usable as comparables: a positive market cap and TVL. */
export function livePriced(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
}

/** OLS fit of log(market cap) on log(TVL) over the live-token protocols. */
export function fitSizeCurve(live: SnapshotProtocol[]): SizeFit {
  const xs = live.map((p) => Math.log(p.tvl_usd));
  const ys = live.map((p) => Math.log(p.mcap_usd!));
  const n = xs.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) * (xs[i]! - mx);
  }
  const slope = sxx === 0 ? 1 : sxy / sxx;
  const intercept = my - slope * mx;
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const pred = intercept + slope * xs[i]!;
    ssRes += (ys[i]! - pred) * (ys[i]! - pred);
    ssTot += (ys[i]! - my) * (ys[i]! - my);
  }
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  return { n, slope: round4(slope), intercept: round4(intercept), r2: round4(r2), exponent: round4(slope - 1) };
}

export interface PeerPool {
  byCategory: Map<string, SnapshotProtocol[]>;
  global: number;
  live: SnapshotProtocol[];
}

export function peerPool(live: SnapshotProtocol[]): PeerPool {
  const byCategory = new Map<string, SnapshotProtocol[]>();
  for (const p of live) {
    const key = p.category ?? 'Uncategorised';
    const cur = byCategory.get(key) ?? [];
    cur.push(p);
    byCategory.set(key, cur);
  }
  for (const arr of byCategory.values()) arr.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0));
  const global = median(live.map((p) => p.mcap_usd! / p.tvl_usd)) ?? 0.2;
  return { byCategory, global, live };
}

function sectorPool(pool: PeerPool, group: string, excludeSlug?: string): SnapshotProtocol[] {
  const cats = SECTOR_GROUPS[group] ?? [];
  const out: SnapshotProtocol[] = [];
  for (const c of cats) {
    for (const p of pool.byCategory.get(c) ?? []) {
      if (p.slug !== excludeSlug) out.push(p);
    }
  }
  return out;
}

/**
 * The peer multiple for one protocol. Category median with >= 3 peers, else
 * the sector-group pooled median with >= 3, else the global median; then
 * log-shrunk toward the global median with weight n / (n + shrink_k), and
 * clamped to [peer_floor, peer_cap]. `excludeSlug` leaves one protocol out,
 * which is what the leave-one-out validation uses.
 */
export function peerFor(
  p: SnapshotProtocol, pool: PeerPool, model: ModelConstants = MODEL, excludeSlug?: string,
): PeerInfo {
  const key = p.category ?? 'Uncategorised';
  const catPeers = (pool.byCategory.get(key) ?? []).filter((q) => q.slug !== excludeSlug);
  let raw: number;
  let n: number;
  let source: PeerInfo['peer_source'];
  let sector: string | null = null;
  let peerSet: SnapshotProtocol[];
  if (catPeers.length >= model.peer_min_peers) {
    raw = median(catPeers.map((q) => q.mcap_usd! / q.tvl_usd)) ?? pool.global;
    n = catPeers.length;
    source = 'category';
    peerSet = catPeers;
  } else {
    const group = sectorOf(p.category);
    const pooled = group === null ? [] : sectorPool(pool, group, excludeSlug);
    if (pooled.length >= model.peer_min_peers) {
      raw = median(pooled.map((q) => q.mcap_usd! / q.tvl_usd)) ?? pool.global;
      n = pooled.length;
      source = 'sector';
      sector = group;
      peerSet = [...pooled].sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0));
    } else {
      raw = pool.global;
      n = 0;
      source = 'global';
      peerSet = [];
    }
  }
  const w = n === 0 ? 0 : n / (n + model.shrink_k);
  const shrunk = Math.exp(w * Math.log(raw) + (1 - w) * Math.log(pool.global));
  const multiple = clamp(shrunk, model.peer_floor, model.peer_cap);
  const peers = peerSet
    .slice(0, 3)
    .map((q) => ({ name: q.name, mcap_usd: q.mcap_usd!, tvl_usd: q.tvl_usd, multiple: round4(q.mcap_usd! / q.tvl_usd) }));
  return {
    category: source === 'category' ? key : null,
    peer_count: n,
    peer_multiple: round4(multiple),
    peer_multiple_raw: round4(raw),
    peer_source: source,
    sector,
    global_multiple: round4(pool.global),
    peers,
  };
}

export function ageBucket(age: number | null): string {
  if (age === null) return 'unknown';
  if (age < 180) return '<180d';
  if (age < 365) return '180-365d';
  if (age < 730) return '1-2y';
  if (age < 1095) return '2-3y';
  return '3y+';
}

export interface OddsTables {
  globalShare: number;
  byCategory: Map<string, number>;
  byAge: Map<string, number>;
}

/** Smoothed token shares: P(records a token | category) and P(... | age). */
export function oddsTables(snapshot: Snapshot, model: ModelConstants = MODEL): OddsTables {
  const hasToken = (p: SnapshotProtocol): boolean => p.mcap_usd !== null;
  const total = snapshot.protocols.length;
  const globalShare = snapshot.protocols.filter(hasToken).length / Math.max(1, total);
  const k = model.odds_prior_strength;
  const smooth = (t: number, n: number): number => (t + globalShare * k) / (n + k);
  const byCategory = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const key = p.category ?? 'Uncategorised';
    if (!byCategory.has(key)) {
      const ps = snapshot.protocols.filter((q) => (q.category ?? 'Uncategorised') === key);
      byCategory.set(key, smooth(ps.filter(hasToken).length, ps.length));
    }
  }
  const byAge = new Map<string, number>();
  for (const bucket of ['<180d', '180-365d', '1-2y', '2-3y', '3y+']) {
    const ps = snapshot.protocols.filter((q) => ageBucket(ageDays(snapshot.as_of, q.listed_at)) === bucket);
    byAge.set(bucket, ps.length === 0 ? globalShare : smooth(ps.filter(hasToken).length, ps.length));
  }
  return { globalShare, byCategory, byAge };
}

export function launchOdds(
  p: SnapshotProtocol, asOf: string, tables: OddsTables, model: ModelConstants = MODEL,
): { odds: number; oddsCategory: number; oddsAge: number } {
  const oddsCategory = tables.byCategory.get(p.category ?? 'Uncategorised') ?? tables.globalShare;
  const age = ageDays(asOf, p.listed_at);
  const oddsAge = age === null ? tables.globalShare : (tables.byAge.get(ageBucket(age)) ?? tables.globalShare);
  const odds = clamp(0.5 * oddsCategory + 0.5 * oddsAge, model.odds_floor, model.odds_cap);
  return { odds: round4(odds), oddsCategory: round4(oddsCategory), oddsAge: round4(oddsAge) };
}

export interface ImpliedParts {
  impliedRaw: number;
  valueIfLaunched: number;
  base: number;
  sizeFactor: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  chainMult: number;
  age: number | null;
  odds: number;
  oddsCategory: number;
  oddsAge: number;
}

/** Value-if-launched and raw (pre-cap) expected value for one protocol. */
export function impliedParts(
  protocol: SnapshotProtocol, asOf: string, peer: PeerInfo, odds: { odds: number; oddsCategory: number; oddsAge: number },
  fit: SizeFit, model: ModelConstants = MODEL,
): ImpliedParts {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = clamp(rawGrowth, model.growth_floor, model.growth_cap);
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = 1 + model.chain_step * Math.min(Math.max(protocol.chains.length - 1, 0), model.chain_max_extra);
  const sizeFactor = Math.pow(protocol.tvl_usd / model.tvl_reference_usd, fit.exponent);
  const base = peer.peer_multiple * protocol.tvl_usd * sizeFactor;
  const valueIfLaunched = base * growthMult * maturityMult * chainMult;
  return {
    impliedRaw: valueIfLaunched * odds.odds,
    valueIfLaunched: Math.round(valueIfLaunched),
    base: Math.round(base),
    sizeFactor: round4(sizeFactor),
    growthPct,
    growthMult: round4(growthMult),
    maturityMult: round4(maturityMult),
    chainMult: round4(chainMult),
    age,
    odds: odds.odds,
    oddsCategory: odds.oddsCategory,
    oddsAge: odds.oddsAge,
  };
}

/** Deterministic PRNG (mulberry32) — the bootstrap must reproduce exactly. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bootstrap range for the peer multiple: resample the peer set actually used
 * for this row (category, sector pool or all live protocols) 200 times with
 * the seeded PRNG, take the median multiple of each draw, and report the
 * 10th–90th percentile of the resulting expected values. Only peer-multiple
 * uncertainty is bootstrapped; growth, maturity, chains and odds are held.
 */
export function bootstrapRange(
  peer: PeerInfo, pool: PeerPool, parts: ImpliedParts, model: ModelConstants = MODEL,
): { low: number; high: number } {
  let set: number[];
  if (peer.peer_source === 'category' && peer.category !== null) {
    set = (pool.byCategory.get(peer.category) ?? []).map((q) => q.mcap_usd! / q.tvl_usd);
  } else if (peer.peer_source === 'sector' && peer.sector !== null) {
    set = sectorPool(pool, peer.sector).map((q) => q.mcap_usd! / q.tvl_usd);
  } else {
    set = pool.live.map((q) => q.mcap_usd! / q.tvl_usd);
  }
  if (set.length === 0) return { low: Math.round(parts.impliedRaw), high: Math.round(parts.impliedRaw) };
  const rand = mulberry32(model.bootstrap_seed);
  const draws: number[] = [];
  const unit = parts.impliedRaw / peer.peer_multiple;
  for (let d = 0; d < model.bootstrap_draws; d++) {
    const sample: number[] = [];
    for (let i = 0; i < set.length; i++) sample.push(set[Math.floor(rand() * set.length)]!);
    const med = median(sample) ?? pool.global;
    const w = set.length / (set.length + model.shrink_k);
    const shrunk = Math.exp(w * Math.log(med) + (1 - w) * Math.log(pool.global));
    draws.push(unit * clamp(shrunk, model.peer_floor, model.peer_cap));
  }
  draws.sort((a, b) => a - b);
  const at = (q: number): number => draws[Math.min(draws.length - 1, Math.max(0, Math.floor(q * draws.length)))]!;
  return { low: Math.round(at(0.1)), high: Math.round(at(0.9)) };
}

/**
 * Leave-one-out validation on the live-token protocols: predict each one's
 * market cap from the others with the same peer rule and fitted exponent,
 * and do the same with the global median only. Returns median |log error|
 * and the share of predictions within 2x for both.
 */
export function validateModel(
  snapshot: Snapshot, pool: PeerPool, fit: SizeFit, model: ModelConstants = MODEL,
): Validation {
  const live = pool.live;
  const errs: number[] = [];
  const baseErrs: number[] = [];
  for (const p of live) {
    const peer = peerFor(p, pool, model, p.slug);
    const sizeFactor = Math.pow(p.tvl_usd / model.tvl_reference_usd, fit.exponent);
    const pred = peer.peer_multiple * p.tvl_usd * sizeFactor;
    errs.push(Math.abs(Math.log(pred / p.mcap_usd!)));
    const predBase = clamp(pool.global, model.peer_floor, model.peer_cap) * p.tvl_usd * sizeFactor;
    baseErrs.push(Math.abs(Math.log(predBase / p.mcap_usd!)));
  }
  const within = (e: number[]): number => e.filter((x) => x < Math.log(2)).length / Math.max(1, e.length);
  return {
    n: live.length,
    median_log_error: round4(median(errs) ?? 0),
    within_2x: round4(within(errs)),
    baseline_median_log_error: round4(median(baseErrs) ?? 0),
    baseline_within_2x: round4(within(baseErrs)),
  };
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

/** Farm economics for one row: gas cost, hours, and illustrative value per
 *  hour. The per-hour figure assumes a farmer eventually receives 0.01% of
 *  the row's implied value (FARM_SHARE): an explicit yardstick for comparing
 *  rows, never a promised payout — no farmer's share is in the snapshot. */
export const FARM_SHARE = 0.0001;

export function farmEconomics(p: SnapshotProtocol, age: number | null, impliedUsd: number): {
  costUsd: number; hours: number; valuePerHourUsd: number; capitalUsd: number; holdDays: number;
} {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  const weeks = hold / 7;
  const costUsd = Math.round((gas + 2 * weeks) * 100) / 100;
  const hours = Math.round((0.25 + (10 / 60) * weeks + 0.17 + 0.08) * 100) / 100;
  return {
    costUsd,
    hours,
    valuePerHourUsd: Math.round((impliedUsd * FARM_SHARE) / Math.max(hours, 0.01)),
    capitalUsd: capital,
    holdDays: hold,
  };
}

export function riskRating(odds: number, peerSource: PeerInfo['peer_source'], growthPct: number): 'Low' | 'Medium' | 'High' {
  let points = 0;
  if (odds < 0.1) points += 2;
  else if (odds < 0.18) points += 1;
  if (peerSource !== 'category') points += 1;
  if (growthPct < -10) points += 1;
  return points >= 3 ? 'High' : points >= 1 ? 'Medium' : 'Low';
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const live = livePriced(snapshot);
  const pool = peerPool(live);
  const fit = fitSizeCurve(live);
  const tables = oddsTables(snapshot, model);
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  // Every rankable pre-token protocol in the snapshot: the watchlist rows,
  // the early rows below the floor, and the rankable rows above the floor
  // that the watchlist does not name. v1's TVL < floor filter dropped the
  // last group — 20 protocols, including the largest-TVL pre-token one.
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const peer = peerFor(p, pool, model);
    const odds = launchOdds(p, snapshot.as_of, tables, model);
    const parts = impliedParts(p, snapshot.as_of, peer, odds, fit, model);
    return { p, peer, parts };
  });
  const rawTotal = scored.reduce((s, x) => s + x.parts.impliedRaw, 0);
  const capC = model.soft_cap_share * rawTotal;
  const softCap = (raw: number): number => (capC <= 0 ? raw : raw / (1 + raw / capC));

  const rows = scored.map((s) => {
    const implied = Math.max(1, Math.round(softCap(s.parts.impliedRaw)));
    const range = bootstrapRange(s.peer, pool, s.parts, model);
    const econ = farmEconomics(s.p, s.parts.age, implied);
    const status: BoardRow['watchlist_status'] = snapshot.watchlist.includes(s.p.slug)
      ? 'watchlist'
      : s.p.tvl_usd >= snapshot.floor_usd ? 'above-floor' : 'early';
    return {
      rank: 0,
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
      token_status: 'pre-token' as const,
      watchlist: snapshot.watchlist.includes(s.p.slug),
      watchlist_status: status,
      age_days: s.parts.age,
      implied_value_usd: implied,
      model: {
        peer_multiple: s.peer.peer_multiple,
        peer_multiple_raw: s.peer.peer_multiple_raw,
        peer_count: s.peer.peer_count,
        peer_category: s.peer.category,
        peer_source: s.peer.peer_source,
        sector: s.peer.sector,
        base_usd: s.parts.base,
        value_if_launched_usd: s.parts.valueIfLaunched,
        odds: s.parts.odds,
        odds_category: s.parts.oddsCategory,
        odds_age: s.parts.oddsAge,
        growth_pct: s.parts.growthPct,
        growth_multiplier: s.parts.growthMult,
        maturity_multiplier: s.parts.maturityMult,
        chain_multiplier: s.parts.chainMult,
        size_factor: s.parts.sizeFactor,
        age_days: s.parts.age,
        bootstrap_low_usd: Math.max(1, Math.min(Math.round(softCap(range.low)), implied)),
        bootstrap_high_usd: Math.max(1, Math.max(Math.round(softCap(range.high)), implied)),
        farm_cost_usd: econ.costUsd,
        farm_hours: econ.hours,
        farm_value_per_hour_usd: econ.valuePerHourUsd,
        risk: riskRating(s.parts.odds, s.peer.peer_source, s.parts.growthPct),
      },
      comparables: s.peer.peers,
      farm_steps: farmSteps(s.p, s.parts.age).map(stepText),
      _raw: s.parts.impliedRaw,
      _vil: s.parts.valueIfLaunched,
    };
  });
  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows.map(({ _raw: _r, _vil: _v, ...rest }) => rest);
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

export function excludedRows(snapshot: Snapshot): ExcludedRow[] {
  return snapshot.protocols
    .filter((p) => isPreToken(p) && !isRankable(p) && !snapshot.watchlist.includes(p.slug))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .map((p) => ({
      slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd,
      reason: exclusionReason(p) ?? 'not rankable',
    }));
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank, slug: row.slug, name: row.name, category: row.category,
    chains: row.chains, tvl_usd: row.tvl_usd, change_7d: row.change_7d,
    listed_at: row.listed_at, age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    value_if_launched_usd: row.model.value_if_launched_usd,
    odds: row.model.odds, odds_category: row.model.odds_category, odds_age: row.model.odds_age,
    peer_multiple: row.model.peer_multiple, peer_multiple_raw: row.model.peer_multiple_raw,
    peer_count: row.model.peer_count,
    peer_category: row.model.peer_category,
    peer_source: row.model.peer_source, sector: row.model.sector,
    base_usd: row.model.base_usd, growth_pct: row.model.growth_pct,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    size_factor: row.model.size_factor,
    bootstrap_low_usd: row.model.bootstrap_low_usd,
    bootstrap_high_usd: row.model.bootstrap_high_usd,
    farm_cost_usd: row.model.farm_cost_usd,
    farm_hours: row.model.farm_hours,
    farm_value_per_hour_usd: row.model.farm_value_per_hour_usd,
    risk: row.model.risk,
    watchlist: row.watchlist, watchlist_status: row.watchlist_status,
    comparables: row.comparables, farm_steps: row.farm_steps,
  };
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const livePricedList = livePriced(snapshot);
  const pool = peerPool(livePricedList);
  const fit = fitSizeCurve(livePricedList);
  const validation = validateModel(snapshot, pool, fit, model);
  const tables = oddsTables(snapshot, model);
  const excluded = excludedRows(snapshot);
  const peers = [...pool.byCategory.entries()]
    .map(([category, arr]) => {
      const raw = median(arr.map((p) => p.mcap_usd! / p.tvl_usd)) ?? pool.global;
      const n = arr.length;
      const w = n / (n + model.shrink_k);
      const shrunk = Math.exp(w * Math.log(raw) + (1 - w) * Math.log(pool.global));
      return {
        category, n,
        median: round4(clamp(shrunk, model.peer_floor, model.peer_cap)),
        raw_median: round4(raw),
        source: n >= model.peer_min_peers ? 'category' : (sectorOf(category) ?? 'global'),
      };
    })
    .sort((a, b) => b.n - a.n);
  const rawTotal = board.reduce((s, r) => s + r.model.value_if_launched_usd * r.model.odds, 0);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => r.watchlist_status === 'early').length,
    above_floor_size: board.filter((r) => r.watchlist_status === 'above-floor').length,
    live_size: live.length,
    records_token_size: snapshot.protocols.filter((p) => !isPreToken(p)).length,
    pre_token_excluded_size: excluded.length,
    total_protocols: snapshot.protocols.length,
    global_multiple: round4(pool.global),
    global_token_share: round4(tables.globalShare),
    total_implied_usd: board.reduce((s, r) => s + r.implied_value_usd, 0),
    total_value_if_launched_usd: board.reduce((s, r) => s + r.model.value_if_launched_usd, 0),
    soft_cap_usd: Math.round(model.soft_cap_share * rawTotal),
    fit,
    validation,
    rows: board.map(radarRow),
    live,
    excluded,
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
