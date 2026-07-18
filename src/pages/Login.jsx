import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { supabase } from '@/api/supabaseClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Loader2, Eye, EyeOff, Users, Search, CheckCircle, User, Home, Heart } from 'lucide-react';
import { toast } from 'sonner';
import { BirthdatePicker } from '@/components/common/BirthdatePicker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { US_STATES } from '@/utils/communityPropertyRules';
import ChildLogin from '@/components/children/ChildLogin';

const FILING_STATUSES = [
  { value: 'single', label: 'Single' },
  { value: 'married_filing_jointly', label: 'Married Filing Jointly' },
  { value: 'married_filing_separately', label: 'Married Filing Separately' },
  { value: 'head_of_household', label: 'Head of Household' },
];

const EMPLOYMENT_TYPES = [
  { value: 'w2_employee', label: 'W-2 Employee' },
  { value: 'self_employed', label: 'Self-Employed' },
  { value: 'both', label: 'Both (W-2 & Self-Employed)' },
  { value: 'retired', label: 'Retired' },
  { value: 'student', label: 'Student' },
];

const INCOME_RANGES = [
  { value: 'under_25k', label: 'Under $25,000' },
  { value: '25k_50k', label: '$25,000 – $50,000' },
  { value: '50k_100k', label: '$50,000 – $100,000' },
  { value: '100k_200k', label: '$100,000 – $200,000' },
  { value: 'over_200k', label: 'Over $200,000' },
];

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [showChildLogin, setShowChildLogin] = useState(false);
  const [signUpSuccess, setSignUpSuccess] = useState(false);

  // Wizard state — null = login mode, 1-5 = signup steps
  const [signupStep, setSignupStep] = useState(null);

  // Step 1 fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Step 2 fields
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');

  // Display name (optional, defaults to first + last)
  const [displayName, setDisplayName] = useState('');
  const [displayNameTouched, setDisplayNameTouched] = useState(false);

  // Step 3 fields
  const [filingStatus, setFilingStatus] = useState('');
  const [stateOfResidence, setStateOfResidence] = useState('');

  // Step 4 fields
  const [employmentType, setEmploymentType] = useState('');
  const [incomeRange, setIncomeRange] = useState('');
  const [homeOwnership, setHomeOwnership] = useState('');

  // Step 5 fields
  const [householdEmail, setHouseholdEmail] = useState('');
  const [householdPhone, setHouseholdPhone] = useState('');
  const [householdSearchMode, setHouseholdSearchMode] = useState('email');
  const [householdSearchResult, setHouseholdSearchResult] = useState(null);
  const [householdSearching, setHouseholdSearching] = useState(false);
  const [householdConnecting, setHouseholdConnecting] = useState(false);
  const [householdSent, setHouseholdSent] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stepError, setStepError] = useState('');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    // Don't sign out if we're resuming the wizard for a Google user
    const resumeWizard = searchParams.get('resume_wizard');
    if (resumeWizard !== '1') {
      firstsavvy.auth.signOut().catch(() => {});
    }
  }, []);

  // Google sign-in resume: if resume_wizard=1, pre-fill from Google metadata and jump to Step 2
  useEffect(() => {
    const resumeWizard = searchParams.get('resume_wizard');
    if (resumeWizard !== '1') return;

    const loadGoogleUser = async () => {
      try {
        const session = await firstsavvy.auth.getSession();
        if (!session?.user) { navigate('/login', { replace: true }); return; }

        const meta = session.user.user_metadata || {};
        const fullName = meta.full_name || meta.name || '';
        const parts = fullName.trim().split(/\s+/);
        const first = parts[0] || '';
        const last = parts.slice(1).join(' ') || '';
        const googleEmail = session.user.email || '';

        setFirstName(first);
        setLastName(last);
        setDisplayName([first, last].filter(Boolean).join(' ').trim());
        setEmail(googleEmail);
        setIsLogin(false);
        setSignupStep(2);
      } catch {
        navigate('/login', { replace: true });
      }
    };

    loadGoogleUser();
  }, [searchParams, navigate]);

  // Keep display name in sync with first + last unless user has manually edited it
  useEffect(() => {
    if (!displayNameTouched) {
      const computed = [firstName, lastName].filter(Boolean).join(' ').trim();
      setDisplayName(computed);
    }
  }, [firstName, lastName, displayNameTouched]);

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const isMarriedFilingStatus = (status) =>
    status === 'married_filing_jointly' || status === 'married_filing_separately';

  const startSignup = () => {
    setIsLogin(false);
    setSignupStep(1);
    setError('');
    setStepError('');
  };

  const switchMode = () => {
    setIsLogin(!isLogin);
    setSignupStep(isLogin ? 1 : null);
    setError('');
    setStepError('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const validateStep1 = () => {
    if (!firstName.trim()) return 'First name is required';
    if (!lastName.trim()) return 'Last name is required';
    if (password.length < 6) return 'Password must be at least 6 characters';
    if (password !== confirmPassword) return 'Passwords do not match';
    return null;
  };

  const validateStep2 = () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Please enter a valid email address';
    if (!dateOfBirth) return 'Date of birth is required';
    if (phone.replace(/\D/g, '').length !== 10) return 'Please enter a valid 10-digit phone number';
    return null;
  };

  const handleStep1Next = () => {
    setStepError('');
    const err = validateStep1();
    if (err) { setStepError(err); return; }
    setSignupStep(2);
  };

  const handleStep2CreateAccount = async (e) => {
    e?.preventDefault();
    setStepError('');
    const err = validateStep2();
    if (err) { setStepError(err); return; }

    setLoading(true);
    try {
      // Check if we already have a session (Google sign-in resume)
      const session = await firstsavvy.auth.getSession();
      if (session?.user) {
        // Already authenticated via Google — just save settings
        await saveUserSettings(session.user.id);
        setSignupStep(3);
      } else {
        // New email/password signup
        const result = await firstsavvy.auth.signUp(email.trim(), password, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          dateOfBirth,
          displayName: displayName.trim() || [firstName, lastName].filter(Boolean).join(' ').trim(),
        });

        if (result?.session) {
          await saveUserSettings(result.session.user.id);
          setSignupStep(3);
        } else {
          setSignUpSuccess(true);
        }
      }
    } catch (err) {
      setStepError(err.message || 'An error occurred during account creation');
    } finally {
      setLoading(false);
    }
  };

  const saveUserSettings = async (userId) => {
    const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
    const displayNameVal = displayName.trim() || fullName;

    // Ensure a personal profile exists before saving user_settings
    // (the auto_provision_chart_of_accounts trigger needs one)
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .limit(1)
      .maybeSingle();

    let profileId = existingProfile?.id;
    if (!profileId) {
      profileId = crypto.randomUUID();
      const { error: profileError } = await supabase.from('profiles').insert({
        id: profileId,
        user_id: userId,
        profile_type: 'personal',
        display_name: displayNameVal,
        is_deleted: false,
      });
      if (profileError) throw new Error('Failed to create profile: ' + profileError.message);
      const { error: membershipError } = await supabase.from('profile_memberships').insert({
        profile_id: profileId,
        user_id: userId,
        role: 'owner',
      });
      if (membershipError) throw new Error('Failed to create profile membership: ' + membershipError.message);
    }

    const updates = {
      id: userId,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      full_name: fullName,
      display_name: displayNameVal,
      email: email.trim(),
      phone: phone.trim(),
      date_of_birth: dateOfBirth || null,
    };
    if (filingStatus) updates.filing_status = filingStatus;
    if (stateOfResidence) updates.state_of_residence = stateOfResidence;
    if (employmentType) updates.employment_type = employmentType;
    if (incomeRange) updates.income_range = incomeRange;
    if (homeOwnership) updates.home_ownership = homeOwnership;

    const { error } = await supabase.from('user_settings').upsert(updates, { onConflict: 'id' });
    if (error) throw new Error('Failed to save user settings: ' + error.message);

    // Auto-accept any pending household invitations matching this email
    // (so invited adults are connected as soon as they create an account)
    try {
      await supabase.rpc('auto_accept_pending_invitations', {
        p_user_id: userId,
        p_email: email.trim(),
      });
    } catch {
      // non-fatal — user can still use the app; connection can be completed later
    }
  };

  const updateSettingsAndAdvance = async (nextStep) => {
    setStepError('');
    setLoading(true);
    try {
      const { data: { user } } = await firstsavvy.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      await saveUserSettings(user.id);
      setSignupStep(nextStep);
    } catch (err) {
      setStepError(err.message || 'Failed to save your information');
    } finally {
      setLoading(false);
    }
  };

  const handleStep3Next = () => updateSettingsAndAdvance(4);
  const handleStep4Next = () => updateSettingsAndAdvance(5);

  const finishToAccount = async () => {
    setStepError('');
    setLoading(true);
    try {
      const { data: { user } } = await firstsavvy.auth.getUser();
      if (user) await saveUserSettings(user.id);
    } catch {
      // non-fatal — settings may already be saved
    } finally {
      setLoading(false);
    }
    navigate('/profiles');
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password');
      return;
    }

    setLoading(true);
    try {
      await firstsavvy.auth.signIn(email, password);
      navigate('/Dashboard');
    } catch (err) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await firstsavvy.auth.signInWithGoogle();
    } catch (err) {
      setError(err.message || 'Failed to sign in with Google');
      setLoading(false);
    }
  };

  const handleHouseholdSearch = async (e) => {
    e.preventDefault();
    const query = householdSearchMode === 'email' ? householdEmail.trim() : householdPhone.trim();
    if (!query) return;
    setHouseholdSearching(true);
    setHouseholdSearchResult(null);
    try {
      const rpcName = householdSearchMode === 'email' ? 'find_user_by_email' : 'find_user_by_phone';
      const rpcParams = householdSearchMode === 'email'
        ? { p_email: query.toLowerCase() }
        : { p_phone: query };
      const { data, error } = await supabase.rpc(rpcName, rpcParams);
      if (error) throw error;
      setHouseholdSearchResult(!data || data.length === 0 ? 'not_found' : data[0]);
    } catch {
      toast.error('Search failed. Please try again.');
    } finally {
      setHouseholdSearching(false);
    }
  };

  const handleHouseholdConnect = async () => {
    if (!householdSearchResult || householdSearchResult === 'not_found') return;
    setHouseholdConnecting(true);
    try {
      const { data: result, error } = await supabase.rpc('request_join_household', {
        p_owner_user_id: householdSearchResult.user_id,
        p_requester_display_name: displayName.trim() || [firstName, lastName].filter(Boolean).join(' ').trim(),
      });
      if (error) throw error;
      if (result?.already_member) {
        toast.success('You are already connected to this household');
        navigate('/profiles');
      } else {
        setHouseholdSent(true);
      }
    } catch {
      toast.error('Failed to send request. Please try again.');
    } finally {
      setHouseholdConnecting(false);
    }
  };

  if (showChildLogin) {
    return <ChildLogin onBackToParentLogin={() => setShowChildLogin(false)} />;
  }

  // ─── Signup Wizard ──────────────────────────────────────────────
  if (!isLogin && signupStep !== null) {
    const stepLabels = ['Identity', 'Contact', 'Tax Details', 'Employment', 'Profile'];
    const isOptionalStep = signupStep >= 3;

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <div className="flex flex-col items-center mb-4">
              <div className="flex flex-col leading-none text-center">
                <span className="text-[10px] font-light text-slate-400 tracking-wider">FIRST</span>
                <h1 className="text-[32px] font-bold text-slate-900 tracking-tight">SAVVY</h1>
              </div>
            </div>

            {/* Step indicator */}
            <div className="flex items-center justify-center gap-1.5 mb-2">
              {stepLabels.map((label, i) => {
                const stepNum = i + 1;
                const isActive = stepNum === signupStep;
                const isComplete = stepNum < signupStep;
                return (
                  <div key={i} className="flex items-center">
                    <div
                      className={`flex items-center justify-center rounded-full transition-all duration-300 ${
                        isActive ? 'w-7 h-7 bg-teal-600 text-white text-xs font-semibold' : isComplete ? 'w-7 h-7 bg-teal-100 text-teal-700 text-xs font-semibold' : 'w-7 h-7 bg-slate-200 text-slate-400 text-xs font-semibold'
                      }`}
                    >
                      {isComplete ? <CheckCircle className="w-3.5 h-3.5" /> : stepNum}
                    </div>
                    {i < stepLabels.length - 1 && (
                      <div className={`w-4 h-0.5 ${stepNum < signupStep ? 'bg-teal-300' : 'bg-slate-200'}`} />
                    )}
                  </div>
                );
              })}
            </div>

            <CardTitle className="text-xl text-center">
              {signupStep === 1 && 'Create an account'}
              {signupStep === 2 && 'Contact & Verification'}
              {signupStep === 3 && 'Tax Filing Details'}
              {signupStep === 4 && 'Employment & Income'}
              {signupStep === 5 && 'Set Up Your First Profile'}
            </CardTitle>
            <CardDescription className="text-center">
              {signupStep === 1 && 'Step 1 of 2 — Let\'s get started'}
              {signupStep === 2 && 'Step 2 of 2 — Almost there'}
              {isOptionalStep && 'Optional — you can finish anytime'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {stepError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{stepError}</AlertDescription>
              </Alert>
            )}

            {/* Finish button on optional steps */}
            {isOptionalStep && !householdSent && (
              <Button
                variant="outline"
                className="w-full border-teal-300 text-teal-700 hover:bg-teal-50 hover:border-teal-400 font-medium"
                onClick={finishToAccount}
                disabled={loading}
              >
                Finish — Take Me to My Account
              </Button>
            )}

            {/* ─── Step 1: Identity & Password ─── */}
            {signupStep === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="Jane"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={loading}
                      autoFocus
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Doe"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                      autoComplete="new-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={loading}
                      autoComplete="new-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button className="w-full" onClick={handleStep1Next} disabled={loading}>
                  Next
                </Button>
              </div>
            )}

            {/* ─── Step 2: Contact & Verification ─── */}
            {signupStep === 2 && (
              <form onSubmit={handleStep2CreateAccount} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email <span className="text-red-500">*</span></Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    autoComplete="username"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">Date of Birth <span className="text-red-500">*</span></Label>
                  <BirthdatePicker
                    value={dateOfBirth}
                    onChange={setDateOfBirth}
                    maxYear={new Date().getFullYear() - 18}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number <span className="text-red-500">*</span></Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="(555) 000-0000"
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                    disabled={loading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="displayName">Display Name</Label>
                  <Input
                    id="displayName"
                    type="text"
                    placeholder="Jane Doe"
                    value={displayName}
                    onChange={(e) => { setDisplayName(e.target.value); setDisplayNameTouched(true); }}
                    disabled={loading}
                  />
                  <p className="text-xs text-slate-500">
                    Defaults to your first and last name. This appears in your profile tabs — you can change it anytime.
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setSignupStep(1)} disabled={loading}>
                    Back
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : 'Create My Account'}
                  </Button>
                </div>
              </form>
            )}

            {/* ─── Step 3: Tax Filing Details ─── */}
            {signupStep === 3 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Filing Status</Label>
                  <Select value={filingStatus} onValueChange={setFilingStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select filing status" />
                    </SelectTrigger>
                    <SelectContent>
                      {FILING_STATUSES.map(fs => (
                        <SelectItem key={fs.value} value={fs.value}>{fs.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isMarriedFilingStatus(filingStatus) && (
                    <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-md px-2.5 py-1.5">
                      Since you're married, you may want to connect with your spouse on First Savvy — we'll ask about this next.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>State of Residence</Label>
                  <Select value={stateOfResidence} onValueChange={setStateOfResidence}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select your state" />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {US_STATES.map(s => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500">Used for state tax rules and community property calculations.</p>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setSignupStep(2)} disabled={loading}>
                    Back
                  </Button>
                  <Button type="button" className="flex-1" onClick={handleStep3Next} disabled={loading}>
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* ─── Step 4: Employment & Income ─── */}
            {signupStep === 4 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Employment Type</Label>
                  <Select value={employmentType} onValueChange={setEmploymentType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employment type" />
                    </SelectTrigger>
                    <SelectContent>
                      {EMPLOYMENT_TYPES.map(et => (
                        <SelectItem key={et.value} value={et.value}>{et.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Estimated Annual Income</Label>
                  <Select value={incomeRange} onValueChange={setIncomeRange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select income range" />
                    </SelectTrigger>
                    <SelectContent>
                      {INCOME_RANGES.map(ir => (
                        <SelectItem key={ir.value} value={ir.value}>{ir.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Do you own or rent your home?</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={homeOwnership === 'own' ? 'default' : 'outline'}
                      className={homeOwnership === 'own' ? 'bg-teal-600 hover:bg-teal-700' : ''}
                      onClick={() => setHomeOwnership('own')}
                    >
                      <Home className="w-4 h-4 mr-1.5" /> Own
                    </Button>
                    <Button
                      type="button"
                      variant={homeOwnership === 'rent' ? 'default' : 'outline'}
                      className={homeOwnership === 'rent' ? 'bg-teal-600 hover:bg-teal-700' : ''}
                      onClick={() => setHomeOwnership('rent')}
                    >
                      Rent
                    </Button>
                  </div>
                  {homeOwnership === 'own' && (
                    <p className="text-xs text-slate-500">You can add your property and mortgage details after setup.</p>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setSignupStep(3)} disabled={loading}>
                    Back
                  </Button>
                  <Button type="button" className="flex-1" onClick={handleStep4Next} disabled={loading}>
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* ─── Step 5: Set Up Your First Profile ─── */}
            {signupStep === 5 && (
              <div className="space-y-4">
                {householdSent ? (
                  <div className="text-center space-y-4 py-4">
                    <div className="flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mx-auto">
                      <CheckCircle className="w-8 h-8 text-green-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-lg">Request sent!</p>
                      <p className="text-sm text-slate-500 mt-1">
                        <span className="font-medium">{householdSearchResult?.display_name || householdSearchResult?.email}</span> will be notified and can approve your request.
                      </p>
                    </div>
                    <Button className="w-full" onClick={() => navigate('/profiles')}>Continue to My Account</Button>
                  </div>
                ) : (
                  <>
                    {isMarriedFilingStatus(filingStatus) && !householdSearchResult && (
                      <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-center space-y-2">
                        <Heart className="w-6 h-6 text-teal-600 mx-auto" />
                        <p className="text-sm text-teal-800 font-medium">
                          It looks like you may have a spouse — would you like to connect with them on First Savvy?
                        </p>
                      </div>
                    )}

                    <Button
                      variant="outline"
                      className="w-full h-auto py-4 flex flex-col items-center gap-1 border-2 hover:border-teal-400 hover:bg-teal-50 transition-colors"
                      onClick={() => navigate('/profiles')}
                    >
                      <User className="w-5 h-5 text-slate-600 mb-1" />
                      <span className="font-semibold text-slate-800">Create a new profile from scratch</span>
                      <span className="text-xs text-slate-500 font-normal">Set up my own independent account</span>
                    </Button>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <Separator />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-white px-2 text-slate-500">or</span>
                      </div>
                    </div>

                    {!householdSearchResult || householdSearchResult === 'not_found' ? (
                      <div className="space-y-3">
                        <div className="text-center">
                          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-teal-50 mb-2 mx-auto">
                            <Users className="w-5 h-5 text-teal-600" />
                          </div>
                          <p className="text-sm text-slate-600">Join an existing account</p>
                        </div>
                        <div className="flex justify-center gap-1 p-1 bg-slate-100 rounded-lg">
                          <button
                            type="button"
                            onClick={() => { setHouseholdSearchMode('email'); setHouseholdSearchResult(null); }}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${householdSearchMode === 'email' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            Email
                          </button>
                          <button
                            type="button"
                            onClick={() => { setHouseholdSearchMode('phone'); setHouseholdSearchResult(null); }}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${householdSearchMode === 'phone' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            Phone
                          </button>
                        </div>
                        <form onSubmit={handleHouseholdSearch} className="flex gap-2">
                          {householdSearchMode === 'email' ? (
                            <Input
                              type="email"
                              value={householdEmail}
                              onChange={(e) => { setHouseholdEmail(e.target.value); setHouseholdSearchResult(null); }}
                              placeholder="their@email.com"
                              disabled={householdSearching || householdConnecting}
                              className="flex-1"
                              autoFocus
                            />
                          ) : (
                            <Input
                              type="tel"
                              value={householdPhone}
                              onChange={(e) => { setHouseholdPhone(formatPhone(e.target.value)); setHouseholdSearchResult(null); }}
                              placeholder="(555) 000-0000"
                              disabled={householdSearching || householdConnecting}
                              className="flex-1"
                              autoFocus
                            />
                          )}
                          <Button type="submit" variant="outline" disabled={householdSearching || householdConnecting || (householdSearchMode === 'email' ? !householdEmail.trim() : householdPhone.replace(/\D/g, '').length !== 10)}>
                            {householdSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                          </Button>
                        </form>
                        {householdSearchResult === 'not_found' && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                            No account found with that {householdSearchMode}. Make sure they have a First Savvy account.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-600 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                            {(householdSearchResult.display_name || householdSearchResult.email).slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 text-sm">{householdSearchResult.display_name || householdSearchResult.email}</p>
                            <p className="text-xs text-slate-500 truncate">{householdSearchResult.email}</p>
                          </div>
                          <CheckCircle className="w-5 h-5 text-teal-600 shrink-0" />
                        </div>
                        <div className="rounded-md bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-800">
                          Your request will be sent for approval. They choose your role (e.g. Spouse, View-only).
                        </div>
                        <Button className="w-full" onClick={handleHouseholdConnect} disabled={householdConnecting}>
                          {householdConnecting ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending...</> : 'Send join request'}
                        </Button>
                        <Button variant="ghost" className="w-full text-slate-500 text-sm" onClick={() => { setHouseholdSearchResult(null); setHouseholdEmail(''); setHouseholdPhone(''); }} disabled={householdConnecting}>
                          Back
                        </Button>
                      </div>
                    )}

                    <Button type="button" variant="outline" className="w-full" onClick={() => setSignupStep(4)} disabled={loading || householdConnecting}>
                      Back
                    </Button>
                  </>
                )}
              </div>
            )}

            <div className="text-center text-sm">
              <button
                type="button"
                onClick={switchMode}
                className="text-slate-600 hover:text-slate-900 underline underline-offset-4"
                disabled={loading}
              >
                Already have an account? Sign in
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Login View ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex flex-col items-center mb-4">
            <div className="flex flex-col leading-none text-center">
              <span className="text-[10px] font-light text-slate-400 tracking-wider">FIRST</span>
              <h1 className="text-[32px] font-bold text-slate-900 tracking-tight">SAVVY</h1>
            </div>
          </div>
          <CardTitle className="text-2xl text-center">Welcome back</CardTitle>
          <CardDescription className="text-center">
            Sign in to your account to continue
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {signUpSuccess ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-7 h-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <p className="font-semibold text-slate-900 text-lg">Check your email</p>
                <p className="text-sm text-slate-500 mt-1">
                  We sent a confirmation link to <span className="font-medium text-slate-700">{email}</span>. Click it to activate your account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setSignUpSuccess(false); setIsLogin(true); setSignupStep(null); }}
                className="text-sm text-slate-600 hover:text-slate-900 underline underline-offset-4"
              >
                Back to Sign In
              </button>
            </div>
          ) : (
          <>
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button
            variant="outline"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            Continue with Google
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-slate-500">Or continue with</span>
            </div>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="text"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                autoComplete="username"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  autoComplete="current-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Please wait
                </>
              ) : 'Sign In'}
            </Button>
          </form>

          <div className="text-center text-sm">
            <button
              type="button"
              onClick={switchMode}
              className="text-slate-600 hover:text-slate-900 underline underline-offset-4"
              disabled={loading}
            >
              Don't have an account? Sign up
            </button>
          </div>

          {isLogin && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowChildLogin(true)}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
                disabled={loading}
              >
                Signing in as a kid? Use kid login
              </button>
            </div>
          )}
          </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
