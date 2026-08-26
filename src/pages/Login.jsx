import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { supabase } from '@/api/supabaseClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Loader2, Eye, EyeOff, CheckCircle, Home } from 'lucide-react';
import { BirthdatePicker } from '@/components/common/BirthdatePicker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { US_STATES } from '@/utils/communityPropertyRules';
import ChildLogin from '@/components/children/ChildLogin';
import { Link } from 'react-router-dom';
import { claimReferral } from '@/api/referrals';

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
  const [showChildLogin, setShowChildLogin] = useState(false);
  const [signUpSuccess, setSignUpSuccess] = useState(false);
  const [isGoogleResume, setIsGoogleResume] = useState(false);

  // null = login view, 1–4 = signup wizard steps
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
  const [displayName, setDisplayName] = useState('');
  const [displayNameTouched, setDisplayNameTouched] = useState(false);

  // Step 3 fields (optional)
  const [filingStatus, setFilingStatus] = useState('');
  const [stateOfResidence, setStateOfResidence] = useState('');

  // Step 4 fields (optional)
  const [employmentType, setEmploymentType] = useState('');
  const [incomeRange, setIncomeRange] = useState('');
  const [homeOwnership, setHomeOwnership] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stepError, setStepError] = useState('');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const resumeWizard = searchParams.get('resume_wizard');
    if (resumeWizard !== '1') {
      firstsavvy.auth.signOut().catch(() => {});
    }
    if (searchParams.get('signup') === '1' || searchParams.get('tab') === 'signup') {
      setSignupStep(1);
    }
    // Preserve referral code from URL for claiming after auth
    const refCode = searchParams.get('ref');
    if (refCode) {
      sessionStorage.setItem('pendingReferralCode', refCode);
    }
  }, [searchParams]);

  // Google sign-in resume: pre-fill from Google metadata and jump to Step 2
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

        setFirstName(first);
        setLastName(last);
        setDisplayName([first, last].filter(Boolean).join(' ').trim());
        setEmail(session.user.email || '');
        setIsGoogleResume(true);
        setSignupStep(2);
      } catch {
        navigate('/login', { replace: true });
      }
    };

    loadGoogleUser();
  }, [searchParams, navigate]);

  // Keep display name in sync with first + last unless manually edited
  useEffect(() => {
    if (!displayNameTouched) {
      setDisplayName([firstName, lastName].filter(Boolean).join(' ').trim());
    }
  }, [firstName, lastName, displayNameTouched]);

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  // Computed validity — no side effects
  const step1Valid =
    firstName.trim() !== '' &&
    lastName.trim() !== '' &&
    password.length >= 6 &&
    password === confirmPassword;

  const step2Valid =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    !!dateOfBirth &&
    phone.replace(/\D/g, '').length === 10;

  // Google users skip step 1 (already authenticated), so step 1 is implicitly satisfied
  const finishEnabled = (isGoogleResume || step1Valid) && step2Valid;

  const handleStep1Next = () => {
    setStepError('');
    if (!firstName.trim()) { setStepError('First name is required'); return; }
    if (!lastName.trim()) { setStepError('Last name is required'); return; }
    if (password.length < 6) { setStepError('Password must be at least 6 characters'); return; }
    if (password !== confirmPassword) { setStepError('Passwords do not match'); return; }
    setSignupStep(2);
  };

  const handleStep2Next = () => {
    setStepError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setStepError('Please enter a valid email address'); return; }
    if (!dateOfBirth) { setStepError('Date of birth is required'); return; }
    if (phone.replace(/\D/g, '').length !== 10) { setStepError('Please enter a valid 10-digit phone number'); return; }
    setSignupStep(3);
  };

  const tryClaimReferral = async () => {
    const refCode = sessionStorage.getItem('pendingReferralCode');
    if (!refCode) return;
    try {
      await claimReferral(refCode);
    } catch {
      // Silently ignore — referral is best-effort
    } finally {
      sessionStorage.removeItem('pendingReferralCode');
    }
  };

  const handleFinish = async () => {
    setStepError('');
    setLoading(true);
    try {
      let userId;

      const existingSession = await firstsavvy.auth.getSession();
      if (existingSession?.user) {
        userId = existingSession.user.id;
      } else {
        const result = await firstsavvy.auth.signUp(email.trim(), password, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          dateOfBirth,
          displayName: displayName.trim() || [firstName, lastName].filter(Boolean).join(' ').trim(),
        });

        if (!result?.session) {
          setSignUpSuccess(true);
          setSignupStep(null);
          return;
        }
        userId = result.session.user.id;
      }

      const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
      const displayNameVal = displayName.trim() || fullName;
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

      const { error: settingsError } = await supabase.from('user_settings').upsert(updates, { onConflict: 'id' });
      if (settingsError) throw new Error('Failed to save user settings: ' + settingsError.message);

      await tryClaimReferral();

      navigate('/profiles');
    } catch (err) {
      setStepError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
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
      await tryClaimReferral();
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

  if (showChildLogin) {
    return <ChildLogin onBackToParentLogin={() => setShowChildLogin(false)} />;
  }

  // ─── Signup Wizard ───────────────────────────────────────────────
  if (signupStep !== null) {
    const stepLabels = ['Identity', 'Contact', 'Tax Details', 'Employment'];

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

            <div className="flex items-center justify-center gap-1.5 mb-2">
              {stepLabels.map((label, i) => {
                const stepNum = i + 1;
                const isActive = stepNum === signupStep;
                const isComplete = stepNum < signupStep;
                return (
                  <div key={i} className="flex items-center">
                    <div className={`flex items-center justify-center rounded-full transition-all duration-300 ${
                      isActive
                        ? 'w-7 h-7 bg-teal-600 text-white text-xs font-semibold'
                        : isComplete
                          ? 'w-7 h-7 bg-teal-100 text-teal-700 text-xs font-semibold'
                          : 'w-7 h-7 bg-slate-200 text-slate-400 text-xs font-semibold'
                    }`}>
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
            </CardTitle>
            <CardDescription className="text-center">
              {signupStep === 1 && "Step 1 of 2 — Let's get started"}
              {signupStep === 2 && 'Step 2 of 2 — Almost there'}
              {signupStep >= 3 && 'Optional — you can finish anytime'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {stepError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{stepError}</AlertDescription>
              </Alert>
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

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => { setSignupStep(null); setStepError(''); }}
                    disabled={loading}
                  >
                    Back
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={handleStep1Next}
                    disabled={loading || !step1Valid}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* ─── Step 2: Contact & Verification ─── */}
            {signupStep === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email <span className="text-red-500">*</span></Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading || isGoogleResume}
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
                  {!isGoogleResume && (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => { setSignupStep(1); setStepError(''); }}
                      disabled={loading}
                    >
                      Back
                    </Button>
                  )}
                  <Button
                    className="flex-1"
                    onClick={handleStep2Next}
                    disabled={loading || !step2Valid}
                  >
                    Next
                  </Button>
                </div>
              </div>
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
                  {(filingStatus === 'married_filing_jointly' || filingStatus === 'married_filing_separately') && (
                    <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-md px-2.5 py-1.5">
                      Since you&apos;re married, you may want to connect with your spouse on First Savvy — we&apos;ll ask about this next.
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
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => { setSignupStep(2); setStepError(''); }}
                    disabled={loading}
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    onClick={() => { setStepError(''); setSignupStep(4); }}
                    disabled={loading}
                  >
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

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => { setSignupStep(3); setStepError(''); }}
                  disabled={loading}
                >
                  Back
                </Button>
              </div>
            )}

            {/* Finish button — visible from step 2 onwards */}
            {signupStep >= 2 && (
              <Button
                variant="outline"
                className="w-full border-teal-300 text-teal-700 hover:bg-teal-50 hover:border-teal-400 font-medium disabled:opacity-50"
                onClick={handleFinish}
                disabled={loading || !finishEnabled}
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Finish! Take me to my account
              </Button>
            )}

            <div className="text-center text-sm">
              <button
                type="button"
                onClick={() => { setSignupStep(null); setStepError(''); setError(''); }}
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
                onClick={() => setSignUpSuccess(false)}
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
                  onClick={() => { setSignupStep(1); setError(''); setStepError(''); setPassword(''); setConfirmPassword(''); }}
                  className="text-slate-600 hover:text-slate-900 underline underline-offset-4"
                  disabled={loading}
                >
                  Don&apos;t have an account? Sign up
                </button>
              </div>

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

              <div className="text-center pt-2 border-t border-slate-100">
                <Link
                  to="/privacy"
                  className="text-xs text-slate-500 hover:text-teal-600 transition-colors"
                >
                  Privacy Policy
                </Link>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
