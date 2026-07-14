import React, { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile } from '@/contexts/ProfileContext';
import { tripsAPI } from '@/api/trips';
import { TripStarsCelebration } from '@/components/children/TripStarsCelebration';
import { BeginnerProfileView } from '@/components/children/BeginnerProfileView';

export default function ChildDashboard() {
  const { activeProfile, viewingChildProfile } = useProfile();
  const queryClient = useQueryClient();
  const [unclaimedTripStars, setUnclaimedTripStars] = useState([]);
  const claimedTripIds = useRef(new Set());

  const childProfileId = viewingChildProfile?.childProfileId || activeProfile?.child_profile_id;

  const { data: childProfile } = useQuery({
    queryKey: ['child-profile', childProfileId],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('child_profiles')
        .select('*')
        .eq('id', childProfileId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!childProfileId
  });

  useQuery({
    queryKey: ['unclaimed-trip-stars', childProfileId],
    queryFn: async () => {
      const data = await tripsAPI.getUnclaimedTripStarsForChild(childProfileId);
      setUnclaimedTripStars((data || []).filter(t => !claimedTripIds.current.has(t.trip?.id)));
      return data;
    },
    enabled: !!childProfileId,
  });

  if (!childProfile) return null;

  return (
    <div className="relative min-h-screen">
      {unclaimedTripStars.length > 0 && (
        <TripStarsCelebration
          unclaimedTrips={unclaimedTripStars}
          childProfileId={childProfileId}
          onClaimed={() => {
            unclaimedTripStars.forEach(t => { if (t.trip?.id) claimedTripIds.current.add(t.trip.id); });
            setUnclaimedTripStars([]);
            queryClient.invalidateQueries(['child-profile', childProfileId]);
          }}
        />
      )}
      <BeginnerProfileView childProfile={childProfile} />
    </div>
  );
}
