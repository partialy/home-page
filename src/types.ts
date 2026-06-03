export type Theme = 'light' | 'dark' | 'system';

export type BackgroundStyle = 'gradient-1' | 'gradient-2' | 'gradient-3' | 'mesh' | 'solid' | 'image';

export type WindowFrameStyle = 'mac' | 'win';

export type SearchEngine = 'bing' | 'baidu' | 'custom';

export interface AppItem {
  id: string;
  title: string;
  url: string;
  iconType: 'built-in' | 'url' | 'upload';
  iconValue: string;
  categoryId: string;
}

export interface Category {
  id: string;
  name: string;
}

export type AuthUser = {
  uuid: string;
  email: string;
  nickname: string;
  avatar: string | null;
};

export type DashboardSettings = {
  theme: Theme;
  background: BackgroundStyle;
  backgroundImageDesktopUrl: string;
  backgroundImageMobileUrl: string;
  gridSize: 'small' | 'medium' | 'large';
  showClock: boolean;
  showSearch: boolean;
  searchEngine: SearchEngine;
  customSearchUrl: string;
  proxyDownloadBaseUrl: string;
  proxyDownloadParamName: string;
  windowFrameStyle: WindowFrameStyle;
  language: 'en' | 'zh';
  showLunar: boolean;
  showSeconds: boolean;
  fontFamily: 'sans' | 'serif' | 'mono' | 'rounded';
  showWeather: boolean;
  primaryColor: string;
  city: string;
  categories: Category[];
  apps: AppItem[];
  syncEnabled: boolean;
  syncUserUuid: string | null;
  syncUserEmail: string | null;
  syncUserNickname: string | null;
  syncUserAvatar: string | null;
  defaultCategoryId: string | null;
};

export type SettingsContextType = {
  settings: DashboardSettings;
  updateSettings: (newSettings: Partial<DashboardSettings>, options?: { push?: boolean }) => void;
  isDarkMode: boolean;
  pushToCloud: (customSettings?: DashboardSettings) => Promise<boolean>;
  pullFromCloud: () => Promise<DashboardSettings | null>;
  authToken: string | null;
  isLoggedIn: boolean;
  canEditSettings: boolean;
  completeLogin: (token: string, user: AuthUser) => Promise<void>;
  refreshSession: () => Promise<boolean>;
  signOut: () => Promise<void>;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  settingsTab: 'general' | 'appearance' | 'widgets' | 'apps' | 'backup' | 'data';
  setSettingsTab: (tab: 'general' | 'appearance' | 'widgets' | 'apps' | 'backup' | 'data') => void;
  pendingAddAppCategory: string | null;
  setPendingAddAppCategory: (categoryId: string | null) => void;
  reloadSettings: () => Promise<void>;
};
