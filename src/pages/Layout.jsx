
/* eslint-disable react/prop-types */
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from './utils';
import {
  LayoutDashboard, CircleDollarSign, ClipboardList, PiggyBank,
  Calendar, CreditCard, Banknote, Lock, Users, Cable, ScrollText,
  Menu, X, Bell, Search, ChevronLeft, ChevronDown, TrendingUp, SlidersHorizontal, Share2
} from 'lucide-react';
import { firstsavvy } from '@/api/firstsavvyClient';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import NetworkStatus from '@/components/common/NetworkStatus';
import ProtectedChangeWarningDialog from '@/components/common/ProtectedChangeWarningDialog';
import { useProtectedChangeDialog } from '@/hooks/useProtectedConfiguration';
import { ProfileTabBar } from '@/components/common/ProfileTabBar';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import ChildHeader from '@/components/children/ChildHeader';
import ReferralDialog from '@/components/common/ReferralDialog';
import ColorPaletteDialog from '@/components/common/ColorPaletteDialog';
import { Palette } from 'lucide-react';

const SECTION_TABS = {
  Banking: [
    { label: 'Spending', value: 'spending' },
    { label: 'Transactions', value: 'transactions' },
    { label: 'Accounts', value: 'accounts' },
    { label: 'Rules', value: 'rules' },
    { label: 'Recurring', value: 'recurring' },
  ],
  Investments: [
    { label: 'Stocks', value: 'stocks' },
    { label: 'Crypto', value: 'crypto' },
  ],
  Family: [
    { label: 'Command Center', value: 'command' },
    { label: 'Calendar', value: 'calendar' },
    { label: 'Tasks', value: 'tasks' },
    { label: 'Rewards', value: 'rewards' },
    { label: 'Meals', value: 'meals' },
    { label: 'Lists', value: 'lists' },
  ],
};

// Sections exclusive to the paid Money plan; hidden in family mode.
const MONEY_ONLY_PAGES = new Set([
  'Banking', 'Budgeting', 'Goals', 'CreditScore', 'NetWorth', 'Investments',
  'EstatePlanning', 'Integrations', 'PasswordVault', 'Affiliate',
]);

export default function Layout({ children, currentPageName }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState(() => ({
    Banking: currentPageName === 'Banking',
    Investments: currentPageName === 'Investments',
  }));
  const [isLoggedInAsChild, setIsLoggedInAsChild] = useState(false);
  const [childDisplayName, setChildDisplayName] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { activeProfile, profiles, loading: profilesLoading } = useProfile();
  const { effectiveMode, isFamilyMode, householdEnabled } = usePlanMode();
  const { user, userProfile } = useAuth();

  const { isOpen, dialogData, handleConfirm, handleCancel, setIsOpen } = useProtectedChangeDialog();

  // Save current page to localStorage
  React.useEffect(() => {
    if (currentPageName) {
      localStorage.setItem('lastVisitedPage', location.pathname + location.search);
    }
  }, [currentPageName, location]);

  React.useEffect(() => {
    if (SECTION_TABS[currentPageName]) {
      setExpandedGroups((prev) => ({ ...prev, [currentPageName]: true }));
    }
  }, [currentPageName]);

  // Family group is the household door: shown for free mode (Settings path) and
  // paid accounts with household on. When paid + household off, Calendar stands alone.
  const showFamilyGroup = isFamilyMode || (effectiveMode === 'money' && householdEnabled !== false);

  React.useEffect(() => {
    const loadChildStatus = async () => {
      try {
        const authUser = await firstsavvy.auth.me();
        if (authUser?.id) {
          const { data: childProfile } = await firstsavvy
            .from('child_profiles')
            .select('display_name, child_name')
            .eq('user_id', authUser.id)
            .eq('is_active', true)
            .maybeSingle();

          if (childProfile) {
            setIsLoggedInAsChild(true);
            setChildDisplayName(childProfile.display_name || childProfile.child_name || 'Child');
          } else {
            setIsLoggedInAsChild(false);
            setChildDisplayName('');
          }
        }
      } catch {
        setIsLoggedInAsChild(false);
        setChildDisplayName('');
      }
    };

    loadChildStatus();
  }, []);

  useEffect(() => {
    if (!profilesLoading && profiles.length === 0 && location.pathname !== '/profiles') {
      navigate('/profiles', { replace: true });
    }
  }, [profilesLoading, profiles.length, location.pathname, navigate]);

  const getNavigation = () => {
    // If the logged-in user is NOT a child, show full parent navigation
    if (!isLoggedInAsChild) {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, page: 'Dashboard', availableForChildProfile: true },
        { name: 'Family', icon: Users, page: 'Family', availableForChildProfile: false, show: showFamilyGroup },
        { name: 'Banking', icon: CircleDollarSign, page: 'Banking', availableForChildProfile: false },
        { name: 'Budgeting', icon: ClipboardList, page: 'Budgeting', availableForChildProfile: false },
        { name: 'Planning & Saving', icon: PiggyBank, page: 'Goals', availableForChildProfile: false },
        { name: 'Calendar', icon: Calendar, page: 'Calendar', availableForChildProfile: false, show: !showFamilyGroup },
        { name: 'Credit Score', icon: CreditCard, page: 'CreditScore', availableForChildProfile: false },
        { name: 'Net Worth', icon: Banknote, page: 'NetWorth', availableForChildProfile: false },
        { name: 'Investments', icon: TrendingUp, page: 'Investments', availableForChildProfile: false },
        { name: 'Contacts', icon: Users, page: 'Contacts', availableForChildProfile: false },
        { name: 'Estate Planning', icon: ScrollText, page: 'EstatePlanning', availableForChildProfile: false },
        { name: 'Integrations', icon: Cable, page: 'Integrations', availableForChildProfile: false },
        { name: 'Password Vault', icon: Lock, page: 'PasswordVault', availableForChildProfile: false },
        { name: 'Affiliate', icon: Users, page: 'Affiliate', availableForChildProfile: false },
        { name: 'Profile Settings', icon: SlidersHorizontal, page: 'Settings', availableForChildProfile: false }
      ];
    }

    // Child nav — dashboard only
    return [
      { name: 'Dashboard', icon: LayoutDashboard, page: 'Dashboard', minLevel: 1 },
    ];
  };

  const navigation = getNavigation();

  if (isLoggedInAsChild) {
    return (
      <div className="flex h-screen overflow-hidden bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="flex-1 flex flex-col overflow-hidden">
          <ChildHeader childName={childDisplayName} displayName={childDisplayName} />
          <main className="flex-1 overflow-y-auto">
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </main>
        </div>
        <NetworkStatus />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-50 ${sidebarCollapsed ? 'w-16' : 'w-48'} transition-all duration-300 ease-in-out`} style={{ backgroundColor: '#2c4a6b' }}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-3">
            {sidebarCollapsed ? (
              <div className="flex items-center justify-center w-full">
                <span className="text-xl font-bold text-white">$</span>
              </div>
            ) : (
              <>
                <div className="flex flex-col leading-none">
                  <span className="text-[10px] font-light text-slate-400 tracking-wider">FIRST</span>
                  <h1 className="text-[26px] font-bold text-white tracking-tight">SAVVY</h1>
                </div>
                <button
                  onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                  className="hidden lg:block text-slate-400 hover:text-white ml-auto"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </>
            )}
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
            {navigation.filter((item) => item.show !== false).map((item) => {
              const Icon = item.icon;
              const isActive = currentPageName === item.page;
              const isFamilyParentActive = item.page === 'Family' && ['Family', 'Calendar', 'Rewards'].includes(currentPageName);
              const isViewingChildProfile = activeProfile?.is_child_profile === true;
              const isDisabled = (isViewingChildProfile && !item.availableForChildProfile)
                || (isFamilyMode && MONEY_ONLY_PAGES.has(item.page));

              if (SECTION_TABS[item.page]) {
                const tabs = SECTION_TABS[item.page];
                const currentTab = new URLSearchParams(location.search).get('tab');
                const expanded = expandedGroups[item.page] && !sidebarCollapsed;
                return (
                  <div key={item.name} className="space-y-1">
                    <button
                      onClick={() => {
                        if (isDisabled) return;
                        if (sidebarCollapsed) {
                          setSidebarCollapsed(false);
                          setExpandedGroups((prev) => ({ ...prev, [item.page]: true }));
                        } else if (!expandedGroups[item.page]) {
                          // First open reveals the children AND lands on the command center
                          setExpandedGroups((prev) => ({ ...prev, [item.page]: true }));
                          if (item.page === 'Family') {
                            const target = '/Family';
                            navigate(target);
                            window.history.replaceState({}, '', target);
                            window.dispatchEvent(new PopStateEvent('popstate'));
                          }
                        } else {
                          setExpandedGroups((prev) => ({ ...prev, [item.page]: !prev[item.page] }));
                        }
                      }}
                      className={`flex items-center w-full ${sidebarCollapsed ? 'justify-center px-3' : 'px-3'} py-1.5 text-sm font-medium rounded-lg transition-all ${
                        isDisabled
                          ? 'text-slate-500 cursor-not-allowed opacity-40'
                          : isFamilyParentActive || (item.page === 'Family' && ['Family', 'Calendar', 'Rewards'].includes(currentPageName))
                          ? 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                          : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                      }`}
                      title={sidebarCollapsed ? item.name : (isDisabled ? (MONEY_ONLY_PAGES.has(item.page) ? `${item.name} is part of First Savvy Money` : `Switch to your profile to access ${item.name}`) : '')}
                    >
                      <Icon className={`w-4 h-4 ${!sidebarCollapsed && 'mr-3'}`} />
                      {!sidebarCollapsed && (
                        <>
                          <span className="flex-1 text-left">{item.name}</span>
                          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
                        </>
                      )}
                    </button>
                    {expanded && !isDisabled && tabs.map((tab) => {
                      const childActive = currentPageName === item.page && currentTab === tab.value;
                      return (
                        <button
                          key={tab.value}
                          onClick={() => {
                            setSidebarOpen(false);
                            const target = `/${item.page}?tab=${tab.value}`;
                            navigate(target);
                            window.history.replaceState({}, '', target);
                            window.dispatchEvent(new PopStateEvent('popstate'));
                          }}
                          data-testid={`nav-${item.page}-${tab.value}`}
                          className={`flex items-center w-full pl-9 pr-3 py-1.5 text-sm rounded-lg transition-all ${
                            childActive
                              ? 'bg-slate-700 text-white shadow-lg'
                              : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                );
              }

              return (
                <button
                    key={item.name}
                    onClick={() => {
                      if (isDisabled) return;
                      setSidebarOpen(false);
                      const basePath = createPageUrl(item.page).split('?')[0];
                      navigate(basePath);
                      window.history.replaceState({}, '', basePath);
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }}
                    disabled={isDisabled}
                    className={`flex items-center w-full ${sidebarCollapsed ? 'justify-center px-3' : 'px-3'} py-1.5 text-sm font-medium rounded-lg transition-all ${
                      isDisabled
                        ? 'text-slate-500 cursor-not-allowed opacity-40'
                        : isActive
                        ? 'bg-slate-700 text-white shadow-lg'
                        : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                    }`}
                    title={sidebarCollapsed ? item.name : (isDisabled ? (MONEY_ONLY_PAGES.has(item.page) ? `${item.name} is part of First Savvy Money` : `Switch to your profile to access ${item.name}`) : '')}
                  >
                  <Icon className={`w-4 h-4 ${!sidebarCollapsed && 'mr-3'}`} />
                  {!sidebarCollapsed && item.name}
                </button>
              );
            })}
          </nav>


        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white px-4 relative overflow-visible">
          <div className="flex flex-col">
            <div className="flex items-center justify-between pt-3 pb-2">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden text-slate-600 hover:text-slate-900"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {sidebarCollapsed && (
                  <button
                    onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                    className="hidden lg:block p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                )}

                {user && (
                  <span className="text-sm text-slate-600 hidden md:block">
                    Welcome, <span className="font-medium text-slate-900">
                      {userProfile?.display_name || userProfile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setReferralOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#2b8179] hover:bg-[#236e67] rounded-full transition-colors shadow-sm"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Referral</span>
                </button>
                <button
                  onClick={() => setPaletteOpen(true)}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                  title="Color Palette"
                >
                  <Palette className="w-4 h-4" />
                </button>
                <button className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors">
                  <Search className="w-4 h-4" />
                </button>
                <div className="relative">
                  <button
                    className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-colors relative"
                    onClick={() => setNotifOpen(o => !o)}
                  >
                    <Bell className="w-4 h-4" />
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 top-9 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100">
                        <p className="text-sm font-semibold text-slate-900">Notifications</p>
                      </div>
                      <div className="px-4 py-6 text-center text-sm text-slate-500">No new notifications</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Profile Tabs */}
            <ProfileTabBar />
          </div>
        </header>

        {/* Child View Mode Banner */}

        {/* Page Content */}
        <main className="flex-1 flex flex-col overflow-hidden bg-slate-100">

          {/* Scrollable Content Area */}
          <div id="main-scroll-area" className="flex-1 overflow-y-auto p-0 md:px-6 md:pb-6 md:pt-4">
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {/* Global Components */}
      <NetworkStatus />

      <ProtectedChangeWarningDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        configurationName={dialogData?.configuration?.name || dialogData?.configurationName}
        affectedFiles={dialogData?.configuration?.file_paths || []}
        changeDescription={dialogData?.configuration?.description}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />

      <style>{`
        [data-sonner-toaster], .toaster, [class*="Toaster"] {
          pointer-events: none !important;
        }
        [data-sonner-toast] {
          pointer-events: auto !important;
        }
      `}</style>

      {notifOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
      )}

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <ReferralDialog open={referralOpen} onOpenChange={setReferralOpen} />
      <ColorPaletteDialog open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
