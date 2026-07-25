import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile } from '@/contexts/ProfileContext';
import { BeginnerProfileView } from '@/components/children/BeginnerProfileView';

export default function ChildDashboard() {
  const { activeProfile, viewingChildProfile } = useProfile();
  const navigate = useNavigate();

  const isParentViewing = viewingChildProfile?.loginType === 'parent-selected';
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
    enabled: !!childProfileId,
  });

  // When a parent selects a child's profile tab, send them straight to the
  // parent management page (ConnectionDetail), which has all the tabs, the
  // "View as Child" toggle, and the full management experience.
  React.useEffect(() => {
    if (isParentViewing && childProfileId) {
      navigate(`/Contacts/family/${childProfileId}`, { replace: true });
    }
  }, [isParentViewing, childProfileId]);

  if (isParentViewing) return null;

  // Child is logged in as themselves — show their own view
  if (!childProfile) return null;

  return <BeginnerProfileView childProfile={childProfile} />;
}
