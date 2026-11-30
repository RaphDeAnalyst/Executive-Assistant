import { StockRecord } from '../types/brief';
import { canonicalProductSkeleton } from './format';

// Generic retail product tier/variant modifiers that distinguish distinct SKUs
const TIER_TOKENS = new Set([
  'plus',
  'pro',
  'max',
  'ultra',
  'mini',
  'air',
  'fold',
  'flip',
  'fe',
  'lite',
  'se',
  'studio',
  'xl',
  'xxl',
  'small',
  'medium',
  'large',
]);

// Generic optional descriptors that may appear in one list and be omitted in another
const OPTIONAL_FILLER_TOKENS = new Set([
  'gen',
  'generation',
  'edition',
  'series',
  'new',
  'model',
  'version',
]);

const CAPACITY_REGEX = /^(\d+(?:gb|tb|mb|mah|w|ml|kg|l|g))$/;

function normalizeToken(tok: string): string {
  if (tok === '1st') return '1';
  if (tok === '2nd') return '2';
  if (tok === '3rd') return '3';
  if (tok === '4th') return '4';
  if (tok === '5th') return '5';
  return tok;
}

export function tokenizeProductName(name: string): string[] {
  const preCleaned = name
    .replace(/['"()\[\],./\\_-]+/g, ' ')
    .replace(/(\d+)\s*(gb|tb|mb|mah|w|ml|kg|l|g)\b/gi, '$1$2')
    .toLowerCase();

  const rawTokens = preCleaned.split(/\s+/).filter(Boolean);
  return rawTokens.map(normalizeToken);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

/**
 * Expands any concatenated token in `tokens` that matches two adjacent tokens in `otherTokens`
 * (e.g. ["promax"] vs ["pro", "max"] -> ["pro", "max"]) without hardcoding product names.
 */
function alignConcatenatedTokens(tokens: string[], otherTokens: string[]): string[] {
  const adjacentPairs = new Map<string, [string, string]>();
  for (let i = 0; i < otherTokens.length - 1; i++) {
    adjacentPairs.set(`${otherTokens[i]}${otherTokens[i + 1]}`, [
      otherTokens[i],
      otherTokens[i + 1],
    ]);
  }
  const out: string[] = [];
  for (const tok of tokens) {
    const split = adjacentPairs.get(tok);
    if (split) {
      out.push(split[0], split[1]);
    } else {
      out.push(tok);
    }
  }
  return out;
}

export interface StockMatchSuggestion {
  stockRecord: StockRecord;
  score: number;
  reason: string;
}

export function findBestStockMatch(
  salesProductName: string,
  stockRecords: StockRecord[]
): StockMatchSuggestion | null {
  if (stockRecords.length === 0) return null;

  const salesSkel = canonicalProductSkeleton(salesProductName);
  const rawSalesTokens = tokenizeProductName(salesProductName);

  let best: StockMatchSuggestion | null = null;

  for (const stock of stockRecords) {
    const stockSkel = canonicalProductSkeleton(stock.productDisplay);

    // 1. Exact skeleton match (case, spacing, punctuation differences)
    if (salesSkel && salesSkel === stockSkel) {
      return {
        stockRecord: stock,
        score: 1.0,
        reason: 'Spacing or punctuation variant',
      };
    }

    const rawStockTokens = tokenizeProductName(stock.productDisplay);
    const salesTokensAll = alignConcatenatedTokens(rawSalesTokens, rawStockTokens);
    const stockTokensAll = alignConcatenatedTokens(rawStockTokens, rawSalesTokens);

    const salesCoreTokens = salesTokensAll.filter((t) => !OPTIONAL_FILLER_TOKENS.has(t));
    const stockCoreTokens = stockTokensAll.filter((t) => !OPTIONAL_FILLER_TOKENS.has(t));
    const salesTiers = new Set(salesTokensAll.filter((t) => TIER_TOKENS.has(t)));
    const stockTiers = new Set(stockTokensAll.filter((t) => TIER_TOKENS.has(t)));
    const salesCapacities = new Set(salesTokensAll.filter((t) => CAPACITY_REGEX.test(t)));
    const stockCapacities = new Set(stockTokensAll.filter((t) => CAPACITY_REGEX.test(t)));

    // Reject if generic tier/variant modifiers disagree (e.g. "Plus" vs non-Plus)
    let tierMismatch = false;
    for (const t of salesTiers) {
      if (!stockTiers.has(t)) {
        tierMismatch = true;
        break;
      }
    }
    if (!tierMismatch) {
      for (const t of stockTiers) {
        if (!salesTiers.has(t)) {
          tierMismatch = true;
          break;
        }
      }
    }
    if (tierMismatch) continue;

    // Reject if both specify capacity/measurement and they don't match
    if (salesCapacities.size > 0 && stockCapacities.size > 0) {
      const capOverlap = Array.from(salesCapacities).some((c) => stockCapacities.has(c));
      if (!capOverlap) continue;
    }

    // Reject if both specify non-capacity model numbers and they disagree
    const salesModelNums = salesCoreTokens.filter(
      (t) => /\d/.test(t) && !CAPACITY_REGEX.test(t)
    );
    const stockModelNums = stockCoreTokens.filter(
      (t) => /\d/.test(t) && !CAPACITY_REGEX.test(t)
    );
    if (salesModelNums.length > 0 && stockModelNums.length > 0) {
      const allSalesNumsMatch = salesModelNums.every((n) => stockModelNums.includes(n));
      const allStockNumsMatch = stockModelNums.every((n) => salesModelNums.includes(n));
      if (!allSalesNumsMatch || !allStockNumsMatch) continue;
    }

    // Compute token overlap (including single-character typos on longer tokens)
    const stockCoreSet = new Set(stockCoreTokens);
    let matchedCore = 0;
    for (const st of salesCoreTokens) {
      if (stockCoreSet.has(st)) {
        matchedCore += 1;
      } else if (
        st.length >= 4 &&
        stockCoreTokens.some((cand) => levenshtein(st, cand) <= 1)
      ) {
        matchedCore += 0.9;
      }
    }

    const salesCoverage = salesCoreTokens.length > 0 ? matchedCore / salesCoreTokens.length : 0;
    const stockCoverage = stockCoreTokens.length > 0 ? matchedCore / stockCoreTokens.length : 0;
    const harmonicScore =
      salesCoverage + stockCoverage > 0
        ? (2 * salesCoverage * stockCoverage) / (salesCoverage + stockCoverage)
        : 0;

    const maxLen = Math.max(salesSkel.length, stockSkel.length);
    const skelDist = levenshtein(salesSkel, stockSkel);
    const skelSim = maxLen > 0 ? 1 - skelDist / maxLen : 0;

    const combinedScore = Math.max(harmonicScore, skelSim);

    // Generic match thresholds:
    // - Subset/partial match (all core tokens of one side appear in the other)
    // - Strong multi-token match (>= 3 matching tokens with >= 0.74 harmonic similarity, or >= 0.78 on >= 2 tokens)
    const isSubsetMatch = salesCoverage >= 0.95 && stockCoverage >= 0.65;
    const isThreeTokenMatch = matchedCore >= 3 && harmonicScore >= 0.74;
    const isStrongMatch = combinedScore >= 0.78 && matchedCore >= 2;

    if (isSubsetMatch || isThreeTokenMatch || isStrongMatch) {
      let reason = 'Similar product name';
      if (
        salesCoreTokens.length === stockCoreTokens.length &&
        matchedCore >= salesCoreTokens.length
      ) {
        reason = 'Word order or casing match';
      } else if (salesCoverage >= 0.95 || stockCoverage >= 0.95) {
        reason = 'Partial name match';
      } else if (skelSim >= 0.85) {
        reason = 'Spelling variant';
      }

      if (!best || combinedScore > best.score) {
        best = {
          stockRecord: stock,
          score: combinedScore,
          reason,
        };
      }
    }
  }

  return best;
}
