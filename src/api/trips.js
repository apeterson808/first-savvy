import { supabase } from './supabaseClient';
import { calendarEventsAPI } from './calendarEvents';
import { eachDayOfInterval, parseISO, format } from 'date-fns';

export const tripsAPI = {
  async getTrips(profileId) {
    const { data, error } = await supabase
      .from('trips')
      .select(`
        *,
        trip_participants (
          id,
          child_profile_id,
          stars_banked,
          child_profiles (
            id,
            child_name,
            display_name,
            avatar_url
          )
        )
      `)
      .eq('profile_id', profileId)
      .order('start_date', { ascending: false });

    if (error) throw error;
    return data;
  },

  async getActiveTrips(profileId) {
    const { data, error } = await supabase
      .from('trips')
      .select(`
        *,
        trip_participants (
          id,
          child_profile_id,
          stars_banked,
          child_profiles (
            id,
            child_name,
            display_name,
            avatar_url
          )
        )
      `)
      .eq('profile_id', profileId)
      .eq('status', 'active')
      .order('start_date', { ascending: true });

    if (error) throw error;
    return data;
  },

  async getActiveTripsForChild(childProfileId) {
    const { data, error } = await supabase
      .from('trips')
      .select(`
        *,
        trip_participants (
          id,
          child_profile_id,
          stars_banked,
          child_profiles (
            id,
            child_name,
            display_name,
            avatar_url
          )
        )
      `)
      .eq('status', 'active')
      .eq('trip_participants.child_profile_id', childProfileId)
      .order('start_date', { ascending: true });

    if (error) throw error;
    return (data || []).filter(t =>
      (t.trip_participants || []).some(p => p.child_profile_id === childProfileId)
    );
  },

  async getTripById(tripId) {
    const { data, error } = await supabase
      .from('trips')
      .select(`
        *,
        trip_participants (
          id,
          child_profile_id,
          stars_banked,
          child_profiles (
            id,
            child_name,
            display_name,
            avatar_url
          )
        ),
        trip_star_awards (
          id,
          child_profile_id,
          stars,
          reason,
          awarded_at
        )
      `)
      .eq('id', tripId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async createTrip(profileId, tripData) {
    // Insert the trip record
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .insert({
        profile_id: profileId,
        name: tripData.name,
        destination: tripData.destination || null,
        start_date: tripData.start_date,
        end_date: tripData.end_date,
        status: 'active',
        stars_enabled: tripData.stars_enabled !== false,
        color: tripData.color || '#f59e0b',
        notes: tripData.notes || null,
      })
      .select()
      .single();

    if (tripError) throw tripError;

    // Insert participants
    if (tripData.participant_child_ids?.length > 0) {
      const { error: partError } = await supabase
        .from('trip_participants')
        .insert(
          tripData.participant_child_ids.map(childId => ({
            trip_id: trip.id,
            child_profile_id: childId,
          }))
        );
      if (partError) throw partError;
    }

    // Generate one calendar_event per day of the trip
    await this._generateTripCalendarEvents(profileId, trip, tripData.participant_child_ids || []);

    return trip;
  },

  async updateTrip(tripId, profileId, tripData) {
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .update({
        name: tripData.name,
        destination: tripData.destination || null,
        start_date: tripData.start_date,
        end_date: tripData.end_date,
        stars_enabled: tripData.stars_enabled !== false,
        color: tripData.color || '#f59e0b',
        notes: tripData.notes || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', tripId)
      .select()
      .single();

    if (tripError) throw tripError;

    // Update participants: delete all and re-insert
    await supabase.from('trip_participants').delete().eq('trip_id', tripId);
    if (tripData.participant_child_ids?.length > 0) {
      const { error: partError } = await supabase
        .from('trip_participants')
        .insert(
          tripData.participant_child_ids.map(childId => ({
            trip_id: tripId,
            child_profile_id: childId,
          }))
        );
      if (partError) throw partError;
    }

    // Regenerate calendar events (delete old ones for this trip, create new ones)
    await supabase.from('calendar_events').delete().eq('trip_id', tripId);
    await this._generateTripCalendarEvents(profileId, trip, tripData.participant_child_ids || []);

    return trip;
  },

  async completeTrip(tripId) {
    const { data, error } = await supabase
      .from('trips')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', tripId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteTrip(tripId) {
    // calendar_events with trip_id will cascade delete
    const { error } = await supabase.from('trips').delete().eq('id', tripId);
    if (error) throw error;
  },

  async awardStars(tripId, childProfileId, stars, reason, awardedBy) {
    const { data, error } = await supabase
      .from('trip_star_awards')
      .insert({
        trip_id: tripId,
        child_profile_id: childProfileId,
        stars,
        reason: reason || null,
        awarded_by: awardedBy,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getAwardsForTrip(tripId) {
    const { data, error } = await supabase
      .from('trip_star_awards')
      .select(`
        *,
        child_profiles (
          id,
          child_name,
          display_name,
          avatar_url
        )
      `)
      .eq('trip_id', tripId)
      .order('awarded_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async getTripStarTotals(tripId) {
    const { data, error } = await supabase
      .from('trip_star_awards')
      .select('child_profile_id, stars')
      .eq('trip_id', tripId);

    if (error) throw error;

    const totals = {};
    for (const award of data || []) {
      totals[award.child_profile_id] = (totals[award.child_profile_id] || 0) + award.stars;
    }
    return totals;
  },

  async bankStarsForChild(tripId, childProfileId) {
    // Get total unbaned stars for this child on this trip
    const { data: awards, error: awardsError } = await supabase
      .from('trip_star_awards')
      .select('stars')
      .eq('trip_id', tripId)
      .eq('child_profile_id', childProfileId);

    if (awardsError) throw awardsError;

    const totalStars = awards.reduce((sum, a) => sum + a.stars, 0);
    if (totalStars <= 0) return { banked: 0 };

    // Add to child's stars_balance
    const { data: child, error: childError } = await supabase
      .from('child_profiles')
      .select('stars_balance')
      .eq('id', childProfileId)
      .maybeSingle();

    if (childError) throw childError;

    const newBalance = (child?.stars_balance || 0) + totalStars;
    const { error: updateError } = await supabase
      .from('child_profiles')
      .update({ stars_balance: newBalance })
      .eq('id', childProfileId);

    if (updateError) throw updateError;

    // Mark participant as banked
    const { error: bankError } = await supabase
      .from('trip_participants')
      .update({ stars_banked: true })
      .eq('trip_id', tripId)
      .eq('child_profile_id', childProfileId);

    if (bankError) throw bankError;

    return { banked: totalStars, newBalance };
  },

  async _generateTripCalendarEvents(profileId, trip, participantChildIds) {
    const days = eachDayOfInterval({
      start: parseISO(trip.start_date),
      end: parseISO(trip.end_date),
    });

    const events = days.map(day => ({
      profile_id: profileId,
      title: trip.name,
      description: trip.destination ? `Trip to ${trip.destination}` : '',
      event_date: format(day, 'yyyy-MM-dd'),
      all_day: true,
      start_time: null,
      end_time: null,
      assigned_to_child_id: null,
      color: trip.color,
      icon: 'Plane',
      trip_id: trip.id,
    }));

    if (events.length > 0) {
      const { error } = await supabase.from('calendar_events').insert(events);
      if (error) throw error;
    }
  },
};
