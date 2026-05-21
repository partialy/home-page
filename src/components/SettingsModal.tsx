import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as Icons from 'lucide-react';
import { Settings, Monitor, Moon, Sun, LayoutGrid, Image as ImageIcon, Languages, Clock as ClockIcon, Search as SearchIcon, Palette, Smartphone, Cloud, Plus, Trash2, Edit2, Link as LinkIcon, Upload, Globe, Box, Github, Twitter, Youtube, Facebook, Instagram, Linkedin, Mail, Code, Terminal, Cpu, Database, Layers, Briefcase, GraduationCap, Book, PenTool, Camera, Music, Video, Play, Gamepad2, ShoppingCart, CreditCard, Wallet, Home, Map, Navigation, Compass, Anchor, Rocket, Zap, Flame, Heart, Star, Smile, User, Users, MessageSquare, Bell, Calendar, Shield, Lock, Key, ExternalLink, Download, Share2, AlertTriangle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { AppFormDialog } from './AppFormDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { translations } from '../lib/translations';
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AppItem, Category } from '../types';

type TabType = 'general' | 'appearance' | 'widgets' | 'apps' | 'backup' | 'data';
type BackgroundTarget = 'desktop' | 'mobile';
type DataAction = 'local' | 'cloud' | 'all';

const BUILT_IN_ICONS = [
  'Github', 'Twitter', 'Youtube', 'Facebook', 'Instagram', 'Linkedin', 'Mail', 'Globe', 'Code', 'Terminal', 
  'Cpu', 'Database', 'LayoutGrid', 'Layers', 'Box', 'Briefcase', 'GraduationCap', 'Book', 'PenTool', 'Camera', 
  'Music', 'Video', 'Play', 'Gamepad2', 'ShoppingCart', 'CreditCard', 'Wallet', 'Home', 'Map', 'Navigation', 
  'Compass', 'Anchor', 'Rocket', 'Zap', 'Flame', 'Heart', 'Star', 'Smile', 'User', 'Users', 'MessageSquare', 
  'Bell', 'Calendar', 'Clock', 'Search', 'Settings', 'Shield', 'Lock', 'Key', 'ExternalLink', 'Download', 'Share2'
];

export function SettingsModal() {
  const { 
    settings, 
    updateSettings, 
    resetLocalSettings,
    pushToCloud, 
    pullFromCloud,
    isSettingsOpen,
    setIsSettingsOpen,
    settingsTab: activeTab,
    setSettingsTab: setActiveTab,
    pendingAddAppCategory,
    setPendingAddAppCategory
  } = useSettings();

  const [editingApp, setEditingApp] = useState<AppItem | null>(null);
  const [isAppFormOpen, setIsAppFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'app' | 'category', id: string } | null>(null);
  const desktopBackgroundInputRef = useRef<HTMLInputElement>(null);
  const mobileBackgroundInputRef = useRef<HTMLInputElement>(null);
  const configFileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [backgroundUploadStatus, setBackgroundUploadStatus] = useState<{ type: 'success' | 'error' | 'loading'; message: string } | null>(null);
  const [confirmDataAction, setConfirmDataAction] = useState<DataAction | null>(null);
  const [dataActionStatus, setDataActionStatus] = useState<{ type: 'success' | 'error' | 'loading'; message: string } | null>(null);
  const t = translations[settings.language];
  const isLoggedIn = Boolean(settings.syncUserUuid);

  // Cloud Sync state variables
  const [syncEmail, setSyncEmail] = useState('');
  const [syncPassword, setSyncPassword] = useState('');
  const [syncNickname, setSyncNickname] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error' | 'loading'>('idle');
  const [connectionMessage, setConnectionMessage] = useState('');

  const [authStatus, setAuthStatus] = useState<'idle' | 'success' | 'error' | 'loading'>('idle');
  const [authMessage, setAuthMessage] = useState('');

  const [manualSyncStatus, setManualSyncStatus] = useState<'idle' | 'success' | 'error' | 'loading'>('idle');
  const [manualSyncMessage, setManualSyncMessage] = useState('');

  const handleTestConnection = async () => {
    setConnectionStatus('loading');
    setConnectionMessage(settings.language === 'zh' ? '正在连接检测 health 接口...' : 'Checking connection status...');
    try {
      const apiBase = settings.syncApiUrl.trim() || window.location.origin;
      const url = `${apiBase.replace(/\/+$/, "")}/api/health`;
      const headers: Record<string, string> = {};
      if (settings.syncApiKey) {
        headers['X-API-Key'] = settings.syncApiKey;
      }
      
      const res = await fetch(url, { headers, method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'ok') {
          setConnectionStatus('success');
          setConnectionMessage(settings.language === 'zh' ? '连接成功！服务器健康检测通畅。' : 'Connected successfully! Backend is healthy.');
        } else {
          setConnectionStatus('error');
          setConnectionMessage(settings.language === 'zh' ? '服务器未返回预期状态。' : 'Server is up but returned invalid status.');
        }
      } else {
        const errorData = await res.json().catch(() => ({}));
        setConnectionStatus('error');
        setConnectionMessage(errorData.error || `HTTP ${res.status}`);
      }
    } catch (e: any) {
      setConnectionStatus('error');
      setConnectionMessage(settings.language === 'zh' ? `连接失败: ${e.message}` : `Connection failed: ${e.message}`);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncEmail || !syncPassword || (authMode === 'register' && !syncNickname)) {
      setAuthStatus('error');
      setAuthMessage(settings.language === 'zh' ? '请填写所有必填字段。' : 'Please fill in all fields.');
      return;
    }
    
    setAuthStatus('loading');
    setAuthMessage(settings.language === 'zh' ? '正在提交...' : 'Submitting...');
    
    try {
      const apiBase = settings.syncApiUrl.trim() || window.location.origin;
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const url = `${apiBase.replace(/\/+$/, "")}${endpoint}`;
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (settings.syncApiKey) {
        headers['X-API-Key'] = settings.syncApiKey;
      }
      
      const body = {
        email: syncEmail,
        password: syncPassword,
        nickname: authMode === 'register' ? syncNickname : undefined,
      };
      
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      
      const data = await res.json();
      if (res.ok && data.success) {
        setAuthStatus('success');
        setAuthMessage(settings.language === 'zh' ? '认证成功！自动同步已开启。' : 'Authenticated successfully! Cloud sync activated.');
        
        const authenticatedSettings = {
          ...settings,
          syncUserUuid: data.user.uuid,
          syncUserEmail: data.user.email,
          syncUserNickname: data.user.nickname,
          syncEnabled: true,
        };
        const remote = await pullFromCloud(authenticatedSettings);
        if (remote && Array.isArray(remote.categories) && Array.isArray(remote.apps)) {
          updateSettings({
            ...remote,
            syncApiUrl: settings.syncApiUrl,
            syncApiKey: settings.syncApiKey,
            syncUserUuid: data.user.uuid,
            syncUserEmail: data.user.email,
            syncUserNickname: data.user.nickname,
            syncEnabled: true,
          }, { push: false });
        } else {
          updateSettings(authenticatedSettings, { push: false });
        }
        
        // Reset fields
        setSyncPassword('');
        setSyncEmail('');
        setSyncNickname('');
      } else {
        setAuthStatus('error');
        setAuthMessage(data.error || (settings.language === 'zh' ? '验证失败，请确认用户名或密码。' : 'Request failed'));
      }
    } catch (e: any) {
      setAuthStatus('error');
      setAuthMessage(settings.language === 'zh' ? `请求错误: ${e.message}` : `Request failed: ${e.message}`);
    }
  };

  const handleManualPush = async () => {
    setManualSyncStatus('loading');
    setManualSyncMessage(settings.language === 'zh' ? '正在推送本地配置到云端...' : 'Pushing backup to cloud...');
    const result = await pushToCloud(settings);
    if (result) {
      setManualSyncStatus('success');
      setManualSyncMessage(settings.language === 'zh' ? '配置推送成功！云端数据已刷新覆盖。' : 'Successfully pushed configuration to cloud!');
      setTimeout(() => setManualSyncStatus('idle'), 4000);
    } else {
      setManualSyncStatus('error');
      setManualSyncMessage(settings.language === 'zh' ? '推送失败：网络异常或鉴权无效。' : 'Failed to push configuration to cloud.');
      setTimeout(() => setManualSyncStatus('idle'), 4000);
    }
  };

  const handleManualPull = async () => {
    setManualSyncStatus('loading');
    setManualSyncMessage(settings.language === 'zh' ? '正在从云端拉取配置...' : 'Pulling backup from cloud...');
    const remote = await pullFromCloud(settings);
    if (remote && Array.isArray(remote.categories) && Array.isArray(remote.apps)) {
      updateSettings({
        ...remote,
        syncApiUrl: settings.syncApiUrl,
        syncApiKey: settings.syncApiKey,
        syncEnabled: settings.syncEnabled,
        syncUserUuid: settings.syncUserUuid,
        syncUserEmail: settings.syncUserEmail,
        syncUserNickname: settings.syncUserNickname,
      }, { push: false });
      setManualSyncStatus('success');
      setManualSyncMessage(settings.language === 'zh' ? '配置下载同步成功！本地已全新覆盖。' : 'Successfully pulled configuration from cloud!');
      setTimeout(() => setManualSyncStatus('idle'), 4000);
    } else {
      setManualSyncStatus('error');
      setManualSyncMessage(settings.language === 'zh' ? '下载同步失败：云端可能没有配置，或连接超时。' : 'Failed to fetch cloud backup.');
      setTimeout(() => setManualSyncStatus('idle'), 4000);
    }
  };

  const handleSignOut = () => {
    updateSettings({
      syncUserUuid: null,
      syncUserEmail: null,
      syncUserNickname: null,
      syncEnabled: false,
    });
    setAuthStatus('idle');
    setAuthMessage('');
  };

  const tabs = [
    { id: 'general', label: t.general, icon: Settings },
    { id: 'appearance', label: t.appearance, icon: Palette },
    { id: 'widgets', label: t.widgets, icon: LayoutGrid },
    { id: 'apps', label: t.appsAndCategories, icon: Smartphone },
    { id: 'backup', label: t.backupSync, icon: Cloud },
    { id: 'data', label: settings.language === 'zh' ? '数据管理' : 'Data', icon: Database },
  ] as const;

  const handleAddCategory = () => {
    const newCategory: Category = { id: Date.now().toString(), name: 'New Category' };
    updateSettings({ categories: [...settings.categories, newCategory] });
  };

  const handleDeleteCategory = (id: string) => {
    if (id === 'all') return;
    updateSettings({
      categories: settings.categories.filter(c => c.id !== id),
      apps: settings.apps.map(a => a.categoryId === id ? { ...a, categoryId: 'all' } : a),
      defaultCategoryId: settings.defaultCategoryId === id ? null : settings.defaultCategoryId
    });
    setConfirmDelete(null);
  };

  const handleDeleteApp = (id: string) => {
    updateSettings({ apps: settings.apps.filter(a => a.id !== id) });
    setConfirmDelete(null);
  };

  const handleMoveApp = (id: string, direction: 'up' | 'down') => {
    const currentIndex = settings.apps.findIndex(app => app.id === id);
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= settings.apps.length) return;

    const nextApps = [...settings.apps];
    const [movedApp] = nextApps.splice(currentIndex, 1);
    nextApps.splice(targetIndex, 0, movedApp);
    updateSettings({ apps: nextApps });
  };

  const handleSaveApp = (app: AppItem) => {
    const exists = settings.apps.some(a => a.id === app.id);
    if (exists) {
      updateSettings({
        apps: settings.apps.map(a => a.id === app.id ? app : a)
      });
    } else {
      updateSettings({
        apps: [...settings.apps, app]
      });
    }
  };

  const handleExportConfig = () => {
    try {
      const dataStr = JSON.stringify(settings, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dashboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      setImportStatus({
        type: 'success',
        message: t.exportSuccess
      });
      setTimeout(() => setImportStatus(null), 4000);
    } catch (e) {
      setImportStatus({
        type: 'error',
        message: 'Export failed'
      });
    }
  };

  const handleImportConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }
        
        if (!Array.isArray(parsed.categories) || !Array.isArray(parsed.apps)) {
          throw new Error('Missing categories or apps keys');
        }

        updateSettings(parsed);
        
        setImportStatus({
          type: 'success',
          message: t.importSuccess
        });
        setTimeout(() => setImportStatus(null), 4000);
      } catch (err) {
        setImportStatus({
          type: 'error',
          message: t.fileFormatError
        });
        setTimeout(() => setImportStatus(null), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const uploadBackgroundImage = async (file: File, target: BackgroundTarget) => {
    if (!settings.syncUserUuid) {
      setBackgroundUploadStatus({
        type: 'error',
        message: settings.language === 'zh' ? '请先登录后再上传背景图片。' : 'Please sign in before uploading background images.',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setBackgroundUploadStatus({
        type: 'error',
        message: settings.language === 'zh' ? '背景图片不能超过 5MB。' : 'Background image must be less than 5MB.',
      });
      return;
    }

    setBackgroundUploadStatus({
      type: 'loading',
      message: settings.language === 'zh' ? '正在上传背景图片...' : 'Uploading background image...',
    });

    try {
      const apiBase = settings.syncApiUrl.trim() || window.location.origin;
      const endpoint = `${apiBase.replace(/\/+$/, '')}/api/upload/background`;
      const headers: Record<string, string> = {
        'X-User-UUID': settings.syncUserUuid,
      };
      if (settings.syncApiKey) headers['X-API-Key'] = settings.syncApiKey;

      const formData = new FormData();
      formData.append('background', file);
      const res = await fetch(endpoint, { method: 'POST', headers, body: formData });
      const data = await res.json();

      if (res.ok && data.success && data.url) {
        updateSettings({
          background: 'image',
          ...(target === 'desktop'
            ? { backgroundImageDesktopUrl: data.url }
            : { backgroundImageMobileUrl: data.url }),
        });
        setBackgroundUploadStatus({
          type: 'success',
          message: target === 'desktop'
            ? (settings.language === 'zh' ? 'PC 背景图片已上传。' : 'Desktop background uploaded.')
            : (settings.language === 'zh' ? '手机背景图片已上传。' : 'Mobile background uploaded.'),
        });
        setTimeout(() => setBackgroundUploadStatus(null), 3000);
      } else {
        setBackgroundUploadStatus({
          type: 'error',
          message: data.error || (settings.language === 'zh' ? '上传失败，请重试。' : 'Upload failed, please retry.'),
        });
      }
    } catch (err: any) {
      setBackgroundUploadStatus({
        type: 'error',
        message: settings.language === 'zh' ? `网络错误: ${err.message}` : `Network error: ${err.message}`,
      });
    }
  };

  const handleBackgroundImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: BackgroundTarget) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setBackgroundUploadStatus({
        type: 'error',
        message: settings.language === 'zh' ? '请选择图片文件。' : 'Please select an image file.',
      });
      e.target.value = '';
      return;
    }

    uploadBackgroundImage(file, target);
    e.target.value = '';
  };

  const clearLoginState = () => {
    updateSettings({
      syncEnabled: false,
      syncUserUuid: null,
      syncUserEmail: null,
      syncUserNickname: null,
      syncUserAvatar: null,
    }, { push: false });
  };

  const deleteCloudData = async () => {
    if (!settings.syncUserUuid) {
      throw new Error(settings.language === 'zh' ? '请先登录后再删除云端数据。' : 'Please sign in before deleting cloud data.');
    }

    const apiBase = settings.syncApiUrl.trim() || window.location.origin;
    const url = `${apiBase.replace(/\/+$/, '')}/api/sync/cloud?uuid=${encodeURIComponent(settings.syncUserUuid)}`;
    const headers: Record<string, string> = {
      'X-User-UUID': settings.syncUserUuid,
    };
    if (settings.syncApiKey) headers['X-API-Key'] = settings.syncApiKey;

    const res = await fetch(url, { method: 'DELETE', headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || (settings.language === 'zh' ? '删除云端数据失败。' : 'Failed to delete cloud data.'));
    }
  };

  const runDataAction = async (action: DataAction) => {
    setDataActionStatus({
      type: 'loading',
      message: settings.language === 'zh' ? '正在处理数据...' : 'Processing data...',
    });

    try {
      if (action === 'local') {
        resetLocalSettings();
      }

      if (action === 'cloud') {
        await deleteCloudData();
        clearLoginState();
      }

      if (action === 'all') {
        await deleteCloudData();
        resetLocalSettings();
      }

      setConfirmDataAction(null);
      setDataActionStatus({
        type: 'success',
        message: settings.language === 'zh' ? '数据操作已完成。' : 'Data action completed.',
      });
      setTimeout(() => setDataActionStatus(null), 4000);
    } catch (err) {
      setDataActionStatus({
        type: 'error',
        message: err instanceof Error ? err.message : (settings.language === 'zh' ? '数据操作失败。' : 'Data action failed.'),
      });
    }
  };

  return (
    <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
      <DialogTrigger 
        render={
          <motion.button 
            whileHover={{ scale: 1.1, rotate: -5 }}
            whileTap={{ scale: 0.9 }}
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "h-12 w-12 rounded-full glass glass-hover cursor-pointer")}
          >
            <Settings className="h-6 w-6 text-foreground/80" />
          </motion.button>
        }
      />
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[960px] lg:max-w-[1040px] h-[min(90dvh,720px)] p-0 overflow-hidden glass-panel border-none bg-background/80 dark:bg-background/80 flex flex-col md:flex-row">
        
        {/* Sidebar Tabs */}
        <div className="w-full md:w-[220px] border-b md:border-b-0 md:border-r border-foreground/10 bg-foreground/5 p-3 md:pt-10 md:p-4 flex flex-col gap-2 shrink-0">
          <div className="px-2 md:mb-4">
            <h2 className="text-lg font-bold tracking-tight">{t.settings}</h2>
          </div>
          <div className="flex md:flex-col gap-2 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={cn(
                  "flex items-center justify-center md:justify-start gap-2 md:gap-3 px-3 py-2 rounded-lg text-xs md:text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0",
                  activeTab === tab.id 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-foreground/60 hover:bg-foreground/10 hover:text-foreground"
                )}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 md:pt-10 md:p-7 overflow-y-auto flex-1 no-scrollbar">
            
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Languages className="w-4 h-4" /> {t.language}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant={settings.language === 'zh' ? 'default' : 'outline'}
                      className={cn("text-xs transition-transform hover:scale-105", settings.language !== 'zh' ? 'bg-background/40 hover:bg-background/60' : '')}
                      onClick={() => updateSettings({ language: 'zh' })}
                    >
                      中文
                    </Button>
                    <Button
                      variant={settings.language === 'en' ? 'default' : 'outline'}
                      className={cn("text-xs transition-transform hover:scale-105", settings.language !== 'en' ? 'bg-background/40 hover:bg-background/60' : '')}
                      onClick={() => updateSettings({ language: 'en' })}
                    >
                      English
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <SearchIcon className="w-4 h-4" /> {t.showSearch}
                  </Label>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5">
                    <span className="text-xs text-foreground/60">{t.showSearch}</span>
                    <Switch
                      checked={settings.showSearch}
                      onCheckedChange={(checked) => updateSettings({ showSearch: checked })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    {settings.language === 'zh' ? '网页搜索设置' : 'Web Search Settings'}
                  </Label>
                  <div className="space-y-3 p-3 rounded-lg bg-foreground/5">
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        { id: 'bing', label: 'Bing' },
                        { id: 'baidu', label: settings.language === 'zh' ? '百度' : 'Baidu' },
                        { id: 'custom', label: settings.language === 'zh' ? '自定义' : 'Custom' },
                      ] as const).map((engine) => (
                        <Button
                          key={engine.id}
                          variant={settings.searchEngine === engine.id ? 'default' : 'outline'}
                          className={cn("h-9 text-xs", settings.searchEngine !== engine.id ? 'bg-background/40 hover:bg-background/60' : '')}
                          onClick={() => updateSettings({ searchEngine: engine.id })}
                        >
                          {engine.label}
                        </Button>
                      ))}
                    </div>

                    {settings.searchEngine === 'custom' && (
                      <div className="space-y-1.5">
                        <Label htmlFor="custom-search-url" className="text-xs text-foreground/60">
                          {settings.language === 'zh' ? '自定义搜索 URL' : 'Custom Search URL'}
                        </Label>
                        <Input
                          id="custom-search-url"
                          value={settings.customSearchUrl}
                          onChange={(e) => updateSettings({ customSearchUrl: e.target.value })}
                          className="h-8 text-xs bg-background/50 border-foreground/10"
                          placeholder="https://example.com/search?q={query}"
                        />
                        <p className="text-[10px] text-foreground/45 leading-relaxed">
                          {settings.language === 'zh'
                            ? '可使用 {query} 作为关键词占位符；不填写占位符时会自动追加 q 参数。'
                            : 'Use {query} as the keyword placeholder, or omit it to append a q parameter automatically.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Download className="w-4 h-4" /> {settings.language === 'zh' ? '代理下载设置' : 'Proxy Download'}
                  </Label>
                  <div className="space-y-3 p-3 rounded-lg bg-foreground/5">
                    <div className="space-y-1.5">
                      <Label htmlFor="proxy-download-base-url" className="text-xs text-foreground/60">
                        {settings.language === 'zh' ? 'Base 地址' : 'Base URL'}
                      </Label>
                      <Input
                        id="proxy-download-base-url"
                        value={settings.proxyDownloadBaseUrl}
                        onChange={(e) => updateSettings({ proxyDownloadBaseUrl: e.target.value })}
                        className="h-8 text-xs bg-background/50 border-foreground/10"
                        placeholder="https://proxy-d.partialy.cn"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="proxy-download-param-name" className="text-xs text-foreground/60">
                        {settings.language === 'zh' ? '参数字段' : 'Parameter Name'}
                      </Label>
                      <Input
                        id="proxy-download-param-name"
                        value={settings.proxyDownloadParamName}
                        onChange={(e) => updateSettings({ proxyDownloadParamName: e.target.value })}
                        className="h-8 text-xs bg-background/50 border-foreground/10"
                        placeholder="url"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Monitor className="w-4 h-4" /> {t.theme}
                  </Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['light', 'dark', 'system'] as const).map((theme) => (
                      <Button
                        key={theme}
                        variant={settings.theme === theme ? 'default' : 'outline'}
                        className={cn("text-xs capitalize transition-transform hover:scale-105", settings.theme !== theme ? 'bg-background/40 hover:bg-background/60' : '')}
                        onClick={() => updateSettings({ theme })}
                      >
                        {t[theme as keyof typeof t]}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <ImageIcon className="w-4 h-4" /> {t.background}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['gradient-1', 'gradient-2', 'gradient-3', 'mesh', 'solid', 'image'] as const).map((bg) => {
                      const imagePreviewUrl = settings.backgroundImageDesktopUrl || settings.backgroundImageMobileUrl;
                      const getPreviewClass = (style: string) => {
                        switch (style) {
                          case 'gradient-1': return 'bg-gradient-to-br from-blue-400 via-purple-400 to-pink-400';
                          case 'gradient-2': return 'bg-gradient-to-tr from-emerald-400 via-teal-400 to-cyan-400';
                          case 'gradient-3': return 'bg-gradient-to-bl from-orange-400 via-rose-400 to-purple-400';
                          case 'mesh': return 'bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-400 via-slate-400 to-cyan-400';
                          case 'solid': return 'bg-foreground/20';
                          case 'image': return imagePreviewUrl ? '' : 'bg-foreground/10';
                          default: return 'bg-foreground/10';
                        }
                      };

                      return (
                        <Button
                          key={bg}
                          variant={settings.background === bg ? 'default' : 'outline'}
                          className={cn(
                            "text-xs capitalize h-auto py-2.5 flex flex-col gap-2 items-center justify-center cursor-pointer",
                            settings.background !== bg ? 'bg-background/40 hover:bg-background/60' : ''
                          )}
                          onClick={() => {
                            if (bg === 'image' && !imagePreviewUrl) {
                              setBackgroundUploadStatus({
                                type: 'error',
                                message: settings.language === 'zh' ? '请先上传 PC 或手机背景图片。' : 'Upload a desktop or mobile background image first.',
                              });
                              return;
                            }
                            updateSettings({ background: bg });
                          }}
                        >
                          <div
                            className={cn("w-12 h-3 rounded-full shadow-inner bg-cover bg-center", getPreviewClass(bg))}
                            style={bg === 'image' && imagePreviewUrl ? { backgroundImage: `url(${imagePreviewUrl})` } : undefined}
                          />
                          <div className="flex flex-col items-center">
                            <span>
                              {bg.includes('gradient') ? t.gradient : bg === 'image' ? (settings.language === 'zh' ? '图片' : 'Image') : t[bg as keyof typeof t] || bg}
                              {bg.includes('gradient') && ` ${bg.split('-')[1]}`}
                            </span>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                  <div className="space-y-3 rounded-xl bg-foreground/5 p-3">
                    {!isLoggedIn && (
                      <div className="flex items-center gap-2 rounded-lg border border-foreground/10 bg-background/40 px-3 py-2 text-[11px] text-foreground/55">
                        <Lock className="w-3.5 h-3.5" />
                        <span>{settings.language === 'zh' ? '登录后才可以上传背景图片。' : 'Sign in to upload background images.'}</span>
                      </div>
                    )}
                    {backgroundUploadStatus && (
                      <div className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px]",
                        backgroundUploadStatus.type === 'success' && "border-emerald-500/20 bg-emerald-500/10 text-emerald-500",
                        backgroundUploadStatus.type === 'error' && "border-destructive/20 bg-destructive/10 text-destructive",
                        backgroundUploadStatus.type === 'loading' && "border-foreground/10 bg-background/40 text-foreground/65"
                      )}>
                        {backgroundUploadStatus.type === 'loading' ? <Icons.Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                        <span>{backgroundUploadStatus.message}</span>
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!isLoggedIn || backgroundUploadStatus?.type === 'loading'}
                      onClick={() => desktopBackgroundInputRef.current?.click()}
                      className="gap-2 text-xs bg-background/40 hover:bg-background/60 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {settings.language === 'zh' ? '上传背景图片' : 'Upload background image'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!isLoggedIn || backgroundUploadStatus?.type === 'loading'}
                      onClick={() => mobileBackgroundInputRef.current?.click()}
                      className="gap-2 text-xs bg-background/40 hover:bg-background/60 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      {settings.language === 'zh' ? '上传手机背景' : 'Upload mobile'}
                    </Button>
                    {settings.backgroundImageDesktopUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => updateSettings({ backgroundImageDesktopUrl: '', background: settings.backgroundImageMobileUrl ? settings.background : 'mesh' })}
                        className="text-xs bg-background/40 hover:bg-background/60 cursor-pointer"
                      >
                        {settings.language === 'zh' ? '清除图片' : 'Clear image'}
                      </Button>
                    )}
                    {settings.backgroundImageMobileUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => updateSettings({ backgroundImageMobileUrl: '', background: settings.backgroundImageDesktopUrl ? settings.background : 'mesh' })}
                        className="text-xs bg-background/40 hover:bg-background/60 cursor-pointer"
                      >
                        {settings.language === 'zh' ? '清除手机背景' : 'Clear mobile'}
                      </Button>
                    )}
                    <input
                      ref={desktopBackgroundInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleBackgroundImageUpload(e, 'desktop')}
                    />
                    <input
                      ref={mobileBackgroundInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleBackgroundImageUpload(e, 'mobile')}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Smartphone className="w-4 h-4" /> {t.iconSize}
                  </Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['small', 'medium', 'large'] as const).map((size) => (
                      <Button
                        key={size}
                        variant={settings.gridSize === size ? 'default' : 'outline'}
                        className={cn("text-xs capitalize h-9", settings.gridSize !== size ? 'bg-background/40 hover:bg-background/60' : '')}
                        onClick={() => updateSettings({ gridSize: size })}
                      >
                        {t[size as keyof typeof t]}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Monitor className="w-4 h-4" />
                    {settings.language === 'zh' ? '内置窗口风格' : 'Embedded Window Style'}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['mac', 'win'] as const).map((style) => (
                      <Button
                        key={style}
                        variant={settings.windowFrameStyle === style ? 'default' : 'outline'}
                        className={cn("text-xs h-9 uppercase", settings.windowFrameStyle !== style ? 'bg-background/40 hover:bg-background/60' : '')}
                        onClick={() => updateSettings({ windowFrameStyle: style })}
                      >
                        {style === 'mac' ? 'Mac' : 'Win'}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Palette className="w-4 h-4" /> {t.themeColor}
                  </Label>
                  <div className="grid grid-cols-6 gap-2">
                    {[
                      '#FFB7B2', '#FFDAC1', '#E2F0CB', '#B5EAD7', '#C7CEEA', '#FF9AA2',
                      '#B2E2F2', '#D4F0F0', '#CCE2CB', '#E7E8D1', '#F1D1D1', '#000000'
                    ].map((color) => (
                      <button
                        key={color}
                        onClick={() => updateSettings({ primaryColor: color })}
                        className={cn(
                          "w-full aspect-square rounded-full border-2 transition-all hover:scale-110 cursor-pointer",
                          settings.primaryColor === color ? "border-primary scale-110 shadow-md" : "border-transparent"
                        )}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <Label className="text-xs text-foreground/60">{t.customColor}</Label>
                    <input 
                      type="color" 
                      value={settings.primaryColor}
                      onChange={(e) => updateSettings({ primaryColor: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer border-none bg-transparent"
                    />
                    <span className="text-[10px] font-mono text-foreground/40 uppercase">{settings.primaryColor}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <span className="font-serif">A</span> {t.fontFamily}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['sans', 'serif', 'mono', 'rounded'] as const).map((font) => (
                      <Button
                        key={font}
                        variant={settings.fontFamily === font ? 'default' : 'outline'}
                        className={cn(
                          "text-xs",
                          font === 'sans' && "font-sans",
                          font === 'serif' && "font-serif",
                          font === 'mono' && "font-mono",
                          font === 'rounded' && "font-rounded",
                          settings.fontFamily !== font ? 'bg-background/40 hover:bg-background/60' : ''
                        )}
                        onClick={() => updateSettings({ fontFamily: font })}
                      >
                        {t[`font${font.charAt(0).toUpperCase() + font.slice(1)}` as keyof typeof t] || font}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'widgets' && (
              <div className="space-y-6">
                <div className="space-y-4 p-4 rounded-xl bg-foreground/5">
                  <div className="flex items-center gap-2 mb-2">
                    <ClockIcon className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold">{t.showClock}</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-foreground/60">{t.showClock}</Label>
                      <Switch
                        checked={settings.showClock}
                        onCheckedChange={(checked) => updateSettings({ showClock: checked })}
                      />
                    </div>
                    {settings.showClock && (
                      <>
                        <div className="flex items-center justify-between pl-4 border-l-2 border-primary/30">
                          <Label className="text-xs text-foreground/60">{t.showSeconds}</Label>
                          <Switch
                            checked={settings.showSeconds}
                            onCheckedChange={(checked) => updateSettings({ showSeconds: checked })}
                          />
                        </div>
                        {settings.language === 'zh' && (
                          <div className="flex items-center justify-between pl-4 border-l-2 border-primary/30">
                            <Label className="text-xs text-foreground/60">{t.showLunar}</Label>
                            <Switch
                              checked={settings.showLunar}
                              onCheckedChange={(checked) => updateSettings({ showLunar: checked })}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-4 p-4 rounded-xl bg-foreground/5">
                  <div className="flex items-center gap-2 mb-2">
                    <Cloud className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold">{t.weatherSettings}</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-foreground/60">{t.showWeather}</Label>
                      <Switch
                        checked={settings.showWeather}
                        onCheckedChange={(checked) => updateSettings({ showWeather: checked })}
                      />
                    </div>
                    {settings.showWeather && (
                      <div className="space-y-2 pl-4 border-l-2 border-primary/30">
                        <Label className="text-[10px] uppercase tracking-wider text-foreground/40 font-bold">{t.city}</Label>
                        <Input 
                          value={settings.city}
                          onChange={(e) => updateSettings({ city: e.target.value })}
                          className="h-8 text-xs bg-background/40 border-none focus-visible:ring-1 focus-visible:ring-primary/50"
                          placeholder="e.g. Beijing, New York..."
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'apps' && (
              <div className="space-y-8">
                {/* Category Management */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-bold flex items-center gap-2">
                      <LayoutGrid className="w-4 h-4" /> {t.manageCategories}
                    </Label>
                    <Button size="xs" onClick={handleAddCategory} className="h-7 gap-1">
                      <Plus className="w-3 h-3" /> {t.addCategory}
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {settings.categories.map((category) => (
                      <div key={category.id} className="flex items-center gap-2 p-2 rounded-lg bg-foreground/5 group">
                        <Input 
                          value={category.name}
                          disabled={category.id === 'all'}
                          onChange={(e) => {
                            const newCategories = settings.categories.map(c => c.id === category.id ? { ...c, name: e.target.value } : c);
                            updateSettings({ categories: newCategories });
                          }}
                          className="h-8 text-xs bg-transparent border-none focus-visible:ring-1 focus-visible:ring-primary/30"
                        />
                        {category.id !== 'all' && (
                          <Button 
                            variant="ghost" 
                            size="icon-xs" 
                            onClick={() => setConfirmDelete({ type: 'category', id: category.id })}
                            className="opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Default Category Selection */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-foreground/5 border border-foreground/5 mt-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="default-category-selector" className="text-xs font-bold text-foreground">
                        {settings.language === 'zh' ? '默认展示分类' : 'Default Category Filter'}
                      </Label>
                      <p className="text-[10px] text-foreground/45 leading-normal max-w-[280px]">
                        {settings.language === 'zh' ? '开启主页时将自动激活选中的分类。' : 'Choose which category is selected automatically on startup.'}
                      </p>
                    </div>
                    <select
                      id="default-category-selector"
                      value={settings.defaultCategoryId || 'all'}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateSettings({ defaultCategoryId: val === 'all' ? null : val });
                      }}
                      className="py-1.5 px-3 rounded-lg text-xs font-semibold bg-background border border-foreground/15 text-foreground focus:outline-none focus:ring-1 focus:ring-primary/45 cursor-pointer max-w-[140px] truncate"
                    >
                      <option value="all">{settings.language === 'zh' ? '全部 / All' : 'All'}</option>
                      {settings.categories.filter(c => c.id !== 'all').map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* App Management */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-bold flex items-center gap-2">
                      <Smartphone className="w-4 h-4" /> {t.manageApps}
                    </Label>
                    <Button size="xs" onClick={() => {
                      setEditingApp(null);
                      setIsAppFormOpen(true);
                    }} className="h-7 gap-1">
                      <Plus className="w-3 h-3" /> {t.addApp}
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {settings.apps.map((app, index) => (
                      <div key={app.id} className={cn(
                        "p-3 rounded-xl border transition-all flex items-center gap-4 group",
                        isAppFormOpen && editingApp?.id === app.id ? "border-primary bg-primary/5 shadow-sm" : "border-foreground/10 bg-foreground/5"
                      )}>
                        <div className="w-10 h-10 rounded-lg glass flex items-center justify-center overflow-hidden shrink-0">
                          {app.iconType === 'built-in' ? (
                            React.createElement((Icons as any)[app.iconValue] || Icons.Box, { className: "w-5 h-5 text-foreground/60" })
                          ) : (
                            <img src={app.iconValue} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold truncate">{app.title}</h4>
                          <p className="text-[10px] text-foreground/40 truncate">{app.url}</p>
                        </div>
                        <div className="flex items-center gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            disabled={index === 0}
                            onClick={() => handleMoveApp(app.id, 'up')}
                            title={settings.language === 'zh' ? '上移' : 'Move up'}
                            className="cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Icons.ArrowUp className="w-3 h-3" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            disabled={index === settings.apps.length - 1}
                            onClick={() => handleMoveApp(app.id, 'down')}
                            title={settings.language === 'zh' ? '下移' : 'Move down'}
                            className="cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Icons.ArrowDown className="w-3 h-3" />
                          </Button>
                          <Button size="icon-xs" variant="ghost" onClick={() => {
                            setEditingApp(app);
                            setIsAppFormOpen(true);
                          }}>
                            <Edit2 className="w-3 h-3" />
                          </Button>
                          <Button 
                            size="icon-xs" 
                            variant="ghost" 
                            onClick={() => setConfirmDelete({ type: 'app', id: app.id })} 
                            className="text-destructive hover:bg-destructive/10 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'backup' && (
              <div className="space-y-6">
                {/* Local Data Control */}
                <div className="space-y-4 p-5 rounded-2xl bg-foreground/5 border border-foreground/5">
                  <div className="flex items-center gap-2.5 mb-2">
                    <Icons.Database className="w-5 h-5 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">{settings.language === 'zh' ? '本地数据控制' : 'Local Data Control'}</h3>
                  </div>
                  <p className="text-xs text-foreground/60 leading-relaxed">
                    {settings.language === 'zh' 
                      ? '所有配置均实时保存在您浏览器的本地存储（LocalStorage）。通过导入 and 导出，您可以在不同设备之间无缝搬运、克隆或备份您的书签布局。'
                      : 'All configurations are saved instantly in your browser\'s local storage. Export or import configuration files here to clone, migrate, or back up your layout.'}
                  </p>
                  
                  {importStatus && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={cn(
                        "p-3 rounded-xl flex items-center gap-2 text-xs",
                        importStatus.type === 'success' 
                          ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" 
                          : "bg-destructive/10 text-destructive border border-destructive/20"
                      )}
                    >
                      {importStatus.type === 'success' ? <Icons.Check className="w-4 h-4" /> : <Icons.AlertTriangle className="w-4 h-4" />}
                      <span>{importStatus.message}</span>
                    </motion.div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Button
                      id="export-config-btn"
                      variant="outline"
                      className="flex-grow flex-1 text-xs gap-2 py-5 bg-background/40 hover:bg-background/60 cursor-pointer"
                      onClick={handleExportConfig}
                    >
                      <Icons.Download className="w-4 h-4 text-emerald-500" />
                      {t.exportConfig}
                    </Button>
                    <Button
                      id="import-config-btn"
                      variant="outline"
                      className="flex-grow flex-1 text-xs gap-2 py-5 bg-background/40 hover:bg-background/60 cursor-pointer"
                      onClick={() => configFileInputRef.current?.click()}
                    >
                      <Icons.Upload className="w-4 h-4 text-sky-500" />
                      {t.importConfig}
                    </Button>
                    <input
                      type="file"
                      id="config-file-upload"
                      ref={configFileInputRef}
                      className="hidden"
                      accept=".json"
                      onChange={handleImportConfig}
                    />
                  </div>
                </div>

                {/* API Endpoint configuration settings */}
                <div className="space-y-4 p-5 rounded-2xl bg-foreground/5 border border-foreground/5">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2.5">
                      <Icons.Globe className="w-5 h-5 text-sky-500" />
                      <h3 className="text-sm font-bold text-foreground">
                        {settings.language === 'zh' ? '同步接口与密钥配置' : 'API Endpoint & Access Security'}
                      </h3>
                    </div>
                  </div>
                  
                  <p className="text-xs text-foreground/60 leading-relaxed font-sans">
                    {settings.language === 'zh'
                      ? '配置您的本地云端服务接口地址及对应的 API 密钥。'
                      : 'Define custom hostname and secret key parameters to access your server.'}
                  </p>

                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <Label htmlFor="sync-api-url" className="text-xs font-semibold text-foreground/75">
                        {settings.language === 'zh' ? '云同步服务器 API 地址' : 'Server URL'}
                      </Label>
                      <Input
                        id="sync-api-url"
                        placeholder="http://localhost:3000 (默认使用当前项目域名)"
                        className="text-xs bg-background/50"
                        value={settings.syncApiUrl}
                        onChange={(e) => updateSettings({ syncApiUrl: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sync-api-key" className="text-xs font-semibold text-foreground/75">
                        {settings.language === 'zh' ? '同步安全密钥 (可选)' : 'API Key (Optional)'}
                      </Label>
                      <Input
                        id="sync-api-key"
                        type="password"
                        placeholder={settings.language === 'zh' ? "若本地服务器未配置 API_SECRET_KEY 可留空" : "Leave blank if server does not enforce API_SECRET_KEY"}
                        className="text-xs bg-background/50"
                        value={settings.syncApiKey}
                        onChange={(e) => updateSettings({ syncApiKey: e.target.value })}
                      />
                    </div>

                    {connectionMessage && (
                      <div className={cn(
                        "p-3 rounded-xl text-xs flex items-center gap-2 border",
                        connectionStatus === 'success' && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                        connectionStatus === 'error' && "bg-destructive/10 text-destructive border-destructive/20",
                        connectionStatus === 'loading' && "bg-foreground/5 text-foreground/70 border-foreground/10"
                      )}>
                        {connectionStatus === 'success' && <Icons.Check className="w-4 h-4 flex-shrink-0" />}
                        {connectionStatus === 'error' && <Icons.AlertTriangle className="w-4 h-4 flex-shrink-0" />}
                        {connectionStatus === 'loading' && <Icons.Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />}
                        <span className="leading-snug">{connectionMessage}</span>
                      </div>
                    )}

                    <Button
                      id="test-connection-btn"
                      variant="outline"
                      className="w-full text-xs font-medium py-4 gap-1.5 cursor-pointer bg-background/40 hover:bg-background/60"
                      onClick={handleTestConnection}
                    >
                      <Icons.Activity className="w-3.5 h-3.5" />
                      {settings.language === 'zh' ? '检测服务器健康状态' : 'Test Server Connectivity'}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-6">
                <div className="space-y-4 p-5 rounded-2xl bg-foreground/5 border border-foreground/5">
                  <div className="flex items-center gap-2.5">
                    <Database className="w-5 h-5 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">
                      {settings.language === 'zh' ? '数据管理' : 'Data Management'}
                    </h3>
                  </div>
                  <p className="text-xs text-foreground/60 leading-relaxed">
                    {settings.language === 'zh'
                      ? '本地数据只影响当前浏览器；云端数据会删除服务器上的同步配置和配置引用的上传图片。'
                      : 'Local data only affects this browser. Cloud deletion removes server sync data and uploaded images referenced by that configuration.'}
                  </p>

                  {dataActionStatus && (
                    <div className={cn(
                      "p-3 rounded-xl text-xs flex items-center gap-2 border",
                      dataActionStatus.type === 'success' && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                      dataActionStatus.type === 'error' && "bg-destructive/10 text-destructive border-destructive/20",
                      dataActionStatus.type === 'loading' && "bg-foreground/5 text-foreground/70 border-foreground/10"
                    )}>
                      {dataActionStatus.type === 'loading' ? <Icons.Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
                      <span>{dataActionStatus.message}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmDataAction('local')}
                      className="h-auto min-h-16 flex-col gap-1 text-xs bg-background/40 hover:bg-background/60 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{settings.language === 'zh' ? '删除本地数据' : 'Delete local data'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!isLoggedIn}
                      onClick={() => setConfirmDataAction('cloud')}
                      className="h-auto min-h-16 flex-col gap-1 text-xs bg-background/40 hover:bg-background/60 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>{settings.language === 'zh' ? '删除云端数据' : 'Delete cloud data'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={!isLoggedIn}
                      onClick={() => setConfirmDataAction('all')}
                      className="h-auto min-h-16 flex-col gap-1 text-xs cursor-pointer disabled:cursor-not-allowed"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      <span>{settings.language === 'zh' ? '删除所有数据' : 'Delete all data'}</span>
                    </Button>
                  </div>

                  {!isLoggedIn && (
                    <p className="text-[11px] text-foreground/45">
                      {settings.language === 'zh' ? '登录后才可以删除云端数据。' : 'Sign in to delete cloud data.'}
                    </p>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Delete Confirmation Overlay */}
        <AnimatePresence>
          {confirmDelete && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[100] bg-background/80 backdrop-blur-md flex items-center justify-center p-6"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="max-w-xs w-full glass-panel p-6 flex flex-col items-center text-center gap-4 shadow-2xl"
              >
                <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-bold">{t.deleteConfirm}</h3>
                  <p className="text-xs text-foreground/60">
                    {confirmDelete.type === 'category' 
                      ? (settings.language === 'zh' ? '删除分类后，该分类下的应用将移至“全部”。' : 'Apps in this category will be moved to "All".')
                      : (settings.language === 'zh' ? '此操作无法撤销。' : 'This action cannot be undone.')
                    }
                  </p>
                </div>
                <div className="flex gap-2 w-full">
                  <Button 
                    variant="outline" 
                    className="flex-1 cursor-pointer" 
                    onClick={() => setConfirmDelete(null)}
                  >
                    {t.cancel}
                  </Button>
                  <Button 
                    variant="destructive" 
                    className="flex-1 cursor-pointer"
                    onClick={() => {
                      if (confirmDelete.type === 'app') handleDeleteApp(confirmDelete.id);
                      else handleDeleteCategory(confirmDelete.id);
                    }}
                  >
                    {t.confirm}
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {confirmDataAction && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[100] bg-background/80 backdrop-blur-md flex items-center justify-center p-6"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="max-w-sm w-full glass-panel p-6 flex flex-col items-center text-center gap-4 shadow-2xl"
              >
                <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-bold">
                    {settings.language === 'zh' ? '确认数据操作' : 'Confirm data action'}
                  </h3>
                  <p className="text-xs text-foreground/60 leading-relaxed">
                    {confirmDataAction === 'local' && (settings.language === 'zh'
                      ? '将退出登录并清理当前浏览器的本地配置，不影响云端数据。'
                      : 'This signs out and clears local configuration in this browser only. Cloud data is not affected.')}
                    {confirmDataAction === 'cloud' && (settings.language === 'zh'
                      ? '将删除云端同步配置和该配置引用的上传图片，本地配置会保留，但同步会关闭并退出登录。'
                      : 'This deletes cloud sync data and referenced uploaded images. Local settings remain, but sync is disabled and you are signed out.')}
                    {confirmDataAction === 'all' && (settings.language === 'zh'
                      ? '将删除云端同步配置、配置引用的上传图片，并清理当前浏览器本地配置。'
                      : 'This deletes cloud sync data, referenced uploaded images, and local configuration in this browser.')}
                  </p>
                </div>
                <div className="flex gap-2 w-full">
                  <Button
                    variant="outline"
                    className="flex-1 cursor-pointer"
                    onClick={() => setConfirmDataAction(null)}
                  >
                    {t.cancel}
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1 cursor-pointer"
                    disabled={dataActionStatus?.type === 'loading'}
                    onClick={() => runDataAction(confirmDataAction)}
                  >
                    {dataActionStatus?.type === 'loading'
                      ? (settings.language === 'zh' ? '处理中...' : 'Processing...')
                      : t.confirm}
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </DialogContent>
      <AppFormDialog
        open={isAppFormOpen}
        onOpenChange={setIsAppFormOpen}
        appToEdit={editingApp}
        onSave={handleSaveApp}
      />
    </Dialog>
  );
}
