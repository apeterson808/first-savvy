import { supabase } from './supabaseClient';

export const childProfilesAPI = {
  async getChildProfiles(profileId) {
    const { data, error } = await supabase
      .from('child_profiles')
      .select('*')
      .or(`parent_profile_id.eq.${profileId},owned_by_profile_id.eq.${profileId}`)
      .eq('is_active', true)
      .order('date_of_birth', { ascending: true, nullsFirst: false });

    if (error) throw error;
    return data;
  },

  async getChildProfileById(childId) {
    const { data, error } = await supabase
      .from('child_profiles')
      .select('*')
      .eq('id', childId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async createChildProfile(profileId, childData) {
    let avatarUrl = null;

    if (childData.avatar) {
      if (childData.avatar.type === 'upload' && childData.avatar.file) {
        const fileExt = childData.avatar.file.name.split('.').pop();
        const fileName = `${profileId}/${Date.now()}.${fileExt}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('child-avatars')
          .upload(fileName, childData.avatar.file, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          console.error('Avatar upload error:', uploadError);
        } else {
          const { data: { publicUrl } } = supabase.storage
            .from('child-avatars')
            .getPublicUrl(fileName);
          avatarUrl = publicUrl;
        }
      } else if (childData.avatar.type === 'preset') {
        avatarUrl = `preset:${childData.avatar.value}`;
      }
    }

    const { data, error } = await supabase
      .from('child_profiles')
      .insert({
        parent_profile_id: profileId,
        owned_by_profile_id: profileId,
        first_name: childData.first_name,
        last_name: childData.last_name,
        child_name: childData.child_name,
        display_name: childData.display_name || null,
        date_of_birth: childData.date_of_birth,
        gender: childData.sex || childData.gender,
        avatar_url: avatarUrl,
        current_permission_level: 1,
        points_balance: 0,
        cash_balance: 0,
        daily_spending_limit: childData.daily_spending_limit,
        weekly_spending_limit: childData.weekly_spending_limit,
        monthly_spending_limit: childData.monthly_spending_limit,
        notes: childData.notes,
        username: childData.username,
        email: childData.email || null,
        login_enabled: childData.login_enabled || false,
        family_role: childData.family_role || 'child',
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateChildProfile(childId, updates) {
    const { data, error } = await supabase
      .from('child_profiles')
      .update(updates)
      .eq('id', childId)
      .select()
      .single();

    if (error) throw error;

    if (!data.user_id && data.username && data.pin_hash && updates.username) {
      try {
        await supabase.functions.invoke('create-child-user', {
          body: { childProfileId: childId }
        });
      } catch (createError) {
        console.error('Failed to auto-create user account:', createError);
      }
    }

    return data;
  },

  async getChildAchievements(childId) {
    const { data, error } = await supabase
      .from('child_achievements')
      .select('*')
      .eq('child_profile_id', childId)
      .order('earned_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async checkUsernameAvailability(username) {
    if (!username || username.length < 3) {
      return { available: false, message: 'Username must be at least 3 characters' };
    }

    const { data, error } = await supabase
      .from('child_profiles')
      .select('id')
      .ilike('username', username)
      .maybeSingle();

    if (error) throw error;

    return {
      available: !data,
      message: data ? 'Username is already taken' : 'Username is available'
    };
  },

  async verifyPin(pin, pinHash) {
    try {
      const response = await supabase.functions.invoke('verify-child-pin', {
        body: { pin, pinHash }
      });

      if (response.error) throw response.error;
      return response.data.matches;
    } catch (error) {
      console.error('PIN verification error:', error);
      return false;
    }
  },

  async verifyChildPin(childId, pin) {
    try {
      const { data: child, error: fetchError } = await supabase
        .from('child_profiles')
        .select('pin_hash')
        .eq('id', childId)
        .single();

      if (fetchError || !child) {
        return { valid: false };
      }

      const isValid = await this.verifyPin(pin, child.pin_hash);
      return { valid: isValid };
    } catch (error) {
      console.error('PIN verification error:', error);
      return { valid: false };
    }
  },

  async hashPin(pin) {
    try {
      const response = await supabase.functions.invoke('hash-child-pin', {
        body: { pin }
      });

      if (response.error) throw response.error;
      return response.data.hash;
    } catch (error) {
      console.error('PIN hashing error:', error);
      throw new Error('Failed to hash PIN');
    }
  },

  async setChildPin(childId, pin) {
    if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      throw new Error('PIN must be exactly 4 digits');
    }

    const { data, error } = await supabase.rpc('set_child_pin', {
      p_child_profile_id: childId,
      p_pin: pin,
    })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async unlockChildLogin(childId) {
    const { error } = await supabase.rpc('unlock_child_login', {
      p_child_profile_id: childId,
    });

    if (error) throw error;
    return true;
  },

  async ensureChildLogin(childId) {
    const child = await this.getChildProfileById(childId);
    if (child && !child.user_id && child.username && child.pin_hash) {
      try {
        await supabase.functions.invoke('create-child-user', {
          body: { childProfileId: childId }
        });
      } catch (createError) {
        console.error('Failed to create user account:', createError);
        throw new Error('The PIN was set, but the login could not be created. Please try again from Settings.');
      }
    }
    return child;
  },

  async logLoginAttempt(childId, success, failureReason = null) {
    try {
      await supabase
        .from('child_login_audit_log')
        .insert({
          child_profile_id: childId,
          success,
          failure_reason: failureReason,
          timestamp: new Date().toISOString()
        });
    } catch (error) {
      console.error('Failed to log login attempt:', error);
    }
  },

  async verifyChildPinForParent(childId, pin) {
    if (!childId || !pin) {
      throw new Error('Child ID and PIN are required');
    }

    const { data, error } = await supabase.rpc('verify_child_pin_for_parent', {
      p_child_profile_id: childId,
      p_pin: pin,
    });

    if (error) throw error;
    return data;
  },

  async recordConsent(childProfileId, policyVersion, consentText) {
    const { data, error } = await supabase
      .from('parental_consent_records')
      .insert({
        child_profile_id: childProfileId,
        policy_version: policyVersion,
        consent_text: consentText,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getConsentRecords() {
    const { data, error } = await supabase
      .from('parental_consent_records')
      .select('id, child_profile_id, policy_version, consent_text, consented_at')
      .order('consented_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async deleteChildProfile(childId, { preserveProfile = false } = {}) {
    if (preserveProfile) {
      const { error } = await supabase
        .from('child_profiles')
        .update({
          first_name: null,
          last_name: null,
          child_name: 'Deleted Child',
          display_name: null,
          date_of_birth: null,
          email: null,
          pin_hash: null,
          pin_plaintext: null,
          avatar_url: null,
          login_enabled: false,
          username: null,
          is_active: false,
        })
        .eq('id', childId);

      if (error) throw error;
      return;
    }

    const { error } = await supabase
      .from('child_profiles')
      .delete()
      .eq('id', childId);

    if (error) throw error;
  },

  async recordSuccessfulLogin(childId) {
    // Attempt logging now happens inside the database functions; kept as a
    // no-op so existing callers stay working.
  },
};
