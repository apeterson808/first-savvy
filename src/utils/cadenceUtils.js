const DAYS_PER_YEAR = 365;
const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;
const BIWEEKS_PER_YEAR = 26;
const QUARTERS_PER_YEAR = 4;

export function convertToDaily(amount, fromCadence) {
  switch (fromCadence) {
    case 'daily':
      return amount;
    case 'weekly':
      return (amount * WEEKS_PER_YEAR) / DAYS_PER_YEAR;
    case 'bi-weekly':
      return (amount * BIWEEKS_PER_YEAR) / DAYS_PER_YEAR;
    case 'monthly':
      return (amount * MONTHS_PER_YEAR) / DAYS_PER_YEAR;
    case 'quarterly':
      return (amount * QUARTERS_PER_YEAR) / DAYS_PER_YEAR;
    case 'yearly':
      return amount / DAYS_PER_YEAR;
    default:
      return amount;
  }
}

export function convertToWeekly(amount, fromCadence) {
  switch (fromCadence) {
    case 'daily':
      return (amount * DAYS_PER_YEAR) / WEEKS_PER_YEAR;
    case 'weekly':
      return amount;
    case 'bi-weekly':
      return (amount * BIWEEKS_PER_YEAR) / WEEKS_PER_YEAR;
    case 'monthly':
      return (amount * MONTHS_PER_YEAR) / WEEKS_PER_YEAR;
    case 'quarterly':
      return (amount * QUARTERS_PER_YEAR) / WEEKS_PER_YEAR;
    case 'yearly':
      return amount / WEEKS_PER_YEAR;
    default:
      return amount;
  }
}

export function convertToBiWeekly(amount, fromCadence) {
  switch (fromCadence) {
    case 'daily':
      return (amount * DAYS_PER_YEAR) / BIWEEKS_PER_YEAR;
    case 'weekly':
      return (amount * WEEKS_PER_YEAR) / BIWEEKS_PER_YEAR;
    case 'bi-weekly':
      return amount;
    case 'monthly':
      return (amount * MONTHS_PER_YEAR) / BIWEEKS_PER_YEAR;
    case 'quarterly':
      return (amount * QUARTERS_PER_YEAR) / BIWEEKS_PER_YEAR;
    case 'yearly':
      return amount / BIWEEKS_PER_YEAR;
    default:
      return amount;
  }
}

export function convertToMonthly(amount, fromCadence) {
  switch (fromCadence) {
    case 'daily':
      return (amount * DAYS_PER_YEAR) / MONTHS_PER_YEAR;
    case 'weekly':
      return (amount * WEEKS_PER_YEAR) / MONTHS_PER_YEAR;
    case 'bi-weekly':
      return (amount * BIWEEKS_PER_YEAR) / MONTHS_PER_YEAR;
    case 'monthly':
      return amount;
    case 'quarterly':
      return (amount * QUARTERS_PER_YEAR) / MONTHS_PER_YEAR;
    case 'yearly':
      return amount / MONTHS_PER_YEAR;
    default:
      return amount;
  }
}

export function convertToQuarterly(amount, fromCadence) {
  switch (fromCadence) {
    case 'daily':
      return (amount * DAYS_PER_YEAR) / QUARTERS_PER_YEAR;
    case 'weekly':
      return (amount * WEEKS_PER_YEAR) / QUARTERS_PER_YEAR;
    case 'bi-weekly':
      return (amount * BIWEEKS_PER_YEAR) / QUARTERS_PER_YEAR;
    case 'monthly':
      return (amount * MONTHS_PER_YEAR) / QUARTERS_PER_YEAR;
    case 'quarterly':
      return amount;
    case 'yearly':
      return amount / QUARTERS_PER_YEAR;
    default:
      return amount;
  }
}

export function convertToYearly(amount, fromCadence) {
  switch (fromCadence) {
    case 'daily':
      return amount * DAYS_PER_YEAR;
    case 'weekly':
      return amount * WEEKS_PER_YEAR;
    case 'bi-weekly':
      return amount * BIWEEKS_PER_YEAR;
    case 'monthly':
      return amount * MONTHS_PER_YEAR;
    case 'quarterly':
      return amount * QUARTERS_PER_YEAR;
    case 'yearly':
      return amount;
    default:
      return amount;
  }
}

export function convertCadence(amount, fromCadence, toCadence) {
  if (fromCadence === toCadence) return amount;

  switch (toCadence) {
    case 'daily':
      return convertToDaily(amount, fromCadence);
    case 'weekly':
      return convertToWeekly(amount, fromCadence);
    case 'bi-weekly':
      return convertToBiWeekly(amount, fromCadence);
    case 'monthly':
      return convertToMonthly(amount, fromCadence);
    case 'quarterly':
      return convertToQuarterly(amount, fromCadence);
    case 'yearly':
      return convertToYearly(amount, fromCadence);
    default:
      return amount;
  }
}

export function formatCadenceAmount(amount, cadence = 'monthly') {
  if (typeof amount !== 'number' || isNaN(amount)) return '$0';

  const decimals = cadence === 'daily' ? 2 : 0;

  return amount.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

export function getAllCadenceValues(amount, sourceCadence) {
  const daily = convertCadence(amount, sourceCadence, 'daily');
  const weekly = convertCadence(amount, sourceCadence, 'weekly');
  const biWeekly = convertCadence(amount, sourceCadence, 'bi-weekly');
  const monthly = convertCadence(amount, sourceCadence, 'monthly');
  const quarterly = convertCadence(amount, sourceCadence, 'quarterly');
  const yearly = convertCadence(amount, sourceCadence, 'yearly');

  return {
    daily,
    weekly,
    'bi-weekly': biWeekly,
    monthly,
    quarterly,
    yearly,
    source: sourceCadence
  };
}

export function formatAccountingAmount(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { sign: '$', amount: '0.00' };
  }

  if (amount === 0) {
    return { sign: '$', amount: '0.00' };
  }

  const formattedNumber = amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  return {
    sign: '$',
    amount: formattedNumber
  };
}

export function formatAccountingAmountNoCents(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { sign: '$', amount: '0' };
  }
  if (amount === 0) {
    return { sign: '$', amount: '0' };
  }
  const formattedNumber = Math.round(amount).toLocaleString('en-US');
  return {
    sign: '$',
    amount: formattedNumber
  };
}
