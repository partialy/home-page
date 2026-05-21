import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, PlusCircle, RefreshCw, Settings as SettingsIcon, Zap } from 'lucide-react';
import { AppCard } from './AppCard';
import { Clock } from './Clock';
import { SettingsModal } from './SettingsModal';
import { ThemeDropdown } from './ThemeDropdown';
import { AuthButton } from './AuthButton';
import { Sidebar } from './Sidebar';
import { useSettings } from '../context/SettingsContext';
import { translations } from '../lib/translations';
import { AppFormDialog } from './AppFormDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { openUrlInWindow } from '../lib/win';

function DownloadAcceleratorButton() {
  const { settings } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const buildProxyUrl = (targetUrl: string) => {
    const proxyBase = settings.proxyDownloadBaseUrl.trim();
    const paramName = settings.proxyDownloadParamName.trim();

    if (!proxyBase) {
      throw new Error(settings.language === 'zh' ? '代理下载 base 不能为空。' : 'Proxy base URL is required.');
    }
    if (!paramName) {
      throw new Error(settings.language === 'zh' ? '代理下载参数字段不能为空。' : 'Proxy parameter name is required.');
    }

    const proxyUrl = new URL(proxyBase);
    proxyUrl.searchParams.set(paramName, targetUrl);
    return proxyUrl.toString();
  };

  const handleConfirm = () => {
    const trimmedUrl = url.trim();
    if (!trimmedUrl.toLowerCase().startsWith('http')) {
      setError('地址必须以 http 或 https 开头');
      return;
    }

    try {
      const proxyUrl = buildProxyUrl(trimmedUrl);
      setError('');
      setIsOpen(false);
      window.open(proxyUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : (settings.language === 'zh' ? '代理下载配置无效。' : 'Invalid proxy download settings.'));
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(true)}
        className="h-12 w-12 rounded-full glass glass-hover cursor-pointer"
        title="加速下载"
      >
        <Zap className="h-5 w-5 text-foreground/80" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md w-full glass-panel border border-foreground/10 bg-background/95 text-foreground p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <span>加速下载</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-foreground/55">
              输入需要加速下载的文件地址。
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 pt-2">
            <Input
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirm();
              }}
              placeholder="用于加速下载来自如Github等地址的文件"
              className="bg-foreground/5 border-foreground/10 text-xs"
              autoFocus
            />

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
                className="cursor-pointer"
              >
                取消
              </Button>
              <Button type="button" onClick={handleConfirm} className="cursor-pointer">
                确定
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Dashboard() {
  const { 
    settings, 
    isDarkMode,
    setIsSettingsOpen,
    setSettingsTab,
    setPendingAddAppCategory,
    pullFromCloud,
    updateSettings,
    reloadSettings
  } = useSettings();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState(() => settings.defaultCategoryId || 'all');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAddAppOpen, setIsAddAppOpen] = useState(false);
  
  const lastDefaultRef = useRef(settings.defaultCategoryId);

  useEffect(() => {
    if (settings.defaultCategoryId !== lastDefaultRef.current) {
      setActiveCategoryId(settings.defaultCategoryId || 'all');
      lastDefaultRef.current = settings.defaultCategoryId;
    }
  }, [settings.defaultCategoryId]);

  useEffect(() => {
    const handleCloseMenu = () => setContextMenu(null);
    window.addEventListener('click', handleCloseMenu);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setContextMenu(null);
    });
    return () => {
      window.removeEventListener('click', handleCloseMenu);
    };
  }, []);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const menuWidth = 180;
    const menuHeight = 120;
    
    let x = e.clientX;
    let y = e.clientY;
    
    if (x + menuWidth > window.innerWidth) {
      x = window.innerWidth - menuWidth - 8;
    }
    if (y + menuHeight > window.innerHeight) {
      y = window.innerHeight - menuHeight - 8;
    }
    
    x = Math.max(8, x);
    y = Math.max(8, y);

    setContextMenu({ x, y });
  };

  const t = translations[settings.language];

  const filteredApps = settings.apps.filter(app => {
    const matchesSearch = app.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategoryId === 'all' || app.categoryId === activeCategoryId;
    return matchesSearch && matchesCategory;
  });

  const getBackgroundClass = () => {
    switch (settings.background) {
      case 'gradient-1':
        return isDarkMode 
          ? 'bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900' 
          : 'bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100';
      case 'gradient-2':
        return isDarkMode
          ? 'bg-gradient-to-tr from-gray-900 via-emerald-900 to-gray-900'
          : 'bg-gradient-to-tr from-emerald-50 via-teal-100 to-cyan-100';
      case 'gradient-3':
        return isDarkMode
          ? 'bg-gradient-to-bl from-orange-900 via-rose-900 to-purple-900'
          : 'bg-gradient-to-bl from-orange-100 via-rose-100 to-purple-100';
      case 'mesh':
        return isDarkMode
          ? 'bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-900 via-slate-900 to-black'
          : 'bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-100 via-white to-cyan-100';
      case 'solid':
        return 'bg-background';
      default:
        return 'bg-background';
    }
  };

  return (
    <div className={`h-screen w-full flex flex-col items-center justify-between p-4 sm:p-8 transition-colors duration-700 overflow-hidden ${getBackgroundClass()}`}>
      
      <Sidebar activeCategoryId={activeCategoryId} onSelectCategory={setActiveCategoryId} />

      {/* Top Right Controls */}
      <div className="fixed top-6 right-6 flex items-center gap-3 z-50">
        <AuthButton />
        <DownloadAcceleratorButton />
        <ThemeDropdown />
        <SettingsModal />
      </div>

      {/* Decorative background elements for mesh style */}
      {settings.background === 'mesh' && (
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-[40%] -left-[20%] w-[70%] h-[70%] rounded-full bg-purple-400/20 dark:bg-purple-900/20 blur-[120px] mix-blend-multiply dark:mix-blend-screen" />
          <div className="absolute top-[20%] -right-[20%] w-[60%] h-[60%] rounded-full bg-cyan-400/20 dark:bg-cyan-900/20 blur-[120px] mix-blend-multiply dark:mix-blend-screen" />
          <div className="absolute -bottom-[40%] left-[10%] w-[80%] h-[80%] rounded-full bg-pink-400/20 dark:bg-pink-900/20 blur-[120px] mix-blend-multiply dark:mix-blend-screen" />
        </div>
      )}

      <div className="relative z-10 w-full max-w-5xl h-full flex flex-col items-center justify-between overflow-hidden">
        
        {/* Top 50% section: Clock/Weather and Search */}
        <div className="w-full h-1/2 flex flex-col items-center justify-center pt-4 pb-2 flex-shrink-0">
          {settings.showClock && <Clock />}

        {settings.showSearch && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ scale: 1.02 }}
            transition={{ 
              duration: 0.6, 
              delay: 0.2,
              scale: {
                type: "spring",
                stiffness: 300,
                damping: 20,
                delay: 0
              }
            }}
            className="w-full max-w-xl"
          >
            <div className="relative group">
              <input
                type="text"
                className="block w-full pl-16 pr-6 py-4 glass-panel rounded-full text-foreground placeholder-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all text-lg shadow-lg"
                placeholder={t.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery) {
                    openUrlInWindow(`https://google.com/search?q=${encodeURIComponent(searchQuery)}`, 'Google Search');
                  }
                }}
              />
              <div className="absolute left-6 top-1/2 -translate-y-1/2 flex items-center pointer-events-none z-30">
                <svg 
                  xmlns="http://www.w3.org/2000/svg" 
                  width="24" 
                  height="24" 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke="currentColor" 
                  strokeWidth="3" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  className="h-6 w-6 transition-all"
                  style={{ 
                    color: settings.primaryColor === '#000000' || settings.primaryColor === '#000' 
                      ? 'var(--foreground)' 
                      : settings.primaryColor 
                  }}
                >
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </div>
            </div>
          </motion.div>
        )}
        </div>

        {/* Bottom 50% section: App List Container with custom hidden scroll bar */}
        <div 
          onContextMenu={handleContextMenu}
          className="w-full h-1/2 overflow-y-auto no-scrollbar pb-6 px-4 flex flex-col items-center"
        >
          <div className="flex flex-wrap justify-center gap-4 sm:gap-6 md:gap-8 w-full pb-10">
            {filteredApps.map((app, index) => (
              <AppCard key={app.id} app={app} index={index} />
            ))}
            {filteredApps.length === 0 && (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm mt-8 border border-dashed border-foreground/15 rounded-3xl bg-foreground/5 backdrop-blur-md">
                <div className="h-12 w-12 rounded-full bg-foreground/10 flex items-center justify-center text-foreground/75 mb-4 animate-bounce">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>
                </div>
                <h4 className="text-base font-bold text-foreground mb-1">
                  {settings.language === 'zh' ? '暂无可展示的应用' : 'No Apps Found'}
                </h4>
                <p className="text-xs text-foreground/55 leading-relaxed mb-5">
                  {settings.language === 'zh'
                    ? '当前分类或搜索下无可用书签。立即添加一个新的快捷方式吧！'
                    : 'No bookmarks in this configuration. Add a new shortcut to begin!'}
                </p>
                <button
                  onClick={() => {
                    setIsAddAppOpen(true);
                  }}
                  className="px-4 py-2 text-xs font-bold bg-primary text-primary-foreground hover:bg-opacity-90 rounded-xl cursor-pointer shadow-md flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{settings.language === 'zh' ? '添加新应用' : 'Add App'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Floating custom right-click context menu */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.1 }}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed z-50 min-w-[170px] overflow-hidden rounded-2xl border border-foreground/10 bg-background/85 backdrop-blur-xl p-1.5 shadow-2xl select-none"
          >
            {/* Add Option */}
            <button
              onClick={() => {
                setIsAddAppOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl hover:bg-primary hover:text-primary-foreground text-foreground/80 hover:shadow-sm transition-all text-left cursor-pointer group"
            >
              <PlusCircle className="w-4 h-4 text-primary group-hover:text-primary-foreground transition-all" />
              <span>{settings.language === 'zh' ? '添加应用' : 'Add App'}</span>
            </button>
            
            {/* Refresh Option */}
            <button
              onClick={async (e) => {
                e.stopPropagation();
                setIsRefreshing(true);
                await reloadSettings();
                setTimeout(() => setIsRefreshing(false), 800);
              }}
              disabled={isRefreshing}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl hover:bg-foreground/10 text-foreground/80 transition-all text-left cursor-pointer disabled:opacity-55"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-500 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? (settings.language === 'zh' ? '正在刷新...' : 'Refreshing...') : (settings.language === 'zh' ? '刷新数据' : 'Refresh Data')}</span>
            </button>
            
            <div className="h-px bg-foreground/10 my-1.5" />

            {/* Manage Option */}
            <button
              onClick={() => {
                setSettingsTab('apps');
                setIsSettingsOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl hover:bg-foreground/10 text-foreground/80 transition-all text-left cursor-pointer"
            >
              <SettingsIcon className="w-4 h-4 text-emerald-500" />
              <span>{settings.language === 'zh' ? '管理分类/应用' : 'Manage Content'}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AppFormDialog
        open={isAddAppOpen}
        onOpenChange={setIsAddAppOpen}
        defaultCategoryId={activeCategoryId === 'all' ? 'all' : activeCategoryId}
        onSave={(newApp) => {
          updateSettings({ apps: [...settings.apps, newApp] });
        }}
      />
    </div>
  );
}
