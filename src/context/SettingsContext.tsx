import React, { createContext, useContext, useEffect, useState } from 'react';
import { DashboardSettings, SettingsContextType } from '../types';

export const defaultSettings: DashboardSettings = {
  theme: 'system',
  background: 'mesh',
  backgroundImageDesktopUrl: '',
  backgroundImageMobileUrl: '',
  gridSize: 'medium',
  showClock: true,
  showSearch: true,
  searchEngine: 'bing',
  customSearchUrl: '',
  proxyDownloadBaseUrl: 'https://proxy-d.partialy.cn',
  proxyDownloadParamName: 'url',
  windowFrameStyle: 'mac',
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

function normalizeSettings(saved?: Partial<DashboardSettings> | null): DashboardSettings {
  if (!saved) return defaultSettings;

  const legacyBackgroundImageUrl = (saved as Partial<DashboardSettings> & { backgroundImageUrl?: string }).backgroundImageUrl;
  return {
    ...defaultSettings,
    ...saved,
    backgroundImageDesktopUrl: saved.backgroundImageDesktopUrl || legacyBackgroundImageUrl || '',
    backgroundImageMobileUrl: saved.backgroundImageMobileUrl || '',
  };
}

function readLocalSettings() {
  const saved = localStorage.getItem('dashboard-settings');
  if (!saved) return null;

  return normalizeSettings(JSON.parse(saved));
}

function isValidRemoteSettings(value: DashboardSettings | null): value is DashboardSettings {
  return Boolean(value && Array.isArray(value.categories) && Array.isArray(value.apps));
}

function mergeRemoteSettings(localSettings: DashboardSettings, remoteSettings: DashboardSettings): DashboardSettings {
  return {
    ...defaultSettings,
    ...remoteSettings,
    syncApiUrl: localSettings.syncApiUrl,
    syncApiKey: localSettings.syncApiKey,
    syncEnabled: localSettings.syncEnabled,
    syncUserUuid: localSettings.syncUserUuid,
    syncUserEmail: localSettings.syncUserEmail,
    syncUserNickname: localSettings.syncUserNickname,
    syncUserAvatar: localSettings.syncUserAvatar || remoteSettings.syncUserAvatar || null,
  };
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<DashboardSettings>(() => {
    try {
      return readLocalSettings() || defaultSettings;
    } catch (e) {
      console.error("Failed to parse settings from local storage:", e);
      return defaultSettings;
    }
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

  const reloadSettings = async () => {
    let localSettings = settings;
    try {
      localSettings = readLocalSettings() || settings;
    } catch (e) {
      console.error("Failed to parse settings from local storage:", e);
    }

    if (localSettings.syncEnabled && localSettings.syncUserUuid) {
      const remoteSettings = await pullFromCloud(localSettings);
      if (isValidRemoteSettings(remoteSettings)) {
        setSettings(mergeRemoteSettings(localSettings, remoteSettings));
        return;
      }
    }

    setSettings(localSettings);
  };

  // Pull on load and prefer cloud data when sync credentials exist locally.
  useEffect(() => {
    reloadSettings();
  }, []);

  // 2. Push on exit / tab inactive / unload
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (settings.syncEnabled && settings.syncUserUuid) {
          pushToCloud(settings);
        }
      } else {
        reloadSettings();
      }
    };

    const handleBeforeUnload = () => {
      if (settings.syncEnabled && settings.syncUserUuid) {
        pushToCloud(settings);
      }
    };

    const handleFocus = () => {
      reloadSettings();
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('focus', handleFocus);
    };
  }, [settings]);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'appearance' | 'widgets' | 'apps' | 'backup' | 'data'>('general');
  const [pendingAddAppCategory, setPendingAddAppCategory] = useState<string | null>(null);

  const updateSettings = (newSettings: Partial<DashboardSettings>, options: { push?: boolean } = {}) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      const shouldPush = options.push !== false
        && prev.syncEnabled
        && prev.syncUserUuid
        && updated.syncEnabled
        && updated.syncUserUuid;

      if (shouldPush) {
        pushToCloud(updated);
      }
      return updated;
    });
  };

  const resetLocalSettings = () => {
    localStorage.removeItem('dashboard-settings');
    setSettings(defaultSettings);
  };

  return (
    <SettingsContext.Provider value={{ 
      settings, 
      updateSettings, 
      resetLocalSettings,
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
