import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { childAuthAPI } from '@/api/childAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Loader2, ArrowLeft, Shield, Sparkles } from 'lucide-react';

export default function ChildLogin({ onBackToParentLogin }) {
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showFirstLoginNotice, setShowFirstLoginNotice] = useState(false);
  const [childName, setChildName] = useState('');
  const [pendingChildProfileId, setPendingChildProfileId] = useState('');
  const navigate = useNavigate();

  const proceedToDashboard = (childProfileId) => {
    // Check if this is the child's first login
    const noticeKey = `first_login_notice_shown_${childProfileId}`;
    const hasSeenNotice = localStorage.getItem(noticeKey) === 'true';

    if (!hasSeenNotice) {
      localStorage.setItem(noticeKey, 'true');
      setShowFirstLoginNotice(true);
      setLoading(false);
      return;
    }

    navigate('/Dashboard');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await childAuthAPI.signInWithUsernamePin(username, pin);

    if (!result.success) {
      setError(result.message || 'Invalid username or PIN');
      setLoading(false);
      return;
    }

    setChildName(result.displayName || 'there');
    setPendingChildProfileId(result.childProfileId);
    proceedToDashboard(result.childProfileId);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBackToParentLogin}
            className="w-fit -ml-2 mb-2"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Parent Login
          </Button>
          <div className="flex flex-col items-center mb-4">
            <div className="flex flex-col leading-none text-center">
              <span className="text-[10px] font-light text-slate-400 tracking-wider">FIRST</span>
              <h1 className="text-[32px] font-bold text-slate-900 tracking-tight">SAVVY</h1>
            </div>
          </div>
          <CardTitle className="text-2xl text-center">
            Kid Sign In
          </CardTitle>
          <CardDescription className="text-center">
            Enter your username and PIN to continue
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder="your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                disabled={loading}
                autoComplete="username"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pin">PIN</Label>
              <Input
                id="pin"
                type="password"
                placeholder="Enter your PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
                disabled={loading}
                autoComplete="current-password"
                maxLength={4}
                inputMode="numeric"
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading || pin.length < 4}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Please wait
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>

          <div className="text-center text-sm text-slate-600">
            <p>Forgot your PIN? Ask your parent for help.</p>
          </div>
        </CardContent>
      </Card>

      {/* First-login notice */}
      {showFirstLoginNotice && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl">
            <CardHeader className="text-center space-y-3">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-teal-100 mx-auto">
                <Shield className="w-7 h-7 text-teal-600" />
              </div>
              <CardTitle className="text-xl">Hi {childName}!</CardTitle>
              <CardDescription className="text-sm leading-relaxed">
                Your parent or guardian manages your information in First Savvy. They can see and change what's
                stored about you. If you have any questions, just ask them!
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className="w-full"
                onClick={() => {
                  setShowFirstLoginNotice(false);
                  navigate('/Dashboard');
                }}
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Let's Go!
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
