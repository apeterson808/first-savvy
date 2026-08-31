import { isSimilarDescription } from './similarTransactions';

function normalizeText(text) {
  if (!text) return '';
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function ruleMatchesTransaction(rule, transaction) {
  if (!rule.is_enabled) return false;
  if (!rule.match_description_pattern) return false;

  const desc = rule.match_original_description_pattern
    ? (transaction.original_description || transaction.description || '')
    : (transaction.description || transaction.original_description || '');

  if (!desc) return false;

  const pattern = rule.match_description_pattern.toLowerCase();
  const target = normalizeText(desc);
  const mode = rule.match_description_mode || 'contains';

  if (mode === 'contains') return target.includes(pattern);
  if (mode === 'starts_with') return target.startsWith(pattern);
  if (mode === 'ends_with') return target.endsWith(pattern);
  if (mode === 'equals') return target === pattern;
  return target.includes(pattern);
}

const MAX_SUGGESTIONS = 3;

export function suggestCategoryForTransaction(transaction, { postedTransactions = [], rules = [] }) {
  if (!transaction) return null;
  if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment') return null;

  const desc = transaction.original_description || transaction.description || '';
  if (!desc) return null;

  const normalizedDesc = normalizeText(desc);

  // Phase 1: Check categorization rules
  const ruleMatches = [];
  for (const rule of rules) {
    if (ruleMatchesTransaction(rule, transaction) && rule.action_set_category_id) {
      ruleMatches.push({ categoryId: rule.action_set_category_id, score: 100, source: 'rule' });
    }
  }

  // Phase 2: Check similar posted transactions
  const similarMatches = [];
  for (const txn of postedTransactions) {
    if (txn.id === transaction.id) continue;
    if (!txn.category_account_id) continue;
    const txnDesc = txn.original_description || txn.description || '';
    if (!txnDesc) continue;
    if (isSimilarDescription(desc, txnDesc)) {
      const txnNorm = normalizeText(txnDesc);
      const exactMatch = txnNorm === normalizedDesc;
      similarMatches.push({
        categoryId: txn.category_account_id,
        score: exactMatch ? 50 : 25,
        source: 'similar',
      });
    }
  }

  const allMatches = [...ruleMatches, ...similarMatches];

  if (allMatches.length === 0) return null;

  const counts = {};
  for (const m of allMatches) {
    const key = m.categoryId;
    if (!counts[key]) counts[key] = { count: 0, maxScore: 0, source: m.source };
    counts[key].count++;
    if (m.score > counts[key].maxScore) counts[key].maxScore = m.score;
    if (m.source === 'rule') counts[key].source = 'rule';
  }

  const sorted = Object.entries(counts).sort((a, b) => {
    if (b[1].maxScore !== a[1].maxScore) return b[1].maxScore - a[1].maxScore;
    return b[1].count - a[1].count;
  });

  if (sorted.length === 0) return null;

  const topSuggestions = sorted.slice(0, MAX_SUGGESTIONS).map(([categoryId]) => categoryId);

  return {
    categoryId: topSuggestions[0],
    allSuggestions: topSuggestions,
  };
}

export function buildCategorySuggestions(transactions, { postedTransactions = [], rules = [] }) {
  const suggestions = {};
  for (const txn of transactions) {
    if (txn.category_account_id || txn.pending_category_id) continue;
    const suggestion = suggestCategoryForTransaction(txn, { postedTransactions, rules });
    if (suggestion) {
      suggestions[txn.id] = suggestion;
    }
  }
  return suggestions;
}
