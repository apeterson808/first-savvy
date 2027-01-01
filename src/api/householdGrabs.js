import { supabase } from './supabaseClient';

// Up-for-grabs claims. All writes go through SECURITY DEFINER database
// functions (claim_grab_task, approve_grab_claim, reject_grab_claim,
// withdraw_grab_claim) so the database — not the browser — enforces
// first-come claiming, pending-only reviews, and star math.
//
// Rows in household_task_grabs:
//   id, task_id, profile_id, occurrence_date, period_start, child_profile_id,
//   claimed_by_user_id, claimed_by_name, status ('pending'|'approved'|'rejected'),
//   stars_awarded, reviewed_at/by/notes
//
// Claim frequency is enforced on period_start:
//   daily-ish tasks  → once per day   (period_start = the day)
//   weekly tasks     → once per week  (period_start = week start, Monday)
//   one-time tasks   → once ever      (period_start = 1900-01-01 sentinel)

export const householdGrabsAPI = {
  // All grab rows for a profile within an inclusive date range (read-only)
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

  // First-come claim. Returns the new row. Throws { code: 'ALREADY_CLAIMED' }
  // if someone beat you to it for this day/week (or ever, for one-time tasks).
  async claim({ taskId, occurrenceDate, childProfileId = null }) {
    const { data, error } = await supabase.rpc('claim_grab_task', {
      p_task_id: taskId,
      p_occurrence_date: occurrenceDate,
      p_child_profile_id: childProfileId,
    });
    if (error) {
      if (error.code === '23505' || error.code === '23000' || error.code === '23P01') {
        error.code = 'ALREADY_CLAIMED';
      }
      throw error;
    }
    return data;
  },

  // Parent approves a pending claim. Kids get the (possibly edited) stars;
  // the database guarantees stars are added exactly once.
  async approve(claimId, { stars = null, reviewNotes = null } = {}) {
    const { data, error } = await supabase.rpc('approve_grab_claim', {
      p_claim_id: claimId,
      p_stars: stars,
      p_review_notes: reviewNotes,
    });
    if (error) throw error;
    return data;
  },

  // Parent rejects: the task opens again for everyone.
  async reject(claimId, { reviewNotes = null } = {}) {
    const { data, error } = await supabase.rpc('reject_grab_claim', {
      p_claim_id: claimId,
      p_review_notes: reviewNotes,
    });
    if (error) throw error;
    return data;
  },

  // Claimer takes back a pending claim, or a parent reopens their own
  // completed claim. The database decides who is allowed.
  async withdraw(claimId) {
    const { data, error } = await supabase.rpc('withdraw_grab_claim', {
      p_claim_id: claimId,
    });
    if (error) throw error;
    return data;
  },
};
