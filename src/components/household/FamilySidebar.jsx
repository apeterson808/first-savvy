import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, ListTodo, Gift, UtensilsCrossed,
  ListChecks, Users, Sparkles, ChevronRight, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePlanMode, useProfile } from '@/contexts/ProfileContext';
import { getViewPreferences, saveViewPreferences } from '@/api/viewPreferences';

export const FAMILY_NAV_ITEMS = [
  { key: 'command', label: 'Command Center', icon: LayoutDashboard, path: '/Family' },
  { key: 'calendar', label: 'Calendar', icon: Calendar, path: '/Family?tab=calendar' },
  { key: 'tasks', label: 'Tasks', icon: ListTodo, path: '/Family?tab=tasks' },
  { key: 'rewards', label: 'Rewards', icon: Gift, path: '/Family?tab=rewards' },
  { key: 'meals', label: 'Meals', icon: UtensilsCrossed, path: '/Family?tab=meals' },
  { key: 'lists', label: 'Lists', icon: ListChecks, path: '/Family?tab=lists' },
  { key: 'profiles', label: 'Profiles', icon: Users, path: '/profiles' },
];

export default function FamilySidebar({ pendingCount = 0, onNavigate }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isMoneyPlan, previewFamilyMode } = usePlanMode();
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id;

  // Collapsed state is saved per parent (per profile), like Hide completed.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (!profileId) return;
    getViewPreferences(profileId, 'family_sidebar').then(({ data }) => {
      if (!cancelled && data?.collapsed != null) setCollapsed(data.collapsed);
    });
    return () => { cancelled = true; };
  }, [profileId]);

  const toggleCollapsed = () => {
    setCollapsed(prev => {
      const next = !prev;
      saveViewPreferences(profileId, 'family_sidebar', { collapsed: next });
      return next;
    });
  };

  const urlTab = new URLSearchParams(location.search).get('tab');
  const isProfiles = location.pathname === '/profiles';
  const onCommand = !isProfiles && (!urlTab || urlTab === 'command');

  const handleNav = (item) => {
    navigate(item.path);
    if (onNavigate) onNavigate();
  };

  const activeKey = isProfiles
    ? 'profiles'
    : onCommand ? 'command' : urlTab;

  return (
    <nav
      aria-label="Family Command Center"
      className={cn(
        'flex flex-col sticky top-0 h-screen flex-shrink-0 py-6 gap-1 overflow-y-auto transition-[width] duration-200',
        collapsed ? 'w-[68px] px-2' : 'w-60 px-4'
      )}
      style={{ backgroundColor: '#2c4a6b' }}
    >
      {/* Logo row: brand when expanded, logo mark + collapse toggle when collapsed.
          The toggle sits next to "First Savvy" in both states; icons keep their
          position/size so the strip does not jump. */}
      <div className={cn('flex items-center pb-4', collapsed ? 'flex-col gap-2 px-0' : 'px-3 gap-2')}>
        {collapsed ? (
          <>
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-lg flex-none"
              style={{ backgroundColor: '#3a5a7c' }}
              title="First Savvy"
            >
              F
            </div>
            <button
              onClick={toggleCollapsed}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-700/50 hover:text-white transition-colors flex-none"
              title="Expand menu"
              aria-label="Expand menu"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-light text-slate-400 tracking-wider">FIRST</div>
              <div className="text-2xl font-bold text-white tracking-tight leading-none">SAVVY</div>
            </div>
            <button
              onClick={toggleCollapsed}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-700/50 hover:text-white transition-colors flex-none"
              title="Collapse menu"
              aria-label="Collapse menu"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {FAMILY_NAV_ITEMS.map(({ key, label, icon: Icon }) => {
        const active = activeKey === key;
        const badge = key === 'tasks' && pendingCount > 0;
        return (
          <button
            key={key}
            onClick={() => handleNav(FAMILY_NAV_ITEMS.find(i => i.key === key))}
            title={collapsed ? label : undefined}
            className={cn(
              'relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors',
              collapsed && 'justify-center px-0',
              active ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
            )}
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span className="flex-1">{label}</span>}
            {collapsed && badge && (
              <span
                className="absolute w-2 h-2 bg-red-500 rounded-full"
                style={{ transform: 'translate(10px, -8px)' }}
              />
            )}
            {!collapsed && badge && (
              <span className="min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {pendingCount > 9 ? '9+' : pendingCount}
              </span>
            )}
          </button>
        );
      })}

      {collapsed && !isMoneyPlan && (
        <button
          onClick={() => navigate('/upgrade')}
          title="Upgrade plan"
          className="flex items-center justify-center w-10 h-10 mx-auto rounded-lg text-slate-300 hover:bg-slate-700/50 hover:text-white transition-colors"
        >
          <Sparkles className="w-4 h-4" style={{ color: '#ffd666' }} />
        </button>
      )}

      {!collapsed && !isMoneyPlan && (
        <div
          className="mt-6 rounded-xl p-4 flex flex-col gap-2.5"
          style={{ backgroundColor: '#3a5a7c' }}
        >
          <div className="font-semibold text-white">Add your money</div>
          <div className="text-[13px] leading-relaxed text-slate-300">
            Banks, budgets and transactions come with the full plan.
          </div>
          <button
            onClick={() => navigate('/upgrade')}
            className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg font-semibold text-sm transition-colors hover:opacity-90"
            style={{ backgroundColor: '#ffd666', color: '#17211f' }}
          >
            <Sparkles className="w-4 h-4" />
            See the full plan
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isMoneyPlan && previewFamilyMode && null}
    </nav>
  );
}
