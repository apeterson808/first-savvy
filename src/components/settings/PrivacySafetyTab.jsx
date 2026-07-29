import { useState, useEffect } from 'react';
import { Shield, FileText, Baby, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { childProfilesAPI } from '@/api/childProfiles';
import { supabase } from '@/api/supabaseClient';
import { useProfile } from '@/contexts/ProfileContext';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

export default function PrivacySafetyTab() {
  const { currentProfile } = useProfile();
  const [children, setChildren] = useState([]);
  const [consentRecords, setConsentRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentProfile?.id) return;
    loadData();
  }, [currentProfile?.id]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [childrenData, consentData] = await Promise.allSettled([
        supabase
          .from('child_profiles')
          .select('id, first_name, last_name, display_name, date_of_birth, family_role, created_at')
          .eq('parent_profile_id', currentProfile.id)
          .order('created_at', { ascending: false }),
        childProfilesAPI.getConsentRecords(),
      ]);

      if (childrenData.status === 'fulfilled' && childrenData.value.data) {
        setChildren(childrenData.value.data);
      }
      if (consentData.status === 'fulfilled' && consentData.value) {
        setConsentRecords(consentData.value);
      }
    } catch (error) {
      console.error('Error loading privacy data:', error);
    } finally {
      setLoading(false);
    }
  };

  const consentByChild = consentRecords.reduce((acc, record) => {
    acc[record.child_profile_id] = record;
    return acc;
  }, {});

  return (
    <div className="max-w-3xl space-y-6">
      {/* Privacy Policy link card */}
      <Card className="border-teal-100 bg-teal-50/40">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-slate-800">
            <Shield className="w-4 h-4 text-teal-600" />
            Privacy Policy
          </CardTitle>
          <CardDescription>
            Our full privacy policy describes what data we collect, how we use it, and your rights.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link to="/privacy" target="_blank">
            <Button variant="outline" size="sm" className="gap-2">
              <FileText className="w-3.5 h-3.5" />
              Read Full Privacy Policy
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Child data summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-slate-800">
            <Baby className="w-4 h-4 text-slate-500" />
            Child Data Summary
          </CardTitle>
          <CardDescription>
            A plain-language summary of what data is stored for each child in your household.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : children.length === 0 ? (
            <p className="text-sm text-slate-500">No child profiles in this household.</p>
          ) : (
            children.map((child) => {
              const consent = consentByChild[child.id];
              const childName = child.display_name || `${child.first_name || ''} ${child.last_name || ''}`.trim() || 'Child';
              return (
                <div key={child.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-800">{childName}</p>
                    <span className="text-xs text-slate-400 capitalize">{child.family_role || 'child'}</span>
                  </div>
                  <div className="text-xs text-slate-500 space-y-1">
                    <p><span className="font-medium text-slate-600">Stored:</span> Name, birthdate, gender, avatar, family role, activity data (tasks, stars, rewards, trips, calendar assignments), login PIN (hashed).</p>
                    {child.date_of_birth && (
                      <p><span className="font-medium text-slate-600">Date of birth:</span> {format(new Date(child.date_of_birth), 'MMM d, yyyy')}</p>
                    )}
                    {consent ? (
                      <p className="flex items-center gap-1.5 text-green-600">
                        <CheckCircle2 className="w-3 h-3" />
                        Parental consent recorded on {format(new Date(consent.consented_at), 'MMM d, yyyy')}
                      </p>
                    ) : (
                      <p className="text-amber-600">No consent record found</p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Your rights summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-slate-800">
            <Shield className="w-4 h-4 text-slate-500" />
            Your Rights
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-600">
          <p>As a parent, you can:</p>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            <li>Review your child's information at any time in their profile and settings</li>
            <li>Correct inaccurate information by editing the child's profile</li>
            <li>Delete a child profile and choose how the related data is handled</li>
            <li>Revoke consent for continued data collection by deleting the child profile</li>
            <li>Request a copy of your or your child's data by contacting us</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
