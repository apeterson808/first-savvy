// Community property states in the US (plus Wisconsin which uses similar "marital property" law)
const COMMUNITY_PROPERTY_STATES = new Set([
  'AZ', 'CA', 'ID', 'LA', 'NM', 'NV', 'TX', 'WA', 'WI',
  // Alaska is opt-in — not included by default
]);

export function isCommunityPropertyState(stateCode) {
  if (!stateCode) return false;
  return COMMUNITY_PROPERTY_STATES.has(stateCode.toUpperCase());
}

/**
 * Given an account and household context, returns the ownership split for a specific viewer.
 *
 * @param {object} account - The chart of accounts record
 * @param {string|null} viewerName - The owner_tag value for the person viewing (or null for household)
 * @param {string|null} stateCode - Two-letter state code from user_settings
 * @param {string|null} marriageDate - ISO date string of marriage date
 * @returns {{ myPct: number, legalBasis: string }}
 *   myPct: 0–100 percentage of this account's balance that belongs to the viewer
 *   legalBasis: short human-readable explanation
 */
export function getAccountOwnershipSplit(account, viewerName, stateCode, marriageDate) {
  const ownerTag = account.owner_tag || 'household';
  const isCustodial = account.is_custodial === true;

  // Custodial accounts belong to the child — not the individual viewer, but shown in household view
  if (isCustodial) {
    if (!viewerName) return { myPct: 100, legalBasis: 'Custodial — child\'s account' };
    return { myPct: 0, legalBasis: 'Custodial — child\'s account' };
  }

  // Household view: always 100%
  if (!viewerName) {
    return { myPct: 100, legalBasis: 'Household total' };
  }

  const isMine = ownerTag === 'household' || ownerTag === viewerName;
  const isCP = isCommunityPropertyState(stateCode);

  // Explicit separate property reason overrides everything
  if (account.separate_property_reason) {
    if (!isMine) return { myPct: 0, legalBasis: separatePropertyLabel(account.separate_property_reason, ownerTag) };
    return { myPct: 100, legalBasis: separatePropertyLabel(account.separate_property_reason) };
  }

  // Legacy acquired_before_marriage flag
  if (account.acquired_before_marriage) {
    if (!isMine) return { myPct: 0, legalBasis: `Separate — pre-marital (${ownerTag})` };
    return { myPct: 100, legalBasis: 'Separate — pre-marital' };
  }

  // Custom override percentage
  if (account.community_property_override_pct != null) {
    const pct = parseFloat(account.community_property_override_pct);
    if (!isMine) return { myPct: 100 - pct, legalBasis: `Custom split — ${100 - pct}% yours` };
    return { myPct: pct, legalBasis: `Custom split — ${pct}% yours` };
  }

  // Community property state + married
  if (isCP && marriageDate) {
    if (ownerTag === 'household') {
      return { myPct: 50, legalBasis: `Community property — ${stateCode}` };
    }
    // Specifically tagged to the viewer
    if (ownerTag === viewerName) {
      return { myPct: 100, legalBasis: `Community property — ${stateCode} (your account)` };
    }
    // Tagged to someone else — community property still makes it 50/50 if acquired during marriage
    return { myPct: 50, legalBasis: `Community property — ${stateCode}` };
  }

  // Non-community property state or not married
  if (ownerTag === 'household') {
    return { myPct: 100, legalBasis: 'Joint account' };
  }
  if (ownerTag === viewerName) {
    return { myPct: 100, legalBasis: 'Individual account' };
  }
  // Tagged to someone else
  return { myPct: 0, legalBasis: `${ownerTag}'s account` };
}

function separatePropertyLabel(reason, ownerName) {
  const labels = {
    pre_marital: 'Separate — pre-marital',
    gift: 'Separate — gift',
    inheritance: 'Separate — inheritance',
    personal_injury_award: 'Separate — personal injury award',
    other: 'Separate property',
  };
  const base = labels[reason] || 'Separate property';
  return ownerName ? `${base} (${ownerName})` : base;
}

export const SEPARATE_PROPERTY_REASONS = [
  { value: 'pre_marital', label: 'Pre-marital asset' },
  { value: 'gift', label: 'Gift' },
  { value: 'inheritance', label: 'Inheritance' },
  { value: 'personal_injury_award', label: 'Personal injury award' },
  { value: 'other', label: 'Other' },
];

export const US_STATES = [
  { value: 'AL', label: 'Alabama' },
  { value: 'AK', label: 'Alaska' },
  { value: 'AZ', label: 'Arizona' },
  { value: 'AR', label: 'Arkansas' },
  { value: 'CA', label: 'California' },
  { value: 'CO', label: 'Colorado' },
  { value: 'CT', label: 'Connecticut' },
  { value: 'DE', label: 'Delaware' },
  { value: 'FL', label: 'Florida' },
  { value: 'GA', label: 'Georgia' },
  { value: 'HI', label: 'Hawaii' },
  { value: 'ID', label: 'Idaho' },
  { value: 'IL', label: 'Illinois' },
  { value: 'IN', label: 'Indiana' },
  { value: 'IA', label: 'Iowa' },
  { value: 'KS', label: 'Kansas' },
  { value: 'KY', label: 'Kentucky' },
  { value: 'LA', label: 'Louisiana' },
  { value: 'ME', label: 'Maine' },
  { value: 'MD', label: 'Maryland' },
  { value: 'MA', label: 'Massachusetts' },
  { value: 'MI', label: 'Michigan' },
  { value: 'MN', label: 'Minnesota' },
  { value: 'MS', label: 'Mississippi' },
  { value: 'MO', label: 'Missouri' },
  { value: 'MT', label: 'Montana' },
  { value: 'NE', label: 'Nebraska' },
  { value: 'NV', label: 'Nevada' },
  { value: 'NH', label: 'New Hampshire' },
  { value: 'NJ', label: 'New Jersey' },
  { value: 'NM', label: 'New Mexico' },
  { value: 'NY', label: 'New York' },
  { value: 'NC', label: 'North Carolina' },
  { value: 'ND', label: 'North Dakota' },
  { value: 'OH', label: 'Ohio' },
  { value: 'OK', label: 'Oklahoma' },
  { value: 'OR', label: 'Oregon' },
  { value: 'PA', label: 'Pennsylvania' },
  { value: 'RI', label: 'Rhode Island' },
  { value: 'SC', label: 'South Carolina' },
  { value: 'SD', label: 'South Dakota' },
  { value: 'TN', label: 'Tennessee' },
  { value: 'TX', label: 'Texas' },
  { value: 'UT', label: 'Utah' },
  { value: 'VT', label: 'Vermont' },
  { value: 'VA', label: 'Virginia' },
  { value: 'WA', label: 'Washington' },
  { value: 'WV', label: 'West Virginia' },
  { value: 'WI', label: 'Wisconsin' },
  { value: 'WY', label: 'Wyoming' },
  { value: 'DC', label: 'District of Columbia' },
];
