import React, { useState, useEffect, useRef } from 'react';
import { Plus, Loader2, X } from 'lucide-react';
import { useProfile } from '@/contexts/ProfileContext';
import { ProfileSelector } from './ProfileSelector';
import { useNavigate } from 'react-router-dom';

export function ProfileTabBar({ onAddProfileClick }) {
  const { profiles, activeProfile, switchProfile, loading, availableChildProfiles, selectChildAsParent } = useProfile();
  const [openTabs, setOpenTabs] = useState([]);
  const [showProfileSelector, setShowProfileSelector] = useState(false);
  const [draggingKey, setDraggingKey] = useState(null);
  const navigate = useNavigate();
  const dragKeyRef = useRef(null);

  const allAvailableProfiles = [...profiles, ...availableChildProfiles];

  const getProfileKey = (profile) => {
    return profile.is_child_profile ? profile.child_profile_id : profile.id;
  };

  // Add activeProfile to tabs when it changes (handles initial load + Profiles page navigation)
  useEffect(() => {
    if (activeProfile) {
      setOpenTabs(prev => {
        const activeKey = getProfileKey(activeProfile);
        if (prev.length === 0) return [activeProfile];
        const isInProfiles = allAvailableProfiles.some(p => getProfileKey(p) === activeKey);
        if (!isInProfiles) return prev;
        if (!prev.find(t => getProfileKey(t) === activeKey)) {
          return [...prev, activeProfile];
        }
        return prev;
      });
    }
  }, [activeProfile]);

  const activateProfile = (profile, navigateTo = null) => {
    if (profile.is_child_profile) {
      selectChildAsParent(profile);
      navigate('/Dashboard');
    } else {
      switchProfile(profile, navigateTo);
    }
  };

  const handleTabClick = (profile) => {
    const profileKey = getProfileKey(profile);
    const activeKey = activeProfile ? getProfileKey(activeProfile) : null;
    if (profileKey !== activeKey) {
      activateProfile(profile, '/Dashboard');
    }
  };

  const openProfileTab = (profile) => {
    const profileKey = getProfileKey(profile);
    if (!openTabs.find(t => getProfileKey(t) === profileKey)) {
      setOpenTabs(prev => [...prev, profile]);
    }
    activateProfile(profile, '/Dashboard');
  };

  const closeTab = (e, profile) => {
    e.stopPropagation();
    const profileKey = getProfileKey(profile);
    const remainingTabs = openTabs.filter(t => getProfileKey(t) !== profileKey);
    setOpenTabs(remainingTabs);

    const activeKey = activeProfile ? getProfileKey(activeProfile) : null;
    if (activeKey === profileKey) {
      if (remainingTabs.length > 0) {
        activateProfile(remainingTabs[remainingTabs.length - 1], '/Dashboard');
      } else {
        navigate('/profiles');
      }
    }
  };

  const handleProfileSelectorClick = () => {
    if (onAddProfileClick) {
      onAddProfileClick();
    } else {
      setShowProfileSelector(true);
    }
  };

  const handleDragStart = (e, profileKey) => {
    dragKeyRef.current = profileKey;
    setDraggingKey(profileKey);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnter = (e, targetKey) => {
    e.preventDefault();
    const fromKey = dragKeyRef.current;
    if (!fromKey || fromKey === targetKey) return;
    setOpenTabs(prev => {
      const fromIndex = prev.findIndex(t => getProfileKey(t) === fromKey);
      const toIndex = prev.findIndex(t => getProfileKey(t) === targetKey);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const updated = [...prev];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return updated;
    });
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDragEnd = () => {
    dragKeyRef.current = null;
    setDraggingKey(null);
  };

  return (
    <div className="relative -mx-4 h-[38px] px-4">
      <div className="relative flex h-full items-stretch gap-1 overflow-x-auto overflow-y-hidden scrollbar-thin">
        {loading ? (
          <div className="flex items-center gap-2 px-3 py-1 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading profiles...</span>
          </div>
        ) : profiles && profiles.length > 0 ? (
          <>
            {openTabs.map((profile) => {
              const profileKey = getProfileKey(profile);
              const activeKey = activeProfile ? getProfileKey(activeProfile) : null;
              const isActive = profileKey === activeKey;
              const isChildProfile = profile.is_child_profile;
              const isDragging = draggingKey === profileKey;

              return (
                <div
                  key={profileKey}
                  draggable
                  onDragStart={(e) => handleDragStart(e, profileKey)}
                  onDragEnter={(e) => handleDragEnter(e, profileKey)}
                  onDragOver={handleDragOver}
                  onDragEnd={handleDragEnd}
                  onClick={() => handleTabClick(profile)}
                  className={`group flex h-full items-center gap-1.5 px-3 py-1 cursor-grab active:cursor-grabbing transition-all min-w-[120px] max-w-[160px] relative flex-shrink-0 ${
                    isActive
                      ? 'bg-slate-100 text-slate-900 z-10'
                      : 'bg-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  } ${isDragging ? 'opacity-50' : 'opacity-100'}`}
                  style={{
                    borderTop: isActive ? '2px solid #cbd5e1' : '2px solid transparent',
                    borderLeft: isActive ? '2px solid #cbd5e1' : '2px solid transparent',
                    borderRight: isActive ? '2px solid #cbd5e1' : '2px solid transparent',
                    borderBottom: 'none',
                    borderTopLeftRadius: '12px',
                    borderTopRightRadius: '12px',
                    marginBottom: 0,
                    paddingBottom: '0.25rem',
                    transition: 'opacity 0.15s',
                  }}
                >
                  <span className="text-sm font-medium truncate flex-1 pointer-events-none">
                    {profile.display_name}
                  </span>
                  <button
                    onClick={(e) => closeTab(e, profile)}
                    className={`flex-shrink-0 rounded p-0.5 transition-colors ${
                      isChildProfile ? 'hover:bg-blue-200' : 'hover:bg-slate-200'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}

            <button
              onClick={handleProfileSelectorClick}
              className="flex items-center justify-center px-2.5 py-1.5 flex-shrink-0 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors"
              title="Open profile"
            >
              <Plus className="w-4 h-4" />
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2 px-3 py-1 text-sm text-slate-500">
            <span>No profiles found</span>
            {onAddProfileClick && (
              <button
                onClick={onAddProfileClick}
                className="flex items-center gap-1 px-2 py-0.5 text-xs text-blue-600 hover:text-blue-700 transition-colors"
              >
                <Plus className="w-3 h-3" />
                Add Profile
              </button>
            )}
          </div>
        )}
      </div>

      <div
        className="absolute left-0 right-0 bottom-0 h-[2px] bg-slate-300"
        style={{ zIndex: 0 }}
      />

      <ProfileSelector
        open={showProfileSelector}
        onOpenChange={setShowProfileSelector}
        onOpenChildTab={openProfileTab}
      />
    </div>
  );
}
