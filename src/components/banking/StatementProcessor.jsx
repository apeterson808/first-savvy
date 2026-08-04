import { format } from 'date-fns';
import Papa from 'papaparse';

const OFX_EXTENSIONS = ['ofx', 'qbo', 'qfx'];

export const parseOfxDate = (ofxDate) => {
  if (!ofxDate) return null;
  const match = ofxDate.trim().match(/^(\d{4})(\d{2})(\d{2})/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
};

const parseOfxAmount = (amountStr) => {
  if (!amountStr) return 0;
  return parseFloat(amountStr.replace(/[^0-9.-]/g, '')) || 0;
};

const extractOfxTag = (block, tag) => {
  const match = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i'));
  return match ? match[1].trim() : null;
};

const INCOME_TRNTYPES = new Set(['CREDIT', 'DEP', 'DIRECTDEP']);
const EXPENSE_TRNTYPES = new Set(['DEBIT', 'PAYMENT', 'POS', 'CHECK', 'CASH', 'DIRECTDEBIT']);
const TRANSFER_TRNTYPES = new Set(['XFER']);

const classifyTrnType = (trntype, amount) => {
  if (INCOME_TRNTYPES.has(trntype)) return 'income';
  if (EXPENSE_TRNTYPES.has(trntype)) return 'expense';
  if (TRANSFER_TRNTYPES.has(trntype)) return 'transfer';
  return amount > 0 ? 'income' : 'expense';
};

const parseOfxTransactions = (text) => {
  const transactions = [];
  let institutionName = null;
  let accountNumber = null;
  let endingBalance = null;
  let ledgerBalance = null;
  let accountType = null;
  let statementStartDate = null;
  let statementEndDate = null;
  let isCreditCardFile = false;

  const orgMatch = text.match(/<ORG>([^<\r\n]*)/i);
  if (orgMatch) institutionName = orgMatch[1].trim();

  const fidMatch = text.match(/<FID>([^<\r\n]*)/i);
  const fid = fidMatch ? fidMatch[1].trim() : null;

  // Detect credit card vs bank statement sections per OFX spec.
  // CREDITCARDMSGSRSV1 > CCSTMTTRNRS > CCSTMTRS > CCACCTFROM
  // BANKMSGSRSV1 > STMTTRNRS > STMTRS > BANKACCTFROM
  isCreditCardFile = /<CREDITCARDMSGSRSV1>/i.test(text);

  const acctidMatch = text.match(/<ACCTID>([^<\r\n]*)/i);
  if (acctidMatch) accountNumber = acctidMatch[1].trim();

  const accttypeMatch = text.match(/<ACCTTYPE>([^<\r\n]*)/i);
  if (accttypeMatch) {
    accountType = accttypeMatch[1].trim().toUpperCase();
  } else if (isCreditCardFile) {
    accountType = 'CREDITCARD';
  }

  const ledgerBalMatch = text.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]*)/i);
  if (ledgerBalMatch) ledgerBalance = parseOfxAmount(ledgerBalMatch[1]);

  // Use LEDGERBAL (actual balance owed) as the primary ending balance.
  // AVAILBAL is available credit remaining — not the statement balance.
  endingBalance = ledgerBalance;

  const dtstartMatch = text.match(/<DTSTART>([^<\r\n]*)/i);
  if (dtstartMatch) statementStartDate = parseOfxDate(dtstartMatch[1]);

  // DTEND is the statement closing date. DTASOF is "as of today" (when the
  // file was downloaded) — not the statement end date. Prefer DTEND, fall back
  // to DTASOF only if DTEND is absent.
  const dtendMatch = text.match(/<DTEND>([^<\r\n]*)/i);
  if (dtendMatch) {
    statementEndDate = parseOfxDate(dtendMatch[1]);
  } else {
    const dtasofMatch = text.match(/<LEDGERBAL>[\s\S]*?<DTASOF>([^<\r\n]*)/i);
    if (dtasofMatch) statementEndDate = parseOfxDate(dtasofMatch[1]);
  }

  const stmttrnRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  let match;
  while ((match = stmttrnRegex.exec(text)) !== null) {
    const block = match[1];

    const date = parseOfxDate(extractOfxTag(block, 'DTPOSTED'));
    const userDate = parseOfxDate(extractOfxTag(block, 'DTUSER'));
    const amount = parseOfxAmount(extractOfxTag(block, 'TRNAMT'));
    const name = extractOfxTag(block, 'NAME') || '';
    const extdName = extractOfxTag(block, 'EXTDNAME') || '';
    const memo = extractOfxTag(block, 'MEMO') || '';
    const trntype = (extractOfxTag(block, 'TRNTYPE') || '').toUpperCase();
    const fitid = extractOfxTag(block, 'FITID');
    const checkNumber = extractOfxTag(block, 'CHECKNUM');
    const refNumber = extractOfxTag(block, 'REFNUM');
    const correctFitid = extractOfxTag(block, 'CORRECTFITID');
    const correctAction = extractOfxTag(block, 'CORRECTACTION');

    // Prefer EXTDNAME (full merchant name) when NAME is truncated
    const primaryName = extdName || name;
    let description = primaryName;
    if (memo && memo !== primaryName) {
      description = description ? `${description} ${memo}` : memo;
    }
    description = description.trim() || 'Unknown Transaction';

    if (!date) continue;

    const type = classifyTrnType(trntype, amount);

    transactions.push({
      date,
      user_date: userDate || null,
      description,
      original_description: description,
      amount: Math.abs(amount),
      type,
      fitid: fitid || null,
      check_number: checkNumber || null,
      reference_number: refNumber || null,
      extended_name: extdName || null,
      corrected_fitid: correctFitid || null,
      correct_action: correctAction || null,
      transaction_subtype: trntype || null
    });
  }

  return {
    transactions,
    institutionName,
    accountNumber,
    endingBalance,
    accountType,
    statementStartDate,
    statementEndDate,
    isCreditCardFile
  };
};

export const processStatementFile = async (file, onProgress) => {
  const fileExt = file.name.split('.').pop().toLowerCase();

  if (OFX_EXTENSIONS.includes(fileExt)) {
    onProgress?.('parsing');
    const text = await file.text();

    const parsed = parseOfxTransactions(text);

    if (parsed.transactions.length === 0) {
      throw new Error('No transactions found in OFX/QBO file');
    }

    return {
      type: 'transactions',
      ...parsed
    };
  }

  if (fileExt === 'csv') {
    onProgress?.('parsing');
    const text = await file.text();

    const parseResult = Papa.parse(text, {
      header: false,
      skipEmptyLines: true,
      trimHeaders: true,
      trim: true
    });

    const data = parseResult.data;

    if (data.length < 2) {
      throw new Error('CSV file is empty or has no data rows');
    }

    const headers = data[0];
    const rows = data.slice(1).map(values => {
      const row = {};
      headers.forEach((header, idx) => {
        row[header] = values[idx] || '';
      });
      return row;
    });

    return { type: 'csv', headers, rows };
  }

  throw new Error(`Unsupported file type: .${fileExt}. Please upload a CSV, OFX, QBO, or QFX file.`);
};

export const parseDate = (dateStr) => {
  if (!dateStr) return null;

  if (typeof dateStr !== 'string') {
    if (dateStr instanceof Date) {
      return format(dateStr, 'yyyy-MM-dd');
    }
    dateStr = String(dateStr);
  }

  let cleanDate = dateStr.trim().split(' ')[0].split('T')[0];
  if (!cleanDate) return null;

  const mdyMatch4 = cleanDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdyMatch4) {
    const [, month, day, year] = mdyMatch4;
    const formatted = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const testDate = new Date(formatted);
    if (!isNaN(testDate.getTime())) {
      return formatted;
    }
  }

  const mdyMatch2 = cleanDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (mdyMatch2) {
    const [, month, day, year] = mdyMatch2;
    const fullYear = parseInt(year) >= 50 ? `19${year}` : `20${year}`;
    const formatted = `${fullYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const testDate = new Date(formatted);
    if (!isNaN(testDate.getTime())) {
      return formatted;
    }
  }

  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(cleanDate)) {
    const parts = cleanDate.split('-');
    const formatted = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    const testDate = new Date(formatted);
    if (!isNaN(testDate.getTime())) {
      return formatted;
    }
  }

  try {
    const parsed = new Date(cleanDate);
    if (!isNaN(parsed.getTime())) {
      return format(parsed, 'yyyy-MM-dd');
    }
  } catch (e) {}

  return null;
};

export const mapCsvToTransactions = (csvData, columnMappings, amountType, debitColumn, creditColumn, accountClass = 'asset') => {
  const checkColumn = columnMappings.check_number;

  const allTransactions = csvData.rows.map(row => {
    let amount = 0;
    let type = 'expense';

    if (amountType === 'separate_columns') {
      const debit = parseFloat(row[debitColumn]?.replace(/[^0-9.-]/g, '') || 0);
      const credit = parseFloat(row[creditColumn]?.replace(/[^0-9.-]/g, '') || 0);

      // For credit cards with separate debit/credit columns:
      // - Debit column = purchases/charges (always positive) → Spent
      // - Credit column = payments and refunds (always negative) → Received
      //   All credit column items are income (will be matched as transfers later)

      if (Math.abs(debit) > 0) {
        // Debit column has a value = this is a purchase (expense)
        amount = Math.abs(debit);
        type = 'expense';
      } else if (Math.abs(credit) > 0) {
        // Credit column has a value = payment or refund (income)
        amount = Math.abs(credit);
        type = 'income';
      }
    } else {
      const rawAmount = parseFloat(row[columnMappings.amount]?.replace(/[^0-9.-]/g, '') || 0);

      if (amountType === 'always_expense') {
        amount = Math.abs(rawAmount);
        type = 'expense';
      } else if (amountType === 'always_income') {
        amount = Math.abs(rawAmount);
        type = 'income';
      } else {
        amount = Math.abs(rawAmount);
        // For liabilities (credit cards): positive = expense (purchase), negative = income (payment)
        // For assets (bank accounts): negative = expense (withdrawal), positive = income (deposit)
        if (accountClass === 'liability') {
          type = rawAmount >= 0 ? 'expense' : 'income';
        } else {
          type = rawAmount < 0 ? 'expense' : 'income';
        }
      }
    }

    const originalDescription = row[columnMappings.description] || 'Unknown';
    const parsedDate = parseDate(row[columnMappings.date]);
    const checkNumber = checkColumn ? (row[checkColumn] || null) : null;

    return {
      date: parsedDate,
      description: originalDescription,
      original_description: originalDescription,
      amount,
      type,
      check_number: checkNumber || null
    };
  });

  const filtered = allTransactions.filter(t => t.amount > 0 && t.date !== null);
  return filtered;
};

export const splitTransactionsByGoLiveDate = (transactions, goLiveDate) => {
  if (!goLiveDate) {
    return { beforeCutoff: [], afterCutoff: transactions };
  }

  const cutoff = new Date(goLiveDate);
  cutoff.setHours(0, 0, 0, 0);

  const beforeCutoff = [];
  const afterCutoff = [];

  for (const txn of transactions) {
    const txnDate = new Date(txn.date);
    txnDate.setHours(0, 0, 0, 0);

    if (txnDate < cutoff) {
      beforeCutoff.push(txn);
    } else {
      afterCutoff.push(txn);
    }
  }

  return { beforeCutoff, afterCutoff };
};

export const calculateOpeningBalanceForDate = (previousBalance, transactions, startDate, isLiability = true) => {
  if (!previousBalance || !transactions || transactions.length === 0 || !startDate) {
    return previousBalance || 0;
  }

  const selectedDate = new Date(startDate);
  let calculatedBalance = previousBalance;

  const transactionsBeforeStartDate = transactions.filter(txn => {
    const txnDate = new Date(txn.date);
    return txnDate < selectedDate;
  });

  transactionsBeforeStartDate.forEach(txn => {
    if (isLiability) {
      if (txn.type === 'expense') {
        calculatedBalance += txn.amount;
      } else if (txn.type === 'income') {
        calculatedBalance -= txn.amount;
      }
    } else {
      if (txn.type === 'expense') {
        calculatedBalance -= txn.amount;
      } else if (txn.type === 'income') {
        calculatedBalance += txn.amount;
      }
    }
  });

  return calculatedBalance;
};

export const calculateBeginningBalanceFromCurrent = (currentBalance, transactions, startDate, isLiability = false) => {
  if (currentBalance === undefined || currentBalance === null || !transactions || transactions.length === 0 || !startDate) {
    return currentBalance || 0;
  }

  const selectedDate = new Date(startDate);
  selectedDate.setHours(0, 0, 0, 0);
  let beginningBalance = currentBalance;

  const transactionsOnOrAfterStartDate = transactions.filter(txn => {
    const txnDate = new Date(txn.date);
    txnDate.setHours(0, 0, 0, 0);
    return txnDate >= selectedDate;
  });

  transactionsOnOrAfterStartDate.forEach(txn => {
    if (isLiability) {
      if (txn.type === 'expense') {
        beginningBalance -= txn.amount;
      } else if (txn.type === 'income') {
        beginningBalance += txn.amount;
      }
    } else {
      if (txn.type === 'expense') {
        beginningBalance += txn.amount;
      } else if (txn.type === 'income') {
        beginningBalance -= txn.amount;
      }
    }
  });

  return Math.round(beginningBalance * 100) / 100;
};

export const matchTransfersInBatch = async (newTransactions) => {
  try {
    const allPendingTransactions = await firstsavvy.entities.Transaction.filter({ status: 'pending' });

    let matchedCount = 0;
    const processedIds = new Set();
    const updates = [];

    for (const txn of newTransactions) {
      if (processedIds.has(txn.id) || txn.transfer_pair_id) continue;

      for (const candidate of allPendingTransactions) {
        if (processedIds.has(candidate.id) || candidate.transfer_pair_id) continue;
        if (candidate.id === txn.id) continue;

        const amountMatch = Math.abs(Math.abs(txn.amount) - Math.abs(candidate.amount)) < 0.01;
        const oppositeSigns = (txn.amount > 0 && candidate.amount < 0) || (txn.amount < 0 && candidate.amount > 0);

        const txnDate = new Date(txn.date);
        const candidateDate = new Date(candidate.date);
        const daysDiff = Math.abs((txnDate - candidateDate) / (1000 * 60 * 60 * 24));
        const dateMatch = daysDiff <= 7;

        if (!amountMatch || !oppositeSigns || !dateMatch) continue;

        const normalizeDesc = (str) => str?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
        const txnDesc = normalizeDesc(txn.description);
        const candidateDesc = normalizeDesc(candidate.description);

        const commonWords = txnDesc.split(' ').filter(word =>
          word.length > 3 && candidateDesc.includes(word)
        ).length;

        let confidence = 50;
        confidence += Math.max(0, 30 - daysDiff * 4);
        confidence += commonWords * 10;

        if (confidence >= 80) {
          const pairId = crypto.randomUUID();

          const txnType = txn.amount > 0 ? 'transfer' : 'transfer';
          const candidateType = candidate.amount > 0 ? 'transfer' : 'transfer';

          updates.push(
            firstsavvy.entities.Transaction.update(txn.id, {
              transfer_pair_id: pairId,
              type: txnType,
              original_type: txn.original_type || txn.type,
              category_account_id: null
            })
          );

          updates.push(
            firstsavvy.entities.Transaction.update(candidate.id, {
              transfer_pair_id: pairId,
              type: candidateType,
              original_type: candidate.original_type || candidate.type,
              category_account_id: null
            })
          );

          processedIds.add(txn.id);
          processedIds.add(candidate.id);
          matchedCount++;
          break;
        }
      }
    }

    if (updates.length > 0) {
      await Promise.all(updates);
    }

    return matchedCount;
  } catch (err) {
    return 0;
  }
};

export const calculateOpeningBalanceFromPreCutoff = (beforeCutoff, endingBalance, accountClass = 'asset') => {
  if (beforeCutoff.length === 0) return null;

  let netChange = 0;
  for (const txn of beforeCutoff) {
    const amount = parseFloat(txn.amount || 0);
    if (accountClass === 'liability') {
      netChange += txn.type === 'expense' ? amount : -amount;
    } else {
      netChange += txn.type === 'income' ? amount : -amount;
    }
  }

  const opening = (parseFloat(endingBalance) || 0) - netChange;
  return opening;
};

export const normalizeOfxBalance = (rawBalance, accountType, isCreditCardFile = false) => {
  if (rawBalance === null || rawBalance === undefined) return null;
  const isLiability = accountType === 'CREDITCARD' || accountType === 'credit_card' || isCreditCardFile;
  if (isLiability && rawBalance > 0) {
    return -Math.abs(rawBalance);
  }
  return rawBalance;
};

export const trimAccountNumberLast4 = (accountNumber) => {
  if (!accountNumber) return null;
  const digits = accountNumber.replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return digits.slice(-4);
};
