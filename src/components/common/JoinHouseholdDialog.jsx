import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/api/supabaseClient';
import { toast } from 'sonner';
import { Search, UserPlus, Loader2, Check, X, Home, Mail } from 'lucide-react';

export default function JoinHouseholdDialog({ open, onOpenChange, onSent }) {
  const [email, setEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState(null); // null | 'not_found' | { profile_id, display_name, profile_type, household_name, owner_user_id }
  const [sending, setSending] = useState(false);
  const [requesterName, setRequesterName] = useState('');
  const searchTimerRef = useRef(null);
  const lastSearchedRef = useRef('');

  const emailValid = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  useEffect(() => {
    if (!open) {
      setEmail('');
      setSearchResult(null);
      setRequesterName('');
      lastSearchedRef.current = '';
    }
  }, [open]);

  useEffect(() => {
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, []);

  const runSearch = async (query) => {
    setSearching(true);
    setSearchResult(null);
    try {
      const { data, error } = await supabase.rpc('search_profiles_by_email', {
        p_email: query.trim().toLowerCase(),
      });
      if (error) throw error;
      if (!data || data.length === 0) {
        setSearchResult('not_found');
      } else {
        setSearchResult(data[0]);
      }
    } catch (err) {
      toast.error('Search failed: ' + (err.message || 'Unknown error'));
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const query = email.trim();
    if (!query || !emailValid) {
      setSearchResult(null);
      lastSearchedRef.current = '';
      return;
    }
    if (query === lastSearchedRef.current) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      lastSearchedRef.current = query;
      runSearch(query);
    }, 600);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [email, emailValid]);

  const handleSendRequest = async () => {
    if (!searchResult || searchResult === 'not_found') return;
    try {
      setSending(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const displayName = requesterName.trim() || user.email?.split('@')[0] || 'Unknown';

      const { data, error } = await supabase.rpc('request_join_household', {
        p_owner_user_id: searchResult.owner_user_id,
        p_requester_display_name: displayName,
      });
      if (error) throw error;

      if (data?.already_member) {
        toast.info("You're already a member of this household.");
      } else if (data?.already_pending) {
        toast.info("You already have a pending request to join this household.");
      } else {
        toast.success(`Request sent to ${searchResult.display_name}. You'll be notified when they approve.`);
        onSent?.();
        onOpenChange(false);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to send request');
    } finally {
      setSending(false);
    }
  };

  const hasResult = searchResult && searchResult !== 'not_found';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Join a Household</DialogTitle>
          <DialogDescription>
            Search for someone's profile by their email address. If they have a personal profile, you can request to join their household.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Email search */}
          <div className="space-y-1.5">
            <Label htmlFor="search-email">Their Email Address</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                id="search-email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setSearchResult(null); lastSearchedRef.current = ''; }}
                placeholder="their@email.com"
                className="pl-9 h-11"
                disabled={sending}
              />
              {email.trim() && emailValid && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {searching ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                    : hasResult ? <Check className="w-4 h-4 text-green-600" />
                    : searchResult === 'not_found' ? <X className="w-4 h-4 text-slate-400" />
                    : null}
                </div>
              )}
            </div>
            {email.trim() && !emailValid && (
              <p className="text-xs text-red-600">Enter a valid email address</p>
            )}
          </div>

          {/* Searching state */}
          {searching && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Searching for profiles...
            </div>
          )}

          {/* Not found */}
          {searchResult === 'not_found' && !searching && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p className="font-medium">No profile found</p>
              <p className="text-xs mt-1 text-amber-700">
                No one with that email has a personal profile yet. Ask them to create an account first, or have them invite you directly.
              </p>
            </div>
          )}

          {/* Found profile */}
          {hasResult && !searching && (
            <div className="space-y-4">
              <div className="rounded-xl border border-green-200 bg-green-50 p-4 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                  <Home className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 truncate">{searchResult.display_name}</p>
                  <p className="text-xs text-slate-500">
                    {searchResult.profile_type === 'household' ? 'Household profile' : 'Personal profile'}
                    {searchResult.household_name ? ` · ${searchResult.household_name}` : ''}
                  </p>
                </div>
                <Check className="w-5 h-5 text-green-600 shrink-0" />
              </div>

              {/* Requester name */}
              <div className="space-y-1.5">
                <Label htmlFor="requester-name">Your Name <span className="text-slate-400 text-xs font-normal">(optional)</span></Label>
                <Input
                  id="requester-name"
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="The name they'll see on your request"
                  className="h-11"
                  disabled={sending}
                />
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={handleSendRequest}
            disabled={!hasResult || sending}
          >
            {sending ? (
              <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Sending...</>
            ) : (
              <><UserPlus className="w-4 h-4 mr-1.5" /> Send Request</>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
