import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as Icons from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { translations } from '../lib/translations';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { AppItem } from '../types';

const BUILT_IN_ICONS = [
  'Github', 'Twitter', 'Youtube', 'Facebook', 'Instagram', 'Linkedin', 'Mail', 'Globe', 'Code', 'Terminal', 
  'Cpu', 'Database', 'LayoutGrid', 'Layers', 'Box', 'Briefcase', 'GraduationCap', 'Book', 'PenTool', 'Camera', 
  'Music', 'Video', 'Play', 'Gamepad2', 'ShoppingCart', 'CreditCard', 'Wallet', 'Home', 'Map', 'Navigation', 
  'Compass', 'Anchor', 'Rocket', 'Zap', 'Flame', 'Heart', 'Star', 'Smile', 'User', 'Users', 'MessageSquare', 
  'Bell', 'Calendar', 'Clock', 'Search', 'Settings', 'Shield', 'Lock', 'Key', 'ExternalLink', 'Download', 'Share2'
];

interface AppFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appToEdit?: AppItem | null; // If null/undefined, we are in "Add App" mode
  defaultCategoryId?: string; // Preoccupied category logic
  onSave: (app: AppItem) => void;
}

export function AppFormDialog({ open, onOpenChange, appToEdit, defaultCategoryId, onSave }: AppFormDialogProps) {
  const { settings, authToken, canEditSettings } = useSettings();
  const t = translations[settings.language];

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [iconType, setIconType] = useState<'built-in' | 'url' | 'upload'>('built-in');
  const [iconValue, setIconValue] = useState('Globe');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isLoggedIn = Boolean(authToken && settings.syncUserUuid);

  // Initialize form state when opened or when appToEdit changes
  useEffect(() => {
    if (open) {
      setUploading(false);
      setUploadError('');
      if (appToEdit) {
        setTitle(appToEdit.title);
        setUrl(appToEdit.url);
        setCategoryId(appToEdit.categoryId);
        setIconType(appToEdit.iconType);
        setIconValue(appToEdit.iconValue);
      } else {
        // Adding new app: use defaults
        setTitle('');
        setUrl('https://');
        setCategoryId(defaultCategoryId || 'all');
        setIconType('built-in');
        setIconValue('Globe');
      }
    }
  }, [open, appToEdit, defaultCategoryId]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!authToken) {
      setUploadError(settings.language === 'zh' ? '请先登录后再上传图片。' : 'Please sign in before uploading images.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setUploadError(settings.language === 'zh' ? '图片大小不能超过 2MB。' : 'Image size must be less than 2MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploadError('');
    setUploading(true);
    try {
      const endpoint = '/api/upload/icon';
      const headers: Record<string, string> = {
        Authorization: `Bearer ${authToken}`,
      };

      const formData = new FormData();
      formData.append('icon', file);

      const res = await fetch(endpoint, { method: 'POST', headers, body: formData });
      const data = await res.json();
      if (res.ok && data.success && data.url) {
        setIconType('upload');
        setIconValue(data.url);
      } else {
        setUploadError(data.error || (settings.language === 'zh' ? '上传失败，请重试。' : 'Upload failed, please retry.'));
      }
    } catch (err: any) {
      setUploadError(settings.language === 'zh' ? `网络错误: ${err.message}` : `Network error: ${err.message}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = () => {
    if (!canEditSettings) return;

    const id = appToEdit ? appToEdit.id : Date.now().toString();
    const finalApp: AppItem = {
      id,
      title: title.trim() || (settings.language === 'zh' ? '新应用' : 'New App'),
      url: url.trim(),
      iconType,
      iconValue,
      categoryId,
    };
    onSave(finalApp);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="max-w-md w-full glass-panel p-6 space-y-6 shadow-2xl border-none text-foreground bg-background/90 backdrop-blur-md z-[150]"
        id="app-form-dialog"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">
            {appToEdit ? t.editApp : (settings.language === 'zh' ? '添加应用' : 'Add App')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs text-foreground/60">{t.appTitle}</Label>
            <Input 
              id="app-form-title-input"
              value={title}
            onChange={(e) => setTitle(e.target.value)}
              disabled={!canEditSettings}
              className="h-9 text-sm bg-foreground/5 border-none focus-visible:ring-1 focus-visible:ring-primary/40 text-foreground"
              placeholder={settings.language === 'zh' ? '输入应用名称' : 'e.g. My App'}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-foreground/60">{t.appUrl}</Label>
            <Input 
              id="app-form-url-input"
              value={url}
            onChange={(e) => setUrl(e.target.value)}
              disabled={!canEditSettings}
              className="h-9 text-sm bg-foreground/5 border-none focus-visible:ring-1 focus-visible:ring-primary/40 text-foreground"
              placeholder="https://example.com"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-foreground/60">{t.categoryName}</Label>
            <div id="app-form-category-selector-container" className="flex flex-wrap gap-1.5 focus-visible:outline-none">
              {settings.categories.map(c => (
                <Button
                  key={c.id}
                  id={`app-form-cat-btn-${c.id}`}
                  size="xs"
                  type="button"
                  variant={categoryId === c.id ? 'default' : 'outline'}
                  onClick={() => setCategoryId(c.id)}
                  disabled={!canEditSettings}
                  className={cn(
                    "text-[10px] h-6 cursor-pointer rounded-md transition-all font-medium",
                    categoryId !== c.id && "bg-foreground/5 text-foreground/70 hover:bg-foreground/10"
                  )}
                >
                  {c.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-xs text-foreground/60">{t.iconType}</Label>
            <div className="grid grid-cols-3 gap-2">
              <Button 
                id="app-form-tab-builtin"
                size="xs" 
                type="button"
                variant={iconType === 'built-in' ? 'default' : 'outline'}
                onClick={() => setIconType('built-in')}
                disabled={!canEditSettings}
                className={cn("text-[10px] h-7 gap-1.5 cursor-pointer rounded-lg", iconType !== 'built-in' && "bg-foreground/5 text-foreground/70")}
              >
                <Icons.Box className="w-3.5 h-3.5" /> {t.builtIn}
              </Button>
              <Button 
                id="app-form-tab-url"
                size="xs" 
                type="button"
                variant={iconType === 'url' ? 'default' : 'outline'}
                onClick={() => setIconType('url')}
                disabled={!canEditSettings}
                className={cn("text-[10px] h-7 gap-1.5 cursor-pointer rounded-lg", iconType !== 'url' && "bg-foreground/5 text-foreground/70")}
              >
                <Icons.Globe className="w-3.5 h-3.5" /> {t.customUrl}
              </Button>
              <Button 
                id="app-form-tab-upload"
                size="xs" 
                type="button"
                variant={iconType === 'upload' ? 'default' : 'outline'}
                onClick={() => {
                  if (!isLoggedIn) {
                    setUploadError(settings.language === 'zh' ? '请先登录后再上传图片。' : 'Please sign in before uploading images.');
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                disabled={uploading || !isLoggedIn}
                className={cn("text-[10px] h-7 gap-1.5 cursor-pointer rounded-lg", iconType !== 'upload' && "bg-foreground/5 text-foreground/70")}
              >
                {uploading ? <Icons.Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icons.Upload className="w-3.5 h-3.5" />} {t.uploadImage}
              </Button>
              <input 
                type="file" 
                id="app-form-file-upload-input"
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleFileUpload}
              />
            </div>
          </div>

          {iconType === 'built-in' && (
            <div className="space-y-2">
              <Label className="text-xs text-foreground/60">{t.selectIcon}</Label>
              <div id="app-form-builtin-icons-grid" className="grid grid-cols-8 gap-1.5 max-h-[120px] overflow-y-auto p-2 rounded-xl bg-foreground/5 no-scrollbar border border-foreground/5">
                {BUILT_IN_ICONS.map(iconName => (
                  <button
                    key={iconName}
                    id={`app-form-icon-grid-btn-${iconName}`}
                    type="button"
                    onClick={() => setIconValue(iconName)}
                    disabled={!canEditSettings}
                    className={cn(
                      "w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer hover:bg-foreground/10 text-foreground/70",
                      iconValue === iconName ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""
                    )}
                  >
                    {React.createElement((Icons as any)[iconName] || Icons.Box, { className: "w-4 h-4" })}
                  </button>
                ))}
              </div>
            </div>
          )}

          {iconType === 'url' && (
            <div className="space-y-2">
              <Label className="text-xs text-foreground/60">{t.customUrl}</Label>
              <Input 
                id="app-form-custom-icon-url"
                value={iconValue.startsWith('data:') ? '' : iconValue}
                onChange={(e) => setIconValue(e.target.value)}
                disabled={!canEditSettings}
                className="h-9 text-sm bg-foreground/5 border-none focus-visible:ring-1 focus-visible:ring-primary/40 text-foreground"
                placeholder="https://example.com/icon.png"
              />
            </div>
          )}

          {(!isLoggedIn || uploading || uploadError || (iconType === 'upload' && iconValue)) && (
            <div className="space-y-2 flex flex-col items-center justify-center p-3 rounded-xl bg-foreground/5 border border-foreground/5">
              {!isLoggedIn ? (
                <span className="text-[10px] text-foreground/55 flex items-center gap-1.5 text-center">
                  <Icons.Lock className="w-3.5 h-3.5 shrink-0" />
                  {settings.language === 'zh' ? '登录后才可以上传图片。' : 'Sign in to upload images.'}
                </span>
              ) : uploading ? (
                <span className="text-[10px] text-foreground/45 flex items-center gap-1.5">
                  <Icons.Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {settings.language === 'zh' ? '上传中...' : 'Uploading...'}
                </span>
              ) : uploadError ? (
                <span className="text-[10px] text-destructive flex items-center gap-1.5 text-center">
                  <Icons.AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {uploadError}
                </span>
              ) : (
                <>
                  <span className="text-[10px] text-foreground/45 mb-1.5">{settings.language === 'zh' ? '已上传的图片' : 'Uploaded Image'}</span>
                  <img src={iconValue} alt="Uploaded Icon Preview" className="w-12 h-12 object-contain rounded-lg shadow-md border border-foreground/10" referrerPolicy="no-referrer" />
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <Button
            id="app-form-cancel-btn"
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-xl cursor-pointer"
          >
            {t.cancel}
          </Button>
          <Button
            id="app-form-save-btn"
            onClick={handleSave}
            disabled={uploading || !canEditSettings}
            className="flex-1 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer rounded-xl bg-primary text-primary-foreground"
          >
            {settings.language === 'zh' ? '完成' : 'Done'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
