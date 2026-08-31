import { supabase } from './supabaseClient';

export async function createJournalEntry({
  profileId,
  userId,
  entryDate,
  description,
  entryType = 'adjustment',
  source = 'manual',
  lines
}) {
  const { data, error } = await supabase.rpc('create_journal_entry', {
    p_profile_id: profileId,
    p_user_id: userId,
    p_entry_date: entryDate,
    p_description: description,
    p_entry_type: entryType,
    p_source: source,
    p_lines: lines
  });

  if (error) throw error;
  return data;
}

export async function createOpeningBalanceJournalEntry({
  profileId,
  userId,
  accountId,
  openingBalance,
  openingDate,
  accountName,
  accountClass
}) {
  const { data, error } = await supabase.rpc('create_opening_balance_journal_entry', {
    p_profile_id: profileId,
    p_user_id: userId,
    p_account_id: accountId,
    p_opening_balance: openingBalance,
    p_opening_date: openingDate,
    p_account_name: accountName,
    p_account_class: accountClass
  });

  if (error) throw error;
  return data;
}

export async function getJournalEntryWithLines(entryId) {
  const { data, error } = await supabase.rpc('get_journal_entry_with_lines', {
    p_entry_id: entryId
  });

  if (error) throw error;
  return data;
}

export async function getAccountJournalLines(profileId, accountId, startDate = null, endDate = null) {
  const { data, error } = await supabase.rpc('get_account_journal_lines', {
    p_profile_id: profileId,
    p_account_id: accountId,
    p_start_date: startDate,
    p_end_date: endDate
  });

  if (error) throw error;
  return data || [];
}

export async function getAccountJournalLinesPaginated({
  profileId,
  accountId,
  startDate = null,
  endDate = null,
  limit = 100,
  offset = 0
}) {
  const { data, error } = await supabase.rpc('get_account_journal_lines_paginated', {
    p_profile_id: profileId,
    p_account_id: accountId,
    p_start_date: startDate,
    p_end_date: endDate,
    p_limit: limit,
    p_offset: offset
  });

  if (error) throw error;

  if (!data || data.length === 0) {
    return {
      lines: [],
      totalCount: 0,
      hasMore: false
    };
  }

  return {
    lines: data,
    totalCount: data[0]?.total_count || 0,
    hasMore: offset + data.length < (data[0]?.total_count || 0)
  };
}

export async function getMultiAccountJournalLinesPaginated({
  profileId,
  accountIds,
  startDate = null,
  endDate = null,
  limit = 100,
  offset = 0
}) {
  const { data, error } = await supabase.rpc('get_multi_account_journal_lines_paginated', {
    p_profile_id: profileId,
    p_account_ids: accountIds,
    p_start_date: startDate,
    p_end_date: endDate,
    p_limit: limit,
    p_offset: offset
  });

  if (error) throw error;

  if (!data || data.length === 0) {
    return {
      lines: [],
      totalCount: 0,
      hasMore: false
    };
  }

  return {
    lines: data,
    totalCount: data[0]?.total_count || 0,
    hasMore: offset + data.length < (data[0]?.total_count || 0)
  };
}

export async function getJournalEntries(profileId, filters = {}) {
  let query = supabase
    .from('journal_entries')
    .select('*')
    .eq('profile_id', profileId)
    .order('entry_date', { ascending: false })
    .order('entry_number', { ascending: false });

  if (filters.startDate) {
    query = query.gte('entry_date', filters.startDate);
  }

  if (filters.endDate) {
    query = query.lte('entry_date', filters.endDate);
  }

  if (filters.entryType) {
    query = query.eq('entry_type', filters.entryType);
  }

  if (filters.search) {
    query = query.or(`description.ilike.%${filters.search}%,entry_number.ilike.%${filters.search}%`);
  }

  const { data, error } = await query;

  if (error) throw error;
  return data || [];
}

export async function getJournalEntryLines(journalEntryId) {
  const { data, error } = await supabase
    .from('journal_entry_lines')
    .select(`
      *,
      account:user_chart_of_accounts(
        id,
        account_number,
        account_name,
        account_class,
        icon,
        color
      )
    `)
    .eq('journal_entry_id', journalEntryId)
    .order('line_number');

  if (error) throw error;
  return data || [];
}

export async function updateJournalEntry(entryId, updates) {
  const { data, error } = await supabase
    .from('journal_entries')
    .update(updates)
    .eq('id', entryId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteJournalEntry(entryId) {
  const { error } = await supabase
    .from('journal_entries')
    .delete()
    .eq('id', entryId);

  if (error) throw error;
}

export async function deleteJournalEntryIfUnused(entryId) {
  return deleteJournalEntry(entryId);
}

export async function getNextJournalEntryNumber(profileId) {
  const { data, error } = await supabase.rpc('get_next_journal_entry_number', {
    p_profile_id: profileId
  });

  if (error) throw error;
  return data;
}

export async function updateJournalEntryWithLines({
  entryId,
  profileId,
  description,
  memo,
  lines
}) {
  const { data, error } = await supabase.rpc('update_journal_entry_with_lines', {
    p_entry_id: entryId,
    p_profile_id: profileId,
    p_description: description,
    p_memo: memo,
    p_lines: lines
  });

  if (error) throw error;
  return data;
}

export async function getJournalEntryAttachments(journalEntryId) {
  const { data, error } = await supabase
    .from('journal_entry_attachments')
    .select('*')
    .eq('journal_entry_id', journalEntryId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function uploadJournalEntryAttachment({
  journalEntryId,
  profileId,
  file
}) {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
  const filePath = `journal-attachments/${profileId}/${journalEntryId}/${fileName}`;

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from('documents')
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('journal_entry_attachments')
    .insert({
      journal_entry_id: journalEntryId,
      profile_id: profileId,
      file_name: file.name,
      file_size: file.size,
      file_type: file.type,
      storage_path: filePath,
      uploaded_by: (await supabase.auth.getUser()).data.user.id
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteJournalEntryAttachment(attachmentId, storagePath) {
  const { error: storageError } = await supabase.storage
    .from('documents')
    .remove([storagePath]);

  if (storageError) throw storageError;

  const { error } = await supabase
    .from('journal_entry_attachments')
    .delete()
    .eq('id', attachmentId);

  if (error) throw error;
}

export async function getAttachmentUrl(storagePath) {
  const { data } = await supabase.storage
    .from('documents')
    .createSignedUrl(storagePath, 3600);

  return data?.signedUrl;
}

export async function diagnoseAccountJournalLines(accountId) {
  const { data, error } = await supabase.rpc('diagnose_account_journal_lines', {
    p_account_id: accountId
  });

  if (error) throw error;
  return data || [];
}

export async function getJournalEntryEditHistory(journalEntryId) {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('entity_type', 'journal_entry')
    .eq('entity_id', journalEntryId)
    .eq('action', 'edit_journal_entry')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getTransactionAuditLog(transactionId) {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('id, action, description, actor_display_name, created_at, metadata')
    .eq('entity_type', 'transaction')
    .eq('entity_id', transactionId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getAccountAuditHistoryPaginated({
  profileId,
  accountId,
  startDate = null,
  endDate = null,
  limit = 100,
  offset = 0
}) {
  const { data, error } = await supabase.rpc('get_account_audit_history_paginated', {
    p_profile_id: profileId,
    p_account_id: accountId,
    p_start_date: startDate,
    p_end_date: endDate,
    p_limit: limit,
    p_offset: offset
  });

  if (error) throw error;

  if (!data || data.length === 0) {
    return {
      lines: [],
      totalCount: 0,
      hasMore: false
    };
  }

  return {
    lines: data,
    totalCount: data[0]?.total_count || 0,
    hasMore: offset + data.length < (data[0]?.total_count || 0)
  };
}

export async function getMultiAccountAuditHistoryPaginated({
  profileId,
  accountIds,
  startDate = null,
  endDate = null,
  limit = 100,
  offset = 0
}) {
  const { data, error } = await supabase.rpc('get_multi_account_audit_history_paginated', {
    p_profile_id: profileId,
    p_account_ids: accountIds,
    p_start_date: startDate,
    p_end_date: endDate,
    p_limit: limit,
    p_offset: offset
  });

  if (error) throw error;

  if (!data || data.length === 0) {
    return {
      lines: [],
      totalCount: 0,
      hasMore: false
    };
  }

  return {
    lines: data,
    totalCount: data[0]?.total_count || 0,
    hasMore: offset + data.length < (data[0]?.total_count || 0)
  };
}

export async function getJournalLinesByContact(profileId, contactId) {
  const { data, error } = await supabase
    .from('transactions')
    .select(`
      id,
      contact_id,
      date,
      current_journal_entry_id,
      journal_entries:current_journal_entry_id(
        id,
        entry_date,
        entry_number,
        description,
        status,
        profile_id,
        journal_entry_lines(
          id,
          account_id,
          debit_amount,
          credit_amount,
          description,
          contact_id,
          user_chart_of_accounts(
            id,
            account_number,
            display_name,
            class,
            account_type,
            icon,
            color
          )
        )
      )
    `)
    .eq('contact_id', contactId)
    .eq('profile_id', profileId)
    .eq('status', 'posted')
    .not('current_journal_entry_id', 'is', null)
    .order('date', { ascending: false });

  if (error) throw error;

  const lines = [];

  (data || []).forEach(transaction => {
    if (transaction.journal_entries?.journal_entry_lines) {
      transaction.journal_entries.journal_entry_lines.forEach(line => {
        const accountClass = line.user_chart_of_accounts.class;
        const isExpenseOrIncome = accountClass === 'Expense' || accountClass === 'Revenue';
        const lineMatchesContact = line.contact_id === contactId;

        if (isExpenseOrIncome && lineMatchesContact) {
          lines.push({
            id: line.id,
            journal_entry_id: transaction.journal_entries.id,
            account_id: line.account_id,
            debit_amount: line.debit_amount,
            credit_amount: line.credit_amount,
            description: line.description,
            journal_entry: {
              id: transaction.journal_entries.id,
              entry_date: transaction.journal_entries.entry_date,
              entry_number: transaction.journal_entries.entry_number,
              description: transaction.journal_entries.description,
              status: transaction.journal_entries.status,
              profile_id: transaction.journal_entries.profile_id
            },
            account: {
              id: line.user_chart_of_accounts.id,
              account_number: line.user_chart_of_accounts.account_number,
              account_name: line.user_chart_of_accounts.display_name,
              account_class: line.user_chart_of_accounts.class,
              account_type: line.user_chart_of_accounts.account_type,
              icon: line.user_chart_of_accounts.icon,
              color: line.user_chart_of_accounts.color
            },
            contact_id: line.contact_id
          });
        }
      });
    }
  });

  lines.sort((a, b) => new Date(b.journal_entry.entry_date) - new Date(a.journal_entry.entry_date));

  return lines;
}

export async function updateJournalEntryLine({
  lineId,
  description,
  contactId,
  accountId
}) {
  const lineUpdates = {};
  if (description !== undefined) lineUpdates.description = description;
  if (accountId !== undefined) lineUpdates.account_id = accountId;

  if (Object.keys(lineUpdates).length > 0) {
    const { error: lineError } = await supabase
      .from('journal_entry_lines')
      .update(lineUpdates)
      .eq('id', lineId);

    if (lineError) throw lineError;
  }

  if (contactId !== undefined) {
    const { data: lineData } = await supabase
      .from('journal_entry_lines')
      .select('journal_entry_id')
      .eq('id', lineId)
      .single();

    if (lineData) {
      const { error: txError } = await supabase
        .from('transactions')
        .update({ contact_id: contactId })
        .eq('current_journal_entry_id', lineData.journal_entry_id);

      if (txError) throw txError;
    }
  }

  const { data, error } = await supabase
    .from('journal_entry_lines')
    .select()
    .eq('id', lineId)
    .single();

  if (error) throw error;
  return data;
}

export async function updateJournalEntryMetadata({ entryId, description, memo }) {
  const { data, error } = await supabase.rpc('update_journal_entry_metadata', {
    p_entry_id: entryId,
    p_description: description,
    p_memo: memo
  });
  if (error) throw error;
  return data;
}

export async function updateJournalEntryLineCategory({ lineId, accountId }) {
  const { data, error } = await supabase.rpc('update_journal_entry_line_category', {
    p_line_id: lineId,
    p_account_id: accountId
  });
  if (error) throw error;
  return data;
}
