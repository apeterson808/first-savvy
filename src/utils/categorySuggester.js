import { isSimilarDescription } from './similarTransactions';
import { supabase } from '@/api/supabaseClient';

function normalizeText(text) {
  if (!text) return '';
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractTokens(text) {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'by', 'purchase', 'store', 'delivery', 'payment']);
  return normalizeText(text)
    .split(' ')
    .filter(t => t.length > 2 && !stopWords.has(t));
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

// Keyword map for master library fallback matching.
// Maps common transaction keywords to [account_number, sub_order, display_name].
// Built from personal-eligible chart_of_accounts + account_templates rows.
const MASTER_KEYWORD_MAP = [
  // Food & Drink (9910)
  { keywords: ['grocery', 'groceries', 'trader joe', 'whole foods', 'safeway', 'kroger', 'albertsons', 'wegmans', 'publix', 'costco', 'sam club', 'food', 'market', 'supermarket'], account: 9910, sub: 1, name: 'Groceries' },
  { keywords: ['restaurant', 'olive garden', 'mcdonald', 'burger king', 'wendy', 'taco bell', 'chick fil', 'subway', 'starbucks', 'dunkin', 'chipotle', 'panera', 'cafe', 'diner', 'grill', 'bistro', 'pizza', 'bar', 'tavern'], account: 9910, sub: 2, name: 'Restaurants & Bars' },
  { keywords: ['doordash', 'uber eats', 'grubhub', 'postmates', 'delivery', 'takeout', 'take out', 'catering'], account: 9910, sub: 3, name: 'Food Delivery' },

  // Housing & Utilities (9900)
  { keywords: ['rent', 'landlord', 'apartment', 'leasing'], account: 9900, sub: 1, name: 'Rent' },
  { keywords: ['mortgage', 'home loan'], account: 9900, sub: 2, name: 'Mortgage' },
  { keywords: ['electric', 'electricity', 'power company'], account: 9900, sub: 10, name: 'Electric' },
  { keywords: ['gas company', 'natural gas'], account: 9900, sub: 11, name: 'Gas' },
  { keywords: ['water', 'trash', 'sewer', 'garbage'], account: 9900, sub: 12, name: 'Water & Trash' },
  { keywords: ['internet', 'comcast', 'xfinity', 'verizon', 'spectrum', 'att', 'cable', 'wifi', 'broadband'], account: 9900, sub: 13, name: 'Internet & Cable' },
  { keywords: ['phone', 'cell', 'mobile', 't mobile', 'verizon wireless', 'at&t', 'sprint'], account: 9900, sub: 14, name: 'Phone' },

  // Transportation (9920)
  { keywords: ['gas', 'chevron', 'shell', 'exxon', 'bp', 'mobil', 'arco', 'valero', 'fuel', 'gasoline', 'sunoco', 'circle k', 'speedway', 'racetrac'], account: 9920, sub: 1, name: 'Fuel' },
  { keywords: ['uber', 'lyft', 'taxi', 'cab', 'rideshare'], account: 9920, sub: 2, name: 'Rideshare & Taxi' },
  { keywords: ['parking', 'toll', 'metro', 'transit', 'bus', 'subway pass', 'train fare'], account: 9920, sub: 3, name: 'Parking & Transit' },
  { keywords: ['auto repair', 'mechanic', 'oil change', 'car wash', 'tire', 'autozone', 'advance auto', 'oreilly', 'napa auto'], account: 9920, sub: 4, name: 'Auto Maintenance' },
  { keywords: ['car insurance', 'auto insurance', 'geico', 'progressive', 'state farm', 'allstate', 'usaa', 'liberty mutual'], account: 9920, sub: 5, name: 'Auto Insurance' },

  // Entertainment & Travel (9950)
  { keywords: ['netflix', 'spotify', 'hulu', 'disney plus', 'disney+', 'amazon prime', 'apple tv', 'hbo', 'max', 'paramount', 'peacock', 'subscription', 'subscriptions'], account: 9950, sub: 1, name: 'Subscriptions' },
  { keywords: ['movie', 'cinema', 'amc', 'regal', 'theater', 'theatre', 'fandango', 'imax'], account: 9950, sub: 2, name: 'Movies & Events' },
  { keywords: ['marriott', 'hilton', 'hyatt', 'hotel', 'motel', 'airbnb', 'lodging', 'resort', 'expedia', 'booking.com', 'travel', 'vacation', 'flight', 'airline', 'delta', 'united', 'american airlines', 'southwest', 'jetblue', 'spirit', 'frontier'], account: 9950, sub: 3, name: 'Travel & Lodging' },
  { keywords: ['steam', 'playstation', 'xbox', 'nintendo', 'game', 'gaming', 'epic games', 'twitch'], account: 9950, sub: 4, name: 'Gaming' },

  // Health & Wellness (9930)
  { keywords: ['pharmacy', 'cvs', 'walgreens', 'rite aid', 'prescription', 'medication', 'drug'], account: 9930, sub: 1, name: 'Pharmacy & Medical' },
  { keywords: ['gym', 'fitness', 'planet fitness', 'la fitness', '24 hour', 'crossfit', 'yoga', 'pilates', 'personal trainer'], account: 9930, sub: 2, name: 'Gym & Fitness' },
  { keywords: ['doctor', 'dental', 'dentist', 'optometrist', 'eye exam', 'medical', 'clinic', 'hospital', 'urgent care', 'copay'], account: 9930, sub: 3, name: 'Medical & Dental' },
  { keywords: ['health insurance', 'medical insurance', 'blue cross', 'aetna', 'cigna', 'kaiser'], account: 9930, sub: 4, name: 'Health Insurance' },

  // Family & Lifestyle (9940)
  { keywords: ['target', 'walmart', 'amazon', 'best buy', 'ebay', 'etsy', 'retail', 'shopping', 'mall', 'department store', 'macy', 'nordstrom', 'kohl'], account: 9940, sub: 1, name: 'Shopping & Retail' },
  { keywords: ['school', 'tuition', 'college', 'university', 'education', 'course', 'class', 'textbook', 'udemy', 'coursera'], account: 9940, sub: 2, name: 'Education' },
  { keywords: ['daycare', 'childcare', 'babysitter', 'nanny', 'after school', 'kids'], account: 9940, sub: 3, name: 'Childcare' },
  { keywords: ['pet', 'vet', 'veterinary', 'petco', 'petsmart', 'grooming', 'kennel'], account: 9940, sub: 4, name: 'Pets' },
  { keywords: ['barber', 'salon', 'haircut', 'spa', 'massage', 'nails', 'beauty', 'cosmetics', 'sephora', 'ulta'], account: 9940, sub: 5, name: 'Personal Care' },
  { keywords: ['apple store', 'apple', 'best buy', 'electronics', 'gadget', 'tech', 'computer', 'laptop'], account: 9940, sub: 6, name: 'Electronics' },

  // Giving (9960)
  { keywords: ['donation', 'charity', 'church', 'tithe', 'offer', 'fundraiser', 'go fund me', 'gofundme', 'red cross', 'salvation army'], account: 9960, sub: 1, name: 'Charitable Giving' },
  { keywords: ['gift', 'present', 'birthday gift', 'christmas'], account: 9960, sub: 2, name: 'Gifts' },

  // Personal Taxes (9970)
  { keywords: ['irs', 'tax', 'taxes', 'income tax', 'property tax', 'state tax', 'federal tax'], account: 9970, sub: 1, name: 'Income Tax' },

  // Other Expense (9999)
  { keywords: ['fee', 'charge', 'penalty', 'overdraft', 'atm', 'bank fee', 'late fee', 'service charge', 'finance charge'], account: 9999, sub: 1, name: 'Other Expense' },

  // Income (7900-7999)
  { keywords: ['salary', 'payroll', 'paycheck', 'direct deposit', 'wages', 'pay'], account: 7900, sub: 1, name: 'Employment Income' },
  { keywords: ['freelance', 'contract', '1099', 'self employed', 'consulting', 'gig'], account: 7910, sub: 1, name: 'Self-Employment Income' },
  { keywords: ['rental income', 'tenant', 'rent collected'], account: 7920, sub: 1, name: 'Rental Income' },
  { keywords: ['dividend', 'interest income', 'capital gains', 'investment', 'brokerage', 'stock sale'], account: 7930, sub: 1, name: 'Investment Income' },
  { keywords: ['interest', 'savings interest', 'bank interest'], account: 7940, sub: 1, name: 'Interest Income' },
  { keywords: ['refund', 'cashback', 'rebate', 'reward'], account: 7970, sub: 1, name: 'Other Miscellaneous Income' },
];

function matchMasterLibrary(description) {
  const normalized = normalizeText(description);
  if (!normalized) return null;

  const descTokens = new Set(extractTokens(description));
  if (descTokens.size === 0) return null;

  let bestMatch = null;
  let bestScore = 0;

  for (const entry of MASTER_KEYWORD_MAP) {
    for (const keyword of entry.keywords) {
      const keywordNorm = normalizeText(keyword);
      if (!keywordNorm) continue;

      // Direct substring match gives highest confidence
      if (normalized.includes(keywordNorm)) {
        const score = keywordNorm.length >= 4 ? 15 : 10;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = entry;
        }
        continue;
      }

      // Token overlap match (Jaccard-style)
      const keywordTokens = new Set(extractTokens(keyword));
      if (keywordTokens.size === 0) continue;

      let overlap = 0;
      for (const t of keywordTokens) {
        if (descTokens.has(t)) overlap++;
      }

      if (overlap > 0) {
        const union = new Set([...descTokens, ...keywordTokens]).size;
        const score = Math.round((overlap / union) * 12);
        if (score > bestScore) {
          bestScore = score;
          bestMatch = entry;
        }
      }
    }
  }

  if (!bestMatch || bestScore < 5) return null;

  return {
    categoryId: `library-${bestMatch.account}-${bestMatch.sub}`,
    score: bestScore,
    source: 'master_library',
    displayName: bestMatch.name,
  };
}

export function suggestCategoryForTransaction(transaction, { postedTransactions = [], rules = [], activeAccountNumbers = new Set() }) {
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
    if (!txn.category_account_id && !txn.pending_category_id) continue;
    const txnDesc = txn.original_description || txn.description || '';
    if (!txnDesc) continue;
    if (isSimilarDescription(desc, txnDesc)) {
      const txnNorm = normalizeText(txnDesc);
      const exactMatch = txnNorm === normalizedDesc;
      const catId = txn.category_account_id || txn.pending_category_id;
      similarMatches.push({
        categoryId: catId,
        score: exactMatch ? 50 : 25,
        source: 'similar',
      });
    }
  }

  const allMatches = [...ruleMatches, ...similarMatches];

  // Phase 3: If no high-confidence match from rules or history, fall back to master library
  if (allMatches.length === 0) {
    const libraryMatch = matchMasterLibrary(desc);
    if (libraryMatch) {
      // Skip if the user has already activated this account (it would be a real UUID,
      // and would have been caught by the similar-posted-transactions phase already,
      // but this is a safety check)
      if (!activeAccountNumbers.has(libraryMatch.categoryId)) {
        allMatches.push(libraryMatch);
      }
    }
  }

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

export function buildCategorySuggestions(transactions, { postedTransactions = [], rules = [], activeAccountNumbers = new Set() }) {
  const suggestions = {};
  for (const txn of transactions) {
    if (txn.category_account_id || txn.pending_category_id) continue;
    const suggestion = suggestCategoryForTransaction(txn, { postedTransactions, rules, activeAccountNumbers });
    if (suggestion) {
      suggestions[txn.id] = suggestion;
    }
  }
  return suggestions;
}
