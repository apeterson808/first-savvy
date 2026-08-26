import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/api/supabaseClient';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Loader2 } from 'lucide-react';
import { claimReferral } from '@/api/referrals';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const session = await firstsavvy.auth.getSession();
        if (!session) {
          setError('No session found');
          setTimeout(() => navigate('/login'), 2000);
          return;
        }

        const userId = session.user?.id;
        if (userId) {
          const { data: settings } = await supabase
            .from('user_settings')
            .select('date_of_birth, phone, first_name')
            .eq('id', userId)
            .maybeSingle();

          const needsOnboarding = !settings || !settings.date_of_birth || !settings.phone;

          if (needsOnboarding) {
            navigate('/login?resume_wizard=1', { replace: true });
            return;
          }
        }

        // Claim referral if one was stored from the URL
        const refCode = sessionStorage.getItem('pendingReferralCode');
        if (refCode) {
          try {
            await claimReferral(refCode);
          } catch {
            // best-effort
          } finally {
            sessionStorage.removeItem('pendingReferralCode');
          }
        }

        const lastVisitedPage = localStorage.getItem('lastVisitedPage');
        navigate(lastVisitedPage || '/Dashboard');
      } catch (err) {
        setError(err.message);
        setTimeout(() => navigate('/login'), 2000);
      }
    };

    handleCallback();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
      <div className="text-center space-y-4">
        {error ? (
          <>
            <div className="text-burgundy text-lg">Authentication failed</div>
            <div className="text-slate-600">{error}</div>
            <div className="text-sm text-slate-500">Redirecting to login...</div>
          </>
        ) : (
          <>
            <Loader2 className="w-12 h-12 animate-spin mx-auto text-slate-600" />
            <div className="text-slate-600 text-lg">Completing sign in...</div>
          </>
        )}
      </div>
    </div>
  );
}
