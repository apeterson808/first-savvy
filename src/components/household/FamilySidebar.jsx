import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, ListTodo, Gift, UtensilsCrossed,
  ListChecks, Users, Sparkles, ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePlanMode } from '@/contexts/ProfileContext';
import { useProfile } from '@/contexts/ProfileContext';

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
  const { activeProfile } = useProfile();
  const { isMoneyPlan, previewFamilyMode } = usePlanMode();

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
      className="flex flex-col sticky top-0 h-screen w-60 flex-shrink-0 px-4 py-6 gap-1 overflow-y-auto"
      style={{ backgroundColor: '#0f3d38' }}
    >
      <div className="px-3 pb-4">
        <div className="text-[10px] font-light tracking-wider" style={{ color: '#b9d8d3' }}>FIRST</div>
        <div className="text-2xl font-bold text-white tracking-tight leading-none">SAVVY</div>
        <div className="text-sm mt-2" style={{ color: '#b9d8d3' }}>
          {activeProfile?.household_name || activeProfile?.display_name || 'Our Family'}
        </div>
      </div>

      {FAMILY_NAV_ITEMS.map(({ key, label, icon: Icon }) => {
        const active = activeKey === key;
        return (
          <button
            key={key}
            onClick={() => handleNav(FAMILY_NAV_ITEMS.find(i => i.key === key))}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors',
              active ? 'bg-white font-semibold' : 'text-white hover:bg-white/10'
            )}
            style={active ? { color: '#0f3d38' } : undefined}
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">{label}</span>
            {key === 'tasks' && pendingCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {pendingCount > 9 ? '9+' : pendingCount}
              </span>
            )}
          </button>
        );
      })}

      {!isMoneyPlan && (
        <div
          className="mt-6 rounded-xl p-4 flex flex-col gap-2.5"
          style={{ backgroundColor: '#1b554e' }}
        >
          <div className="font-semibold text-white">Add your money</div>
          <div className="text-[13px] leading-relaxed" style={{ color: '#d5ebe7' }}>
            Banks, budgets and transactions come with the full plan.
          </div>
          <button
            onClick={() => navigate('/upgrade')}
            className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg font-semibold text-sm transition-colors"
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
