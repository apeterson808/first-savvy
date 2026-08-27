import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Lock, ShieldCheck, ChevronLeft, Loader2, CheckCircle2, Building2 } from 'lucide-react';

const POPULAR_INSTITUTIONS = [
  { name: 'Chase', color: '#117ACA', logo: 'C' },
  { name: 'Bank of America', color: '#012169', logo: 'B' },
  { name: 'Wells Fargo', color: '#D71E28', logo: 'W' },
  { name: 'Citi', color: '#003B70', logo: 'C' },
  { name: 'Capital One', color: '#004977', logo: 'C' },
  { name: 'American Express', color: '#006FCF', logo: 'A' },
  { name: 'Discover', color: '#FF6000', logo: 'D' },
  { name: 'US Bank', color: '#0055A5', logo: 'U' },
  { name: 'PNC Bank', color: '#00549F', logo: 'P' },
  { name: 'Charles Schwab', color: '#00A0DF', logo: 'S' },
  { name: 'Fidelity', color: '#009B3A', logo: 'F' },
  { name: 'Vanguard', color: '#96151D', logo: 'V' },
  { name: 'TD Bank', color: '#22B14C', logo: 'T' },
  { name: 'Ally Bank', color: '#6E2585', logo: 'A' },
  { name: 'Marcus by Goldman Sachs', color: '#7CC242', logo: 'M' },
  { name: 'Synchrony Bank', color: '#005EB8', logo: 'S' },
  { name: 'Navy Federal Credit Union', color: '#003B5C', logo: 'N' },
  { name: 'USAA', color: '#003E51', logo: 'U' },
  { name: 'Truist', color: '#5C2D91', logo: 'T' },
  { name: 'Regions Bank', color: '#00875C', logo: 'R' },
  { name: 'Fifth Third Bank', color: '#B01C2E', logo: '5' },
  { name: 'KeyBank', color: '#C7A01A', logo: 'K' },
  { name: 'Huntington Bank', color: '#006B3C', logo: 'H' },
  { name: 'BMO Harris', color: '#00A0E3', logo: 'B' },
];

const ALL_INSTITUTIONS = [
  ...POPULAR_INSTITUTIONS,
  { name: 'Goldman Sachs', color: '#7CC242', logo: 'G' },
  { name: 'Morgan Stanley', color: '#1E3A8A', logo: 'M' },
  { name: 'Merrill Edge', color: '#012169', logo: 'M' },
  { name: 'E*TRADE', color: '#0033A0', logo: 'E' },
  { name: 'Robinhood', color: '#00C805', logo: 'R' },
  { name: 'SoFi', color: '#00D4B5', logo: 'S' },
  { name: 'Chime', color: '#00D4B5', logo: 'C' },
  { name: 'Axos Bank', color: '#1B5E20', logo: 'A' },
  { name: 'Citizens Bank', color: '#003D7A', logo: 'C' },
  { name: 'First Republic Bank', color: '#1A3B5C', logo: 'F' },
  { name: 'Silicon Valley Bank', color: '#0033A0', logo: 'S' },
  { name: 'Signature Bank', color: '#0055A5', logo: 'S' },
];

function InstitutionLogo({ institution, size = 'w-7 h-7', textSize = 'text-xs' }) {
  return (
    <div
      className={`${size} rounded-full flex items-center justify-center text-white font-bold ${textSize} shrink-0`}
      style={{ backgroundColor: institution.color }}
    >
      {institution.logo}
    </div>
  );
}

export default function PlaidLinkModal({ open, onOpenChange }) {
  const [step, setStep] = useState('search');
  const [selectedInstitution, setSelectedInstitution] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const filteredInstitutions = useMemo(() => {
    if (!searchQuery.trim()) return ALL_INSTITUTIONS;
    return ALL_INSTITUTIONS.filter((inst) =>
      inst.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const handleSelectInstitution = (institution) => {
    setSelectedInstitution(institution);
    setStep('credentials');
  };

  const handleSubmitCredentials = (e) => {
    e.preventDefault();
    setStep('connecting');
    setTimeout(() => {
      setStep('success');
    }, 2200);
  };

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => {
      setStep('search');
      setSelectedInstitution(null);
      setSearchQuery('');
      setUsername('');
      setPassword('');
    }, 300);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent
        className="max-w-[420px] p-0 gap-0 overflow-hidden"
        hideCloseButton
      >
        <DialogTitle className="sr-only">Connect your bank account</DialogTitle>
        <DialogDescription className="sr-only">
          Search for your financial institution and enter your credentials to connect.
        </DialogDescription>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            {step === 'credentials' && (
              <button
                onClick={() => setStep('search')}
                className="p-1 -ml-1 rounded-md hover:bg-slate-100 transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600" />
              </button>
            )}
            <span className="text-sm font-semibold text-slate-900">
              {step === 'search' && 'Link your account'}
              {step === 'credentials' && selectedInstitution?.name}
              {step === 'connecting' && 'Connecting...'}
              {step === 'success' && 'Account connected'}
            </span>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-md hover:bg-slate-100 transition-colors"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search Step */}
        {step === 'search' && (
          <div className="flex flex-col">
            <div className="px-5 pt-4 pb-3">
              <p className="text-xs text-slate-500 mb-3">
                Search for your bank or select from the list below.
              </p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-sm border-slate-200 rounded-lg"
                  autoFocus
                />
              </div>
            </div>

            <div className="px-5 pb-4 max-h-[340px] overflow-y-auto">
              {filteredInstitutions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10">
                  <Building2 className="w-8 h-8 text-slate-300 mb-2" />
                  <p className="text-xs text-slate-500">No results found</p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  {!searchQuery.trim() && (
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide px-2 pb-1.5 pt-1">
                      Popular
                    </p>
                  )}
                  {filteredInstitutions.map((inst) => (
                    <button
                      key={inst.name}
                      onClick={() => handleSelectInstitution(inst)}
                      className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-50 transition-colors text-left"
                    >
                      <InstitutionLogo institution={inst} />
                      <span className="text-sm text-slate-800 font-medium truncate">
                        {inst.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Credentials Step */}
        {step === 'credentials' && selectedInstitution && (
          <form onSubmit={handleSubmitCredentials} className="flex flex-col">
            <div className="px-5 pt-4 pb-2 flex items-center gap-3">
              <InstitutionLogo institution={selectedInstitution} size="w-10 h-10" textSize="text-base" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{selectedInstitution.name}</p>
                <p className="text-xs text-slate-500">Enter your login credentials</p>
              </div>
            </div>

            <div className="px-5 pt-3 pb-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Username</label>
                <Input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-9 text-sm border-slate-200 rounded-lg"
                  placeholder="Enter your username"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-9 text-sm border-slate-200 rounded-lg"
                  placeholder="Enter your password"
                />
              </div>
            </div>

            <div className="px-5 pb-5">
              <Button
                type="submit"
                className="w-full h-9 text-sm font-medium"
                disabled={!username || !password}
              >
                Submit
              </Button>
            </div>
          </form>
        )}

        {/* Connecting Step */}
        {step === 'connecting' && (
          <div className="flex flex-col items-center justify-center py-16 px-5">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin mb-4" />
            <p className="text-sm text-slate-600 font-medium">Connecting to {selectedInstitution?.name}...</p>
            <p className="text-xs text-slate-400 mt-1">This may take a few seconds</p>
          </div>
        )}

        {/* Success Step */}
        {step === 'success' && (
          <div className="flex flex-col items-center justify-center py-12 px-5">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <p className="text-base font-semibold text-slate-900 mb-1">Successfully linked!</p>
            <p className="text-xs text-slate-500 text-center max-w-[280px] mb-6">
              Your {selectedInstitution?.name} account has been connected. Transaction data will appear shortly.
            </p>
            <Button
              onClick={handleClose}
              className="w-full max-w-[200px] h-9 text-sm font-medium"
            >
              Done
            </Button>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-center gap-1.5">
          <Lock className="w-3 h-3 text-slate-400" />
          <span className="text-[11px] text-slate-400">Secured by</span>
          <span className="text-[11px] font-semibold text-slate-500">Plaid</span>
          <ShieldCheck className="w-3 h-3 text-slate-400 ml-1" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
