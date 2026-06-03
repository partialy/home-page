import { AppItem, Category, DashboardSettings } from '../types';

export const defaultCategories: Category[] = [
  { id: 'all', name: '全部' },
  { id: 'tools', name: '工具' },
];

export const defaultApps: AppItem[] = [
  {
    id: 'image-processing',
    title: '图片处理',
    url: 'https://webserver.partialy.cn/zipper2/index.html',
    iconType: 'built-in',
    iconValue: 'Camera',
    categoryId: 'tools',
  },
  {
    id: 'image-compression',
    title: '图片压缩',
    url: 'https://zipper.partialy.cn',
    iconType: 'built-in',
    iconValue: 'Zap',
    categoryId: 'tools',
  },
  {
    id: 'quick-transfer',
    title: '速传',
    url: 'https://landrop.partialy.cn',
    iconType: 'built-in',
    iconValue: 'Share2',
    categoryId: 'tools',
  },
];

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
  categories: defaultCategories,
  apps: defaultApps,
  syncEnabled: false,
  syncUserUuid: null,
  syncUserEmail: null,
  syncUserNickname: null,
  syncUserAvatar: null,
  defaultCategoryId: 'tools',
};
