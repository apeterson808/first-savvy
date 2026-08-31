const INCOME_KEYWORDS = [
  { pattern: /\b(salary|wage|paycheck|pay roll|payroll|income from job)\b/i, subType: 'Employment Income' },
  { pattern: /\b(self.?employ|freelance|contractor|1099|gig|side hustle|consulting fee)\b/i, subType: 'Self-Employment Income' },
  { pattern: /\b(rent(al)? income|rent received|tenant payment)\b/i, subType: 'Rental Income' },
  { pattern: /\b(dividend|interest income|capital gains|stock|investment income|crypto)\b/i, subType: 'Investment Income' },
  { pattern: /\b(interest|bank interest|savings interest|cd|apy)\b/i, subType: 'Interest Income' },
  { pattern: /\b(royalt|affiliate|commission|referral)\b/i, subType: 'Royalties & Affiliates' },
  { pattern: /\b(social security|disability|unemployment|benefits|pension|retirement income|ssi|snap|food stamp|welfare)\b/i, subType: 'Government Benefits' },
  { pattern: /\b(subscription revenue|recurring revenue|saas)\b/i, subType: 'Subscription Revenue' },
  { pattern: /\b(product sale|merchandise|inventory sale|shopify|etsy|ebay)\b/i, subType: 'Product Sales' },
  { pattern: /\b(service revenue|fee income|service charge)\b/i, subType: 'Service Revenue' },
  { pattern: /\b(refund|rebate|return|contra)\b/i, subType: 'Contra Revenue' },
];

const EXPENSE_KEYWORDS = [
  { pattern: /\b(grocer|groceries|supermarket|food|food store|trader joe|whole foods|aldi|costco|sam'?s club|walmart|kroger|safeway|publix|aldi|food 4 less|foodland|sprouts)\b/i, subType: 'Food & Drink' },
  { pattern: /\b(restaurant|dining|eat out|dinner|lunch|breakfast|brunch|cafe|coffee|starbucks|mcdonald|burger king|wendy|taco bell|chipotle|subway|pizza|doordash|uber eats|grubhub|seamless|postmates|takeout|take.?out)\b/i, subType: 'Food & Drink' },
  { pattern: /\b(rent|mortgage|hoa|property tax|home insurance|housing|apartment|lease|landlord|property management)\b/i, subType: 'Housing & Utilities' },
  { pattern: /\b(electric|electricity|power|gas bill|water bill|sewer|trash|garbage|utility|utilities|internet|wifi|broadband|cable|comcast|xfinity|verizon|att|t-?mobile|sprint|phone bill|cell phone|heating|propane|natural gas)\b/i, subType: 'Housing & Utilities' },
  { pattern: /\b(gas|fuel|gasoline|chevron|shell|exxon|bp|arco|mobil|marathon|sunoco|valero|tesoro|car wash|parking|toll|uber|lyft|taxi|rideshare|transit|bus|subway|metro|train|bicycle|bike|car repair|auto repair|oil change|registration|dmv|vehicle)\b/i, subType: 'Transportation' },
  { pattern: /\b(car payment|auto loan|car loan|vehicle loan|car insurance|auto insurance|geico|progressive|state farm|allstate|farmers|usaa)\b/i, subType: 'Transportation' },
  { pattern: /\b(health|medical|doctor|hospital|dental|dentist|vision|eye|optometrist|prescription|pharmacy|cvss|walgreens|therapy|counselor|chiropractor|urgent care|er|emergency room|co.?pay|copay|deductible|premium)\b/i, subType: 'Health & Wellness' },
  { pattern: /\b(gym|fitness|workout|yoga|pilates|crossfit|planet fitness|la fitness|anytime|membership|personal trainer)\b/i, subType: 'Health & Wellness' },
  { pattern: /\b(insurance|life insurance|renters insurance|homeowners insurance)\b/i, subType: 'Health & Wellness' },
  { pattern: /\b(child|kid|baby|diaper|formula|daycare|preschool|after school|babysitter|nanny|childcare|tuition|school|college|university|education|class|course|lesson|tutor|textbook|school supply|backpack)\b/i, subType: 'Family & Lifestyle' },
  { pattern: /\b(pet|dog|cat|vet|veterinary|grooming|kibble|pet food|petco|petsmart|animal)\b/i, subType: 'Family & Lifestyle' },
  { pattern: /\b(clothes|clothing|shoes|apparel|fashion|wardrobe|target|marshalls|tj maxx|ross|nordstrom|macy|kohl|gap|old navy|h & m|zara|uniqlo|amazon|online shopping|shopping)\b/i, subType: 'Family & Lifestyle' },
  { pattern: /\b(barber|salon|haircut|hair|nail|manicure|pedicure|spa|massage|beauty|cosmetic|makeup|skincare|personal care|hygiene|deodorant|toothpaste|soap|shampoo)\b/i, subType: 'Family & Lifestyle' },
  { pattern: /\b(netflix|spotify|hulu|disney|amazon prime|apple tv|hbo|max|paramount|peacock|youtube|streaming|movie|cinema|theater|ticket|concert|music|game|gaming|xbox|playstation|nintendo|steam|twitch|entertainment)\b/i, subType: 'Entertainment & Travel' },
  { pattern: /\b(flight|airline|airfare|hotel|motel|airbnb|vacation|travel|trip|cruise|resort|booking|expedia|kayak|priceline|marriott|hilton|hyatt|holiday|getaway)\b/i, subType: 'Entertainment & Travel' },
  { pattern: /\b(charity|donation|church|tithe|offer|nonprofit|fundraiser|go.?fund.?me|kickstarter|patreon|giving|donate)\b/i, subType: 'Giving' },
  { pattern: /\b(tax|federal tax|state tax|property tax|income tax|irs|tax return|tax payment)\b/i, subType: 'Personal Taxes' },
  { pattern: /\b(subscription|software|app|saas|adobe|microsoft|google|dropbox|evernote|notion|slack|zoom|github|icloud|google one|app store)\b/i, subType: 'Software & Subscriptions' },
];

const INCOME_DEFAULTS = { subType: 'Uncategorized Income', section: 'income' };
const EXPENSE_DEFAULTS = { subType: 'Other Expense', section: 'expense' };

export function suggestCategoryDetail(name, seedSection = null) {
  if (!name || !name.trim()) {
    if (seedSection === 'income') return INCOME_DEFAULTS;
    if (seedSection === 'expense') return EXPENSE_DEFAULTS;
    return EXPENSE_DEFAULTS;
  }

  const lowerName = name.toLowerCase();

  const incomeMatch = INCOME_KEYWORDS.find((k) => k.pattern.test(lowerName));
  if (incomeMatch) {
    return { subType: incomeMatch.subType, section: 'income' };
  }

  const expenseMatch = EXPENSE_KEYWORDS.find((k) => k.pattern.test(lowerName));
  if (expenseMatch) {
    return { subType: expenseMatch.subType, section: 'expense' };
  }

  if (seedSection === 'income') return INCOME_DEFAULTS;
  if (seedSection === 'expense') return EXPENSE_DEFAULTS;

  return EXPENSE_DEFAULTS;
}
