import { supabase } from './supabaseClient';

// Up-for-grabs claims are stored per occurrence (task + date/period), never on the
// task itself, so repeating tasks reopen and claim history is preserved.
//
// Rows in household_task_grabs:
//   id, task_id, profile_id, occurrence_date (date), child_profile_id (nullable),
//   claimed_by_user_id (nullable), claimed_by_name, status
//     'pending'  — child claimed, waiting for parent OK
//     'approved' — approved (kids get stars, parents are just done)
//     'rejected' — parent said no; open again for everyone
//   created_at, updated_at, reviewed_at, reviewed_by, review_notes, stars_awarded

export const householdGrabsAPI = {
  // All grab rows for a profile within an inclusive date range
  async getGrabs(profileId, startDate, endDate) {
    const { data, error } = await supabase
      .from('household_task_grabs')
      .select('*')
      .eq('profile_id', profileId)
      .gte('occurrence_date', startDate)
      .lte('occurrence_date', endDate)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  // First-come claim. Returns the row on success.
  // Throws { code: 'ALREADY_CLAIMED' } if someone beat you to it (DB enforces one
  // open-or-approved claim per task+date via a partial unique index).
  async claim({ taskId, profileId, occurrenceDate, childProfileId = null, claimedByUserId, claimedByName }) {
    const { data, error } = await supabase
      .from('household_task_grabs')
      .insert({
        task_id: taskId,
        profile_id: profileId,
        occurrence_date: occurrenceDate,
        child_profile_id: childProfileId,
        claimed_by_user_id: claimedByUserId,
        claimed_by_name: claimedByName,
        status: 'pending',
      })
      .select()
      .single();
    if (error) {
      if (error.code === '23505' || error.code === '23000' || error.code === '23P01') {
        error.code = 'ALREADY_CLAIMED';
      }
      throw error;
    }
    return data;
  },

  // Child takes a pending claim back before a parent acts.
  async withdraw(claimId) {
    const { error } = await supabase
      .from('household_task_grabs')
      .delete()
      .eq('id', claimId)
      .eq('status', 'pending');
    if (error) throw error;
  },

  // Parent approves. Kid claims pay stars to the child; parent claims are
  // completed instantly at claim time and never reach this call.
  async approve(claimId, { stars = null, reviewedBy = null, reviewNotes = null } = {}) {
    const { data: row, error: fetchError } = await supabase
      .from('household_task_grabs')
      .select('*')
      .eq('id', claimId)
      .single();
    if (fetchError) throw fetchError;
    if (!row || row.status !== 'pending') throw new Error('Claim already handled');

    const starsToAward = stars != null ? stars : row.stars_awarded || 0;

    const { error } = await supabase
      .from('household_task_grabs')
      .update({
        status: 'approved',
        stars_awarded: starsToAward,
        reviewed_at: new Date().toISOString(),
        reviewed_by: reviewedBy,
        review_notes: reviewNotes,
      })
      .eq('id', claimId)
      .eq('status', 'pending');
    if (error) throw error;

    if (row.child_profile_id && starsToAward > 0) {
      const { data: child } = await supabase
        .from('child_profiles')
        .select('stars_balance, stars_pending')
        .eq('id', row.child_profile_id)
        .single();
      if (child) {
        await supabase
          .from('child_profiles')
          .update({
            stars_balance: (child.stars_balance || 0) + starsToAward,
            stars_pending: Math.max(0, (child.stars_pending || 0) - starsToAward),
          })
          .eq('id', row.child_profile_id);
      }
    }
    return { ...row, status: 'approved', stars_awarded: starsToAward };
  },

  // Parent rejects: the grab opens again for everyone.
  async reject(claimId, { reviewedBy = null, reviewNotes = null } = {}) {
    const { error } = await supabase
      .from('household_task_grabs')
      .update({
        status: 'rejected',
        reviewed_at: new Date().toISOString(),
        reviewed_by: reviewedBy,
        review_notes: reviewNotes,
      })
      .eq('id', claimId)
      .eq('status', 'pending');
    if (error) throw error;
  },

  // Parent un-checks their own completed grab so it reopens.
  async reopen(claimId) {
    const { error } = await supabase
      .from('household_task_grabs')
      .delete()
      .eq('id', claimId);
    if (error) throw error;
  },
};
