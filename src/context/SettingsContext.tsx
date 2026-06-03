import React, { createContext, useContext, useEffect, useState } from 'react';
import { AuthUser, DashboardSettings, SettingsContextType } from '../types';
import { defaultSettings } from '../config/defaultDashboardSettings';

export { defaultSettings };

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);
const AUTH_TOKEN_KEY = 'dashboard-auth-token';

function readStoredToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // Token persistence is a convenience; in-memory login still works for this tab.
  }
}

function clearStoredToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem('dashboard-settings');
  } catch {
    // Ignore storage cleanup failures.
  }
}

function normalizeSettings(saved?: Partial<DashboardSettings> | null): DashboardSettings {
  if (!saved) return { ...defaultSettings };

  const legacy = saved as Partial<DashboardSettings> & {
    backgroundImageUrl?: string;
    syncApiUrl?: string;
    syncApiKey?: string;
  };
  const { syncApiUrl: _syncApiUrl, syncApiKey: _syncApiKey, ...safeSaved } = legacy;
  return {
    ...defaultSettings,
    ...safeSaved,
    backgroundImageDesktopUrl: saved.backgroundImageDesktopUrl || legacy.backgroundImageUrl || '',
    backgroundImageMobileUrl: saved.backgroundImageMobileUrl || '',
  };
}

function isValidRemoteSettings(value: DashboardSettings | null): value is DashboardSettings {
  return Boolean(value && Array.isArray(value.categories) && Array.isArray(value.apps));
}

function withUser(settings: DashboardSettings, user: AuthUser): DashboardSettings {
  return {
    ...settings,
    syncEnabled: true,
    syncUserUuid: user.uuid,
    syncUserEmail: user.email,
    syncUserNickname: user.nickname,
    syncUserAvatar: user.avatar || settings.syncUserAvatar || null,
  };
}

function authHeaders(token: string, json = false): Record<string, string> {
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    Authorization: `Bearer ${token}`,
  };
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<DashboardSettings>(() => ({ ...defaultSettings }));
  const [authToken, setAuthToken] = useState<string | null>(() => readStoredToken());
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'appearance' | 'widgets' | 'apps' | 'backup' | 'data'>('general');
  const [pendingAddAppCategory, setPendingAddAppCategory] = useState<string | null>(null);

  const isLoggedIn = Boolean(authToken && settings.syncUserUuid);
  const canEditSettings = isLoggedIn;

  const pullRemoteSettings = async (token: string) => {
    try {
      const response = await fetch('/api/sync/pull', {
        headers: authHeaders(token),
      });
      if (!response.ok) return null;
      const data = await response.json();
      if (data.success && data.payload) {
        return normalizeSettings(data.payload);
      }
    } catch (err) {
      console.error('Failed to pull configuration from cloud:', err);
    }
    return null;
  };

  const pushSettings = async (nextSettings: DashboardSettings, token: string) => {
    try {
      const response = await fetch('/api/sync/push', {
        method: 'POST',
        headers: authHeaders(token, true),
        body: JSON.stringify({ payload: nextSettings }),
      });
      return response.ok;
    } catch (err) {
      console.error('Failed to push configuration to cloud:', err);
      return false;
    }
  };

  const completeLogin = async (token: string, user: AuthUser) => {
    writeStoredToken(token);
    setAuthToken(token);

    const remoteSettings = await pullRemoteSettings(token);
    const nextSettings = withUser(
      isValidRemoteSettings(remoteSettings) ? remoteSettings : normalizeSettings(null),
      user
    );
    setSettings(nextSettings);

    if (!isValidRemoteSettings(remoteSettings)) {
      await pushSettings(nextSettings, token);
    }
  };

  const refreshSession = async () => {
    const token = authToken || readStoredToken();
    if (!token) {
      setAuthToken(null);
      setSettings({ ...defaultSettings });
      return false;
    }

    try {
      const response = await fetch('/api/auth/session', {
        headers: authHeaders(token),
      });
      if (!response.ok) {
        clearStoredToken();
        setAuthToken(null);
        setSettings({ ...defaultSettings });
        return false;
      }

      const data = await response.json();
      if (!data.success || !data.user) {
        clearStoredToken();
        setAuthToken(null);
        setSettings({ ...defaultSettings });
        return false;
      }

      const activeToken = data.token || token;
      if (activeToken !== token) {
        writeStoredToken(activeToken);
      }
      setAuthToken(activeToken);

      const remoteSettings = await pullRemoteSettings(activeToken);
      setSettings(withUser(isValidRemoteSettings(remoteSettings) ? remoteSettings : normalizeSettings(null), data.user));
      return true;
    } catch (err) {
      console.error('Failed to refresh login session:', err);
      return false;
    }
  };

  const signOut = async () => {
    const token = authToken || readStoredToken();
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: authHeaders(token),
        });
      } catch (err) {
        console.error('Failed to sign out:', err);
      }
    }

    clearStoredToken();
    setAuthToken(null);
    setSettings({ ...defaultSettings });
  };

  const pushToCloud = async (customSettings?: DashboardSettings) => {
    const token = authToken || readStoredToken();
    if (!token) return false;
    return pushSettings(customSettings || settings, token);
  };

  const pullFromCloud = async () => {
    const token = authToken || readStoredToken();
    if (!token) return null;
    return pullRemoteSettings(token);
  };

  const reloadSettings = async () => {
    await refreshSession();
  };

  const updateSettings = (newSettings: Partial<DashboardSettings>, options: { push?: boolean } = {}) => {
    setSettings((prev) => {
      const token = authToken || readStoredToken();
      if (!token || !prev.syncUserUuid) {
        return prev;
      }

      const updated = normalizeSettings({ ...prev, ...newSettings });
      const shouldPush = options.push !== false;
      if (shouldPush) {
        void pushSettings(updated, token);
      }
      return updated;
    });
  };

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    if (settings.theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
      setIsDarkMode(systemTheme === 'dark');
    } else {
      root.classList.add(settings.theme);
      setIsDarkMode(settings.theme === 'dark');
    }

    root.classList.remove('font-sans', 'font-serif', 'font-mono', 'font-rounded');
    root.classList.add(`font-${settings.fontFamily}`);
    root.style.setProperty('--primary-hex', settings.primaryColor);
    root.style.setProperty('--primary', settings.primaryColor);
  }, [settings]);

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

  useEffect(() => {
    void refreshSession();
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void pushToCloud(settings);
        return;
      }
      void reloadSettings();
    };

    const handleBeforeUnload = () => {
      void pushToCloud(settings);
    };

    const handleFocus = () => {
      void reloadSettings();
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('focus', handleFocus);
    };
  }, [settings, authToken]);

  return (
    <SettingsContext.Provider value={{
      settings,
      updateSettings,
      isDarkMode,
      pushToCloud,
      pullFromCloud,
      authToken,
      isLoggedIn,
      canEditSettings,
      completeLogin,
      refreshSession,
      signOut,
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
