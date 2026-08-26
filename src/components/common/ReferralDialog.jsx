/* eslint-disable react/prop-types */
import { useState, useEffect, useCallback } from 'react';
import { Copy, Check, Users, Link2, Loader2, Share2, Sparkles, Mail } from 'lucide-react';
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

const SHARE_TEXT =
  "I've been using First Savvy to track my money, budget, and goals — it's been great. If you want to try it, use my link to sign up:";

export default function ReferralDialog({ open, onOpenChange }) {
  const [link, setLink] = useState('');
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [code, refs] = await Promise.all([
        getMyReferralCode(),
        getMyReferrals(),
      ]);
      setLink(buildReferralLink(code || ''));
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

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      toast.success('Link copied to clipboard');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Could not copy. Please select and copy the link manually.');
    }
  };

  const handleCopyText = async () => {
    const fullMessage = `${SHARE_TEXT}\n\n${link}`;
    try {
      await navigator.clipboard.writeText(fullMessage);
      setCopiedText(true);
      toast.success('Message and link copied to clipboard');
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast.error('Could not copy. Please select and copy the text manually.');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on First Savvy',
          text: SHARE_TEXT,
          url: link,
        });
      } catch {
        // User cancelled the native share sheet.
      }
    } else {
      await handleCopyText();
    }
  };

  const handleEmailShare = () => {
    const subject = encodeURIComponent('Join me on First Savvy');
    const body = encodeURIComponent(`${SHARE_TEXT}\n\n${link}`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[492px] rounded-2xl p-6 sm:p-7">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 text-left">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2b8179]">
            <Share2 className="h-5 w-5 text-white" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-[17px] font-semibold tracking-[-0.01em] text-slate-900">
              Invite Friends &amp; Family
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-5 text-slate-500">
              Share your unique link to grow your family financial network.
            </DialogDescription>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Shareable message */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Message to share
              </label>
              <textarea
                readOnly
                value={`${SHARE_TEXT}\n\n${link}`}
                aria-label="Message to share"
                className="h-20 w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-[13px] leading-5 text-slate-700 shadow-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                onClick={(event) => event.target.select()}
              />
              <div className="mt-2 flex items-center gap-2">
                <Button
                  onClick={handleCopyText}
                  className={`h-9 flex-1 rounded-xl font-semibold shadow-none ${copiedText ? 'bg-green-600 hover:bg-green-700' : 'bg-[#2b8179] hover:bg-[#236e67]'}`}
                >
                  {copiedText ? (
                    <>
                      <Check className="mr-2 h-4 w-4" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-2 h-4 w-4" /> Copy message
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleEmailShare}
                  className="h-9 rounded-xl border-slate-300 px-3 font-medium shadow-none"
                  title="Open in email"
                >
                  <Mail className="h-4 w-4" />
                </Button>
                {typeof navigator !== 'undefined' && navigator.share && (
                  <Button
                    variant="outline"
                    onClick={handleShare}
                    className="h-9 rounded-xl border-slate-300 px-3 font-medium shadow-none"
                    title="Share via another app"
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Link only */}
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Or copy just the link
              </label>
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    readOnly
                    value={link}
                    aria-label="Your referral link"
                    className="h-10 min-w-0 border-slate-300 bg-white pl-9 pr-3 text-[13px] font-medium text-slate-700 shadow-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    onClick={(event) => event.target.select()}
                  />
                </div>
                <Button
                  onClick={handleCopyLink}
                  variant="outline"
                  className="h-10 shrink-0 rounded-xl border-slate-300 px-4 font-semibold shadow-none"
                >
                  {copiedLink ? (
                    <>
                      <Check className="mr-2 h-4 w-4" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-2 h-4 w-4" /> Copy
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Info note */}
            <div className="flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50/70 px-4 py-3.5 text-[12px] leading-5 text-sky-800">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <p>
                When someone registers with your link, they&apos;ll be automatically connected as your referral and tracked under your account.
              </p>
            </div>

            {/* Referral list */}
            {referrals.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                  <Users className="h-4 w-4 text-slate-400" />
                  People you&apos;ve referred ({referrals.length})
                </p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {referrals.map((referral) => (
                    <div
                      key={referral.referred_user_id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{referral.display_name}</p>
                        <p className="truncate text-xs text-slate-500">{referral.email}</p>
                      </div>
                      <span className="ml-3 shrink-0 text-xs text-slate-400">
                        {new Date(referral.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
