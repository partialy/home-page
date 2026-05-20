import React, { createContext, useContext, useEffect, useState } from 'react';
import { DashboardSettings, Theme } from '../types';

interface SettingsContextType {
  settings: DashboardSettings;
  updateSettings: (newSettings: Partial<DashboardSettings>) => void;
  isDarkMode: boolean;
  pushToCloud: (customSettings?: DashboardSettings) => Promise<boolean>;
  pullFromCloud: (customSettings?: DashboardSettings) => Promise<DashboardSettings | null>;
}

const defaultSettings: DashboardSettings = {
  theme: 'system',
  background: 'mesh',
  gridSize: 'medium',
  showClock: true,
  showSearch: true,
  language: 'zh',
  showLunar: true,
  showSeconds: false,
  fontFamily: 'sans',
  showWeather: true,
  primaryColor: '#000000',
  city: 'Beijing',
  categories: [
    { id: 'all', name: '全部' },
    { id: 'work', name: '工作' },
    { id: 'social', name: '社交' },
    { id: 'entertainment', name: '娱乐' },
  ],
  apps: [
    { id: '1', title: 'GitHub', url: 'https://github.com', iconType: 'built-in', iconValue: 'Github', categoryId: 'work' },
    { id: '2', title: 'Twitter', url: 'https://twitter.com', iconType: 'built-in', iconValue: 'Twitter', categoryId: 'social' },
    { id: '3', title: 'YouTube', url: 'https://youtube.com', iconType: 'built-in', iconValue: 'Youtube', categoryId: 'entertainment' },
    { id: '4', title: 'Google', url: 'https://google.com', iconType: 'built-in', iconValue: 'Search', categoryId: 'all' },
  ],
  syncApiUrl: '',
  syncApiKey: '',
  syncEnabled: false,
  syncUserUuid: null,
  syncUserEmail: null,
  syncUserNickname: null,
  syncUserAvatar: null,
  defaultCategoryId: null,
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<DashboardSettings>(() => {
    const saved = localStorage.getItem('dashboard-settings');
    return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
  });

  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    localStorage.setItem('dashboard-settings', JSON.stringify(settings));
    
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    
    // Update Theme
    if (settings.theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
      setIsDarkMode(systemTheme === 'dark');
    } else {
      root.classList.add(settings.theme);
      setIsDarkMode(settings.theme === 'dark');
    }

    // Update Font Family
    root.classList.remove('font-sans', 'font-serif', 'font-mono', 'font-rounded');
    root.classList.add(`font-${settings.fontFamily}`);

    // Update Primary Color
    root.style.setProperty('--primary-hex', settings.primaryColor);
    // Convert hex to oklch or just use hex if tailwind supports it directly in variables
    // For simplicity with the current oklch setup, we can inject a style tag or use inline styles
    // But better to use a data attribute or just set the variable
    root.style.setProperty('--primary', settings.primaryColor);
    
    // If it's dark mode, we might want a lighter version of the primary color or just the same
    // The current CSS uses oklch(0.205 0 0) for light and oklch(0.922 0 0) for dark
    // We will override this with the hex color
  }, [settings]);

  // Listen for system theme changes
  useEffect(() => {
    if (settings.theme !== 'system') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      const root = window.document.documentElement;
      root.classList.remove('light', 'dark');
      root.classList.add(e.matches ? 'dark' : 'light');
      setIsDarkMode(e.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [settings.theme]);

  const pushToCloud = async (customSettings?: DashboardSettings) => {
    const s = customSettings || settings;
    const uuid = s.syncUserUuid;
    if (!uuid) return false;
    try {
      const apiBase = s.syncApiUrl.trim() || window.location.origin;
      const url = `${apiBase.replace(/\/+$/, "")}/api/sync/push`;
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (s.syncApiKey) {
        headers["X-API-Key"] = s.syncApiKey;
      }
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          uuid,
          payload: s
        })
      });
      return response.ok;
    } catch (err) {
      console.error("Failed to push configuration to cloud:", err);
      return false;
    }
  };

  const pullFromCloud = async (customSettings?: DashboardSettings) => {
    const s = customSettings || settings;
    const uuid = s.syncUserUuid;
    if (!uuid) return null;
    try {
      const apiBase = s.syncApiUrl.trim() || window.location.origin;
      const url = `${apiBase.replace(/\/+$/, "")}/api/sync/pull?uuid=${uuid}`;
      const headers: Record<string, string> = {};
      if (s.syncApiKey) {
        headers["X-API-Key"] = s.syncApiKey;
      }
      const response = await fetch(url, { headers });
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.payload) {
          return data.payload as DashboardSettings;
        }
      }
    } catch (err) {
      console.error("Failed to pull configuration from cloud:", err);
    }
    return null;
  };

  // 1. Pull on load (mount)
  useEffect(() => {
    const initSyncFromCloud = async () => {
      // Need to retrieve settings from localStorage first to check credentials
      const saved = localStorage.getItem('dashboard-settings');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.syncEnabled && parsed.syncUserUuid) {
            const remoteSettings = await pullFromCloud(parsed);
            if (remoteSettings && Array.isArray(remoteSettings.categories) && Array.isArray(remoteSettings.apps)) {
              setSettings({
                ...remoteSettings,
                syncApiUrl: parsed.syncApiUrl,
                syncApiKey: parsed.syncApiKey,
                syncEnabled: parsed.syncEnabled,
                syncUserUuid: parsed.syncUserUuid,
                syncUserEmail: parsed.syncUserEmail,
                syncUserNickname: parsed.syncUserNickname,
                syncUserAvatar: parsed.syncUserAvatar || null,
              });
            }
          }
        } catch (e) {
          console.error("Failed to parse settings or pull from cloud on initial load:", e);
        }
      }
    };
    initSyncFromCloud();
  }, []);

  // 2. Push on exit / tab inactive / unload
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (settings.syncEnabled && settings.syncUserUuid) {
          pushToCloud(settings);
        }
      }
    };

    const handleBeforeUnload = () => {
      if (settings.syncEnabled && settings.syncUserUuid) {
        pushToCloud(settings);
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [settings]);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'appearance' | 'widgets' | 'apps' | 'backup'>('general');
  const [pendingAddAppCategory, setPendingAddAppCategory] = useState<string | null>(null);

  const reloadSettings = async () => {
    const saved = localStorage.getItem('dashboard-settings');
    let currentSettings = settings;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        currentSettings = { ...defaultSettings, ...parsed };
      } catch (e) {
        console.error("Failed to parse settings from local storage:", e);
      }
    }
    
    // If cloud sync is active, attempt to pull latest from cloud
    if (currentSettings.syncEnabled && currentSettings.syncUserUuid) {
      const remoteSettings = await pullFromCloud(currentSettings);
      if (remoteSettings && Array.isArray(remoteSettings.categories) && Array.isArray(remoteSettings.apps)) {
        currentSettings = {
          ...currentSettings,
          ...remoteSettings,
          syncApiUrl: currentSettings.syncApiUrl,
          syncApiKey: currentSettings.syncApiKey,
          syncEnabled: currentSettings.syncEnabled,
          syncUserUuid: currentSettings.syncUserUuid,
          syncUserEmail: currentSettings.syncUserEmail,
          syncUserNickname: currentSettings.syncUserNickname,
          syncUserAvatar: currentSettings.syncUserAvatar,
        };
      }
    }
    setSettings(currentSettings);
  };

  const updateSettings = (newSettings: Partial<DashboardSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      // Push changes eagerly if sync is active and sync has user log in
      if (updated.syncEnabled && updated.syncUserUuid) {
        pushToCloud(updated);
      }
      return updated;
    });
  };

  return (
    <SettingsContext.Provider value={{ 
      settings, 
      updateSettings, 
      isDarkMode, 
      pushToCloud, 
      pullFromCloud,
      isSettingsOpen,
      setIsSettingsOpen,
      settingsTab,
      setSettingsTab,
      pendingAddAppCategory,
      setPendingAddAppCategory,
      reloadSettings
    }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
