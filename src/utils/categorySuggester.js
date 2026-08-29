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

export function suggestCategoryForTransaction(transaction, { postedTransactions = [], rules = [] }) {
  if (!transaction) return null;
  if (transaction.category_account_id || transaction.pending_category_id) return null;
  if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment') return null;

  const desc = transaction.original_description || transaction.description || '';
  if (!desc) return null;

  for (const rule of rules) {
    if (ruleMatchesTransaction(rule, transaction) && rule.action_set_category_id) {
      return { categoryId: rule.action_set_category_id, confidence: 'high', source: 'rule' };
    }
  }

  const normalizedDesc = normalizeText(desc);
  const matches = [];
  for (const txn of postedTransactions) {
    if (txn.id === transaction.id) continue;
    if (!txn.category_account_id) continue;
    const txnDesc = txn.original_description || txn.description || '';
    if (!txnDesc) continue;
    if (isSimilarDescription(desc, txnDesc)) {
      const txnNorm = normalizeText(txnDesc);
      const confidence = txnNorm === normalizedDesc ? 'high' : 'medium';
      matches.push({ categoryId: txn.category_account_id, confidence });
    }
  }

  if (matches.length === 0) return null;

  const counts = {};
  for (const m of matches) {
    const key = m.categoryId;
    if (!counts[key]) counts[key] = { count: 0, maxConfidence: 'low' };
    counts[key].count++;
    if (m.confidence === 'high') counts[key].maxConfidence = 'high';
    else if (m.confidence === 'medium' && counts[key].maxConfidence !== 'high') counts[key].maxConfidence = 'medium';
  }

  const sorted = Object.entries(counts).sort((a, b) => {
    if (b[1].count !== a[1].count) return b[1].count - a[1].count;
    const confOrder = { high: 3, medium: 2, low: 1 };
    return confOrder[b[1].maxConfidence] - confOrder[a[1].maxConfidence];
  });

  if (sorted.length === 0) return null;

  const [categoryId, info] = sorted[0];
  return { categoryId, confidence: info.maxConfidence, source: 'similar' };
}

export function buildCategorySuggestions(transactions, { postedTransactions = [], rules = [] }) {
  const suggestions = {};
  for (const txn of transactions) {
    const suggestion = suggestCategoryForTransaction(txn, { postedTransactions, rules });
    if (suggestion) {
      suggestions[txn.id] = suggestion;
    }
  }
  return suggestions;
}


export { buildCategorySuggestions }