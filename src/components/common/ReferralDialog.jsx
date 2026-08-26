/* eslint-disable react/prop-types */
import { useState, useEffect, useCallback } from 'react';
import { Gift, Copy, Check, Users, Link2, Loader2, Share2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { getMyReferralCode, buildReferralLink, getMyReferrals } from '@/api/referrals';

export default function ReferralDialog({ open, onOpenChange }) {
  const [link, setLink] = useState('');
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, refs] = await Promise.all([
        getMyReferralCode(),
        getMyReferrals(),
      ]);
      setLink(buildReferralLink(c || ''));
      setReferrals(refs || []);
    } catch {
      toast.error('Could not load your referral link. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadData();
  }, [open, loadData]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success('Referral link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy. Please select and copy the link manually.');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on First Savvy',
          text: 'Track your money, budget, and goals with First Savvy. Use my link to sign up:',
          url: link,
        });
      } catch {
        // user cancelled — no action needed
      }
    } else {
      handleCopy();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-teal-600">
              <Gift className="w-5 h-5 text-white" />
            </div>
            <div>
              <DialogTitle>Refer Friends & Family</DialogTitle>
              <DialogDescription>
                Share your link. When they create an account, they&apos;ll be linked to you.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Referral link */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-slate-400" />
                Your referral link
              </label>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={link}
                  className="text-sm"
                  onClick={(e) => e.target.select()}
                />
                <Button
                  onClick={handleCopy}
                  className={copied ? 'bg-green-600 hover:bg-green-700' : 'bg-teal-600 hover:bg-teal-700'}
                  size="default"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 mr-1.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-1.5" /> Copy
                    </>
                  )}
                </Button>
              </div>
              {typeof navigator !== 'undefined' && navigator.share && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleShare}
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Share link
                </Button>
              )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                <p className="text-2xl font-bold text-slate-900">{referrals.length}</p>
                <p className="text-xs text-slate-500 mt-0.5">People referred</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                <p className="text-2xl font-bold text-slate-900">
                  {referrals.filter((r) => r.status === 'registered').length}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Accounts created</p>
              </div>
            </div>

            {/* Referral list */}
            {referrals.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-400" />
                  People you&apos;ve referred
                </p>
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {referrals.map((r) => (
                    <div
                      key={r.referred_user_id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {r.display_name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{r.email}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-400">
                          {new Date(r.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 border border-green-200">
                          {r.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-400 text-center pt-1">
              Rewards are coming soon. For now, you&apos;re building your referral network.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
