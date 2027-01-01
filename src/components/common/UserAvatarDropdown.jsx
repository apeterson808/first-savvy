import { useNavigate } from 'react-router-dom';
import { Settings, LogOut, Moon, Sun, Monitor, Users, Shield, Eye, Sparkles, BadgeCheck } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { supabase } from '../../api/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { usePlanMode } from '../../contexts/ProfileContext';
import { useTheme } from 'next-themes';

export function UserAvatarDropdown({ size = 32 }) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { user, userProfile, loading, isAdmin } = useAuth();
  const { isMoneyPlan, previewFamilyMode, setPreviewFamilyMode } = usePlanMode();

  const handleSignOut = async () => {
    try {
      sessionStorage.removeItem('viewingChildProfile');
      await supabase.auth.signOut();
      navigate('/login');
    } catch {
      navigate('/login');
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const displayName = userProfile?.display_name || userProfile?.full_name || user?.email?.split('@')[0] || 'Demo User';
  const userEmail = user?.email || 'demo@example.com';

  if (loading) {
    return (
      <Avatar
        className="cursor-pointer rounded-full"
        style={{ width: size, height: size, border: '2px solid #2b8179' }}
      >
        <AvatarFallback className="rounded-full bg-[#eaf5f2] text-[#0f3d38]">...</AvatarFallback>
      </Avatar>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="flex items-center gap-2 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            style={{ width: size, height: size }}
          >
            <Avatar
              className="cursor-pointer rounded-full"
              style={{
                width: size,
                height: size,
                border: '2px solid #2b8179',
                boxShadow: '0 0 0 2px #ffffff inset',
              }}
            >
              <AvatarImage src={userProfile?.avatar_url} alt={displayName} />
              <AvatarFallback
                className="rounded-full bg-[#eaf5f2] font-semibold text-[#0f3d38]"
                style={{ fontSize: size >= 44 ? 16 : 12 }}
              >
                {getInitials(displayName)}
              </AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{displayName}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {userEmail}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate('/profiles')}>
            <Users className="mr-2 h-4 w-4" />
            <span>Manage Profiles</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/UserSettings')}>
            <Settings className="mr-2 h-4 w-4" />
            <span>Account settings</span>
          </DropdownMenuItem>
          {!isMoneyPlan && (
            <DropdownMenuItem onClick={() => navigate('/upgrade')}>
              <BadgeCheck className="mr-2 h-4 w-4" />
              <span>Upgrade plan</span>
            </DropdownMenuItem>
          )}
          {isMoneyPlan && (
            <DropdownMenuItem onClick={() => setPreviewFamilyMode(!previewFamilyMode)}>
              {previewFamilyMode ? (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  <span>Back to Money Mode</span>
                </>
              ) : (
                <>
                  <Eye className="mr-2 h-4 w-4" />
                  <span>Try Family Mode</span>
                </>
              )}
            </DropdownMenuItem>
          )}
          {isAdmin && (
            <DropdownMenuItem onClick={() => navigate('/Admin')}>
              <Shield className="mr-2 h-4 w-4" />
              <span>Admin Panel</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              {theme === 'light' && <Sun className="mr-2 h-4 w-4" />}
              {theme === 'dark' && <Moon className="mr-2 h-4 w-4" />}
              {theme === 'system' && <Monitor className="mr-2 h-4 w-4" />}
              <span>Theme</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem onClick={() => setTheme('light')}>
                <Sun className="mr-2 h-4 w-4" />
                <span>Light</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('dark')}>
                <Moon className="mr-2 h-4 w-4" />
                <span>Dark</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('system')}>
                <Monitor className="mr-2 h-4 w-4" />
                <span>System</span>
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Sign out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
