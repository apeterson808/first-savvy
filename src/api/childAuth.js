import { supabase } from './supabaseClient';
import { firstsavvy } from './firstsavvyClient';

export const childAuthAPI = {
  /**
   * Sign a child in with username + PIN.
   * The PIN is checked on the server (verify_child_login via the child-sign-in
   * edge function); the PIN is never used as an auth password and is never sent
   * anywhere except the server-side check.
   * Returns { success, locked, message } and sets the session on success.
   */
  async signInWithUsernamePin(username, pin) {
    if (!username || !pin) {
      return { success: false, locked: false, message: 'Username and PIN are required' };
    }

    const { data, error } = await supabase.functions.invoke('child-sign-in', {
      body: { username: username.trim().toLowerCase(), pin },
    });

    if (error) {
      // functions.invoke hides the response body on non-2xx; call the edge
      // function directly so the child sees the server's message.
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/child-sign-in`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ username: username.trim().toLowerCase(), pin }),
          }
        );
        const body = await res.json();
        return {
          success: false,
          locked: body.locked ?? false,
          message: body.message || body.error || 'Invalid username or PIN',
        };
      } catch {
        return { success: false, locked: false, message: 'Sign-in failed. Please try again.' };
      }
    }

    if (!data?.success || !data.session) {
      return {
        success: false,
        locked: data?.locked ?? false,
        message: data?.message || 'Invalid username or PIN',
      };
    }

    const { error: setSessionError } = await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

    if (setSessionError) {
      return { success: false, locked: false, message: 'Signed in but the session could not be started. Please try again.' };
    }

    return { success: true, locked: false, message: 'Signed in', childProfileId: data.childProfileId, displayName: data.displayName };
  },
};
