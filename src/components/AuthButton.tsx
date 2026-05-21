import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Lock, Mail, Fingerprint, LogOut, CheckCircle, 
  Globe, Check, AlertTriangle, Loader2, Upload, Link as LinkIcon,
  CloudUpload, CloudDownload, Calendar, Shield, Cpu, Sparkles
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function AuthButton() {
  const { settings, updateSettings, pushToCloud, pullFromCloud } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Input States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [avatarInputType, setAvatarInputType] = useState<'none' | 'upload' | 'link'>('none');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadedAvatar, setUploadedAvatar] = useState<string | null>(null);
  const [uploadedAvatarFile, setUploadedAvatarFile] = useState<File | null>(null);

  // Status indicators
  const [authStatus, setAuthStatus] = useState<'idle' | 'success' | 'error' | 'loading'>('idle');
  const [authMessage, setAuthMessage] = useState('');
  const [manualSyncStatus, setManualSyncStatus] = useState<'idle' | 'success' | 'error' | 'loading'>('idle');
  const [manualSyncMessage, setManualSyncMessage] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const zh = settings.language === 'zh';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setAuthStatus('error');
        setAuthMessage(zh ? '图片大小不能超过 2MB。' : 'Image size must be less than 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedAvatar(reader.result as string);
        setUploadedAvatarFile(file);
        setAuthStatus('idle');
        setAuthMessage('');
      };
      reader.onerror = () => {
        setAuthStatus('error');
        setAuthMessage(zh ? '读取文件出错' : 'Error reading file');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || (authMode === 'register' && !nickname)) {
      setAuthStatus('error');
      setAuthMessage(zh ? '请填入必填字段。' : 'Please fill in required fields.');
      return;
    }

    let finalAvatar: string | null = null;
    if (authMode === 'register') {
      if (avatarInputType === 'link' && avatarUrl) {
        if (!avatarUrl.toLowerCase().startsWith('http://') && !avatarUrl.toLowerCase().startsWith('https://')) {
          setAuthStatus('error');
          setAuthMessage(zh ? '头像链接必须以 http 或 https 开头！' : 'Avatar URL must start with http:// or https://');
          return;
        }
        finalAvatar = avatarUrl;
      }
    }

    setAuthStatus('loading');
    setAuthMessage(zh ? '账户核验登录中...' : 'Authenticating...');

    try {
      const apiBase = settings.syncApiUrl.trim() || window.location.origin;
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const url = `${apiBase.replace(/\/+$/, "")}${endpoint}`;

      const headers: Record<string, string> = {};
      if (settings.syncApiKey) {
        headers['X-API-Key'] = settings.syncApiKey;
      }

      let requestBody: BodyInit;
      if (authMode === 'register' && avatarInputType === 'upload' && uploadedAvatarFile) {
        const formData = new FormData();
        formData.append('email', email);
        formData.append('password', password);
        formData.append('nickname', nickname);
        formData.append('avatar', uploadedAvatarFile);
        requestBody = formData;
      } else {
        headers['Content-Type'] = 'application/json';
        requestBody = JSON.stringify({
          email,
          password,
          nickname: authMode === 'register' ? nickname : undefined,
          avatar: authMode === 'register' ? finalAvatar : undefined,
        });
      }

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: requestBody,
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAuthStatus('success');
        setAuthMessage(zh ? '连接云认证成功！' : 'Authentication success!');

        const authenticatedSettings = {
          ...settings,
          syncUserUuid: data.user.uuid,
          syncUserEmail: data.user.email,
          syncUserNickname: data.user.nickname,
          syncUserAvatar: data.user.avatar || null,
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
            syncUserAvatar: data.user.avatar || remote.syncUserAvatar || null,
            syncEnabled: true,
          }, { push: false });
        } else {
          updateSettings(authenticatedSettings, { push: false });
        }

        // Reset inputs
        setPassword('');
        setEmail('');
        setNickname('');
        setAvatarUrl('');
        setUploadedAvatar(null);
        setUploadedAvatarFile(null);
        setAvatarInputType('none');

        setTimeout(() => {
          setIsOpen(false);
          setAuthStatus('idle');
          setAuthMessage('');
        }, 1500);
      } else {
        setAuthStatus('error');
        setAuthMessage(data.error || (zh ? '核证失败，请重试。' : 'Authentication failed. Please retry.'));
      }
    } catch (err: any) {
      setAuthStatus('error');
      setAuthMessage(zh ? `网络连接异常: ${err.message}` : `Network error: ${err.message}`);
    }
  };

  const handleManualPush = async () => {
    setManualSyncStatus('loading');
    setManualSyncMessage(zh ? '正在推送中...' : 'Syncing upload...');
    const ok = await pushToCloud(settings);
    if (ok) {
      setManualSyncStatus('success');
      setManualSyncMessage(zh ? '覆盖备份成功！云端数据已刷新' : 'Successfully pushed configuration to cloud.');
    } else {
      setManualSyncStatus('error');
      setManualSyncMessage(zh ? '推送数据失败，请确认安全密钥或端点状态。' : 'Failed to push. Please verify keys and connection.');
    }
    setTimeout(() => setManualSyncStatus('idle'), 3000);
  };

  const handleManualPull = async () => {
    setManualSyncStatus('loading');
    setManualSyncMessage(zh ? '正在拉取云端数据...' : 'Fetching cloud backend...');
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
        syncUserAvatar: settings.syncUserAvatar,
      }, { push: false });
      setManualSyncStatus('success');
      setManualSyncMessage(zh ? '同步下载覆盖成功！' : 'Successfully configured pulled database.');
    } else {
      setManualSyncStatus('error');
      setManualSyncMessage(zh ? '下载拉取失败，云端可能为空，或者连接中断。' : 'Pull operation failed.');
    }
    setTimeout(() => setManualSyncStatus('idle'), 3000);
  };

  const handleSignOut = () => {
    updateSettings({
      syncUserUuid: null,
      syncUserEmail: null,
      syncUserNickname: null,
      syncUserAvatar: null,
      syncEnabled: false,
    });
    setIsOpen(false);
  };

  // Generate Letter Avatar CSS Color based on Nickname
  const getAvatarBgColor = (name: string) => {
    const colors = [
      'from-red-500 to-rose-600',
      'from-blue-500 to-indigo-600',
      'from-emerald-500 to-teal-600',
      'from-amber-500 to-orange-600',
      'from-purple-500 to-violet-600',
      'from-pink-500 to-fuchsia-600',
      'from-cyan-500 to-sky-600'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const nicknameFirstChar = settings.syncUserNickname 
    ? settings.syncUserNickname.trim().charAt(0).toUpperCase()
    : 'U';

  const avatarBg = settings.syncUserNickname 
    ? getAvatarBgColor(settings.syncUserNickname)
    : 'from-gray-500 to-slate-600';

  return (
    <>
      {/* Trigger Button */}
      <motion.button 
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(true)}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }), 
          "h-12 w-12 rounded-full glass glass-hover cursor-pointer p-0.5 border border-foreground/5 overflow-hidden flex items-center justify-center"
        )}
      >
        {settings.syncUserUuid ? (
          settings.syncUserAvatar ? (
            <img 
              src={settings.syncUserAvatar} 
              alt={settings.syncUserNickname || 'User'} 
              className="h-10 w-10 rounded-full object-cover shadow-inner"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className={cn("h-10 w-10 rounded-full flex items-center justify-center text-white text-base font-bold select-none bg-gradient-to-tr shadow-sm", avatarBg)}>
              {nicknameFirstChar}
            </div>
          )
        ) : (
          <User className="h-6 w-6 text-foreground/80" />
        )}
      </motion.button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-[460px] max-h-[88dvh] overflow-y-auto no-scrollbar glass-panel border border-foreground/10 bg-background/95 dark:bg-background/95 text-foreground leading-relaxed p-4 sm:p-5 rounded-2xl sm:rounded-3xl">
          <DialogHeader className="mb-2 pr-8 sm:pr-0">
            <DialogTitle className="text-base sm:text-xl font-bold flex items-center gap-2 leading-snug">
              {settings.syncUserUuid ? (
                <>
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500 animate-pulse shrink-0" />
                  <span>{zh ? '您的云同步中心' : 'Cloud Sync Center'}</span>
                </>
              ) : (
                <>
                  <User className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500 shrink-0" />
                  <span>{authMode === 'login' ? (zh ? '关联同步登录' : 'Sign In') : (zh ? '注册云书签新账户' : 'Create Account')}</span>
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-[11px] sm:text-xs text-foreground/50 leading-relaxed">
              {settings.syncUserUuid 
                ? (zh ? '实时备份及云端书签数据状态中心' : 'Manage your real-time bookmark assets')
                : (zh ? '同步并保存您的个性化主页布局。' : 'Sync and secure your home dashboard layout.')
              }
            </DialogDescription>
          </DialogHeader>

          {!settings.syncUserUuid ? (
            /* Login & Register Layout */
            <div className="space-y-3 sm:space-y-4 pt-1">
              {/* Tabs */}
              <div className="flex border border-foreground/10 rounded-xl p-0.5 bg-foreground/5 select-none">
                <button
                  type="button"
                  className={cn(
                    "flex-1 py-2 sm:py-1.5 text-xs rounded-lg font-bold transition-all cursor-pointer",
                    authMode === 'login' ? "bg-background text-foreground shadow" : "text-foreground/50 hover:text-foreground"
                  )}
                  onClick={() => {
                    setAuthMode('login');
                    setAuthStatus('idle');
                    setAuthMessage('');
                  }}
                >
                  {zh ? '登录账户' : 'Login'}
                </button>
                <button
                  type="button"
                  className={cn(
                    "flex-1 py-2 sm:py-1.5 text-xs rounded-lg font-bold transition-all cursor-pointer",
                    authMode === 'register' ? "bg-background text-foreground shadow" : "text-foreground/50 hover:text-foreground"
                  )}
                  onClick={() => {
                    setAuthMode('register');
                    setAuthStatus('idle');
                    setAuthMessage('');
                  }}
                >
                  {zh ? '免费注册' : 'Register'}
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleAuth} className="space-y-2.5 sm:space-y-3">
                {authMode === 'register' && (
                  <div className="space-y-1">
                    <Label htmlFor="nickname" className="text-xs font-semibold text-foreground/85">
                      {zh ? '昵称' : 'Nickname'} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="nickname"
                      placeholder={zh ? "您的称呼" : "e.g. John"}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      className="h-10 sm:h-9 bg-foreground/5 border-foreground/10 text-xs"
                      required
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <Label htmlFor="email" className="text-xs font-semibold text-foreground/85">
                    {zh ? '电子信箱' : 'Email Address'} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 sm:h-9 bg-foreground/5 border-foreground/10 text-xs font-sans"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="password" className="text-xs font-semibold text-foreground/85">
                    {zh ? '安全密码' : 'Password'} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 sm:h-9 bg-foreground/5 border-foreground/10 text-xs font-sans"
                    required
                  />
                </div>

                {/* Avatar Settings for Registration Mode */}
                {authMode === 'register' && (
                  <div className="space-y-2 p-3 bg-foreground/5 border border-foreground/5 rounded-xl">
                    <Label className="text-xs font-bold text-foreground/80 flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                      <span>{zh ? '账户个性化头像 (可选)' : 'Profile Avatar (Optional)'}</span>
                      <span className="text-[10px] bg-foreground/10 px-1.5 py-0.5 rounded text-foreground/60">
                        {avatarInputType === 'none' && (zh ? '默认文字' : 'Text Fallback')}
                        {avatarInputType === 'upload' && (zh ? '本地上传' : 'Upload')}
                        {avatarInputType === 'link' && (zh ? '网络路径' : 'Web Link')}
                      </span>
                    </Label>

                    {/* Input selector tabs */}
                    <div className="grid grid-cols-3 gap-1 p-0.5 bg-background/50 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setAvatarInputType('none')}
                        className={cn(
                          "py-1.5 sm:py-1 text-[10px] sm:text-[11px] font-medium rounded cursor-pointer",
                          avatarInputType === 'none' ? "bg-foreground/10 font-bold" : "text-foreground/60"
                        )}
                      >
                        {zh ? '文字头像' : 'Text'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarInputType('upload')}
                        className={cn(
                          "py-1.5 sm:py-1 text-[10px] sm:text-[11px] font-medium rounded cursor-pointer",
                          avatarInputType === 'upload' ? "bg-foreground/10 font-bold" : "text-foreground/60"
                        )}
                      >
                        {zh ? '上传图片' : 'Upload'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarInputType('link')}
                        className={cn(
                          "py-1.5 sm:py-1 text-[10px] sm:text-[11px] font-medium rounded cursor-pointer",
                          avatarInputType === 'link' ? "bg-foreground/10 font-bold" : "text-foreground/60"
                        )}
                      >
                        {zh ? '图片链接' : 'Link'}
                      </button>
                    </div>

                    {/* Conditional inputs */}
                    {avatarInputType === 'upload' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-xs bg-background/20 font-medium cursor-pointer h-8"
                          >
                            <Upload className="w-3.5 h-3.5 mr-1.5" />
                            {uploadedAvatar ? (zh ? '重新选择' : 'Change Image') : (zh ? '选择图片' : 'Choose file')}
                          </Button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                          {uploadedAvatar && (
                            <img
                              src={uploadedAvatar}
                              alt="Uploaded Preview"
                              className="w-8 h-8 rounded-full border border-foreground/10 object-cover"
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-foreground/45 leading-normal">
                          {zh ? '支持 png, jpg, webp 格式图片。' : 'Supports jpg, png or webp format.'}
                        </p>
                      </div>
                    )}

                    {avatarInputType === 'link' && (
                      <div className="space-y-1.5 pt-1">
                        <Input
                          placeholder="https://example.com/avatar.png"
                          value={avatarUrl}
                          onChange={(e) => setAvatarUrl(e.target.value)}
                          className="bg-background/50 border-foreground/10 text-xs py-3"
                        />
                        <p className="text-[10px] text-foreground/45 leading-normal flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                          <span>{zh ? '链接必须以 http 或 https 开头' : 'URL must start with http:// or https://'}</span>
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {authMessage && (
                  <div className={cn(
                    "p-3 rounded-xl text-xs flex items-center gap-2 border",
                    authStatus === 'success' && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                    authStatus === 'error' && "bg-destructive/10 text-destructive border-destructive/20",
                    authStatus === 'loading' && "bg-foreground/5 text-foreground/70 border-foreground/10"
                  )}>
                    {authStatus === 'success' && <Check className="w-4 h-4 flex-shrink-0" />}
                    {authStatus === 'error' && <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
                    {authStatus === 'loading' && <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />}
                    <span className="leading-snug">{authMessage}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full text-xs font-bold h-11 sm:py-5 cursor-pointer mt-2"
                  disabled={authStatus === 'loading'}
                >
                  <Fingerprint className="w-4 h-4 mr-1.5" />
                  {authMode === 'login'
                    ? (zh ? '登录并连接云服务' : 'Log in & Establish Connection')
                    : (zh ? '提交并完成云账户注册' : 'Register New Cloud Account')
                  }
                </Button>
              </form>
            </div>
          ) : (
            /* Logged In Dashboard Mode */
            <div className="space-y-3 sm:space-y-4 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 sm:p-4 bg-foreground/5 border border-foreground/5 rounded-2xl">
                {settings.syncUserAvatar ? (
                  <img
                    src={settings.syncUserAvatar}
                    alt={settings.syncUserNickname || 'User'}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border border-indigo-500/30 shadow-md"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className={cn("w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-white text-lg sm:text-xl font-bold select-none bg-gradient-to-tr shadow-md", avatarBg)}>
                    {nicknameFirstChar}
                  </div>
                )}
                <div className="w-full flex-1 min-w-0 select-text">
                  <h4 className="text-sm font-bold text-foreground truncate">{settings.syncUserNickname}</h4>
                  <p className="text-[11px] text-foreground/50 font-sans truncate">{settings.syncUserEmail}</p>
                  <p className="text-[9px] text-foreground/35 font-mono truncate mt-0.5">UID: {settings.syncUserUuid}</p>
                </div>
                <Button
                  id="header-signout-btn"
                  variant="ghost"
                  onClick={handleSignOut}
                  className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer px-2.5 py-2 flex-shrink-0 rounded-lg h-auto w-full sm:w-auto"
                >
                  <LogOut className="w-3.5 h-3.5 mr-1" />
                  {zh ? '登出' : 'Sign Out'}
                </Button>
              </div>

              {/* Automatic Synchronisation Toggle */}
              <div className="p-3 sm:p-4 rounded-xl bg-foreground/5 border border-foreground/5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5 pr-2">
                    <Label htmlFor="auto-sync-status-auth" className="text-xs font-bold text-foreground">
                      {zh ? '开启全自动实时同步' : 'Full Automatic Sync'}
                    </Label>
                    <p className="text-[10px] sm:text-[11px] text-foreground/45 leading-relaxed font-sans">
                      {zh 
                        ? '开启后，添加/编辑书签及外观设定等，均会智能同步到云端数据库。'
                        : 'Bookmarks and style changes instantly saved on cloud servers.'}
                    </p>
                  </div>
                  <Switch
                    id="auto-sync-status-auth"
                    checked={settings.syncEnabled}
                    onCheckedChange={(checked) => updateSettings({ syncEnabled: checked })}
                  />
                </div>
              </div>

              {/* Cloud Overwrites Manual */}
              <div className="space-y-2 pt-1 border-t border-foreground/10">
                <Label className="text-xs font-bold text-foreground/80 pl-0.5">
                  {zh ? '手动云操作备份覆盖控制' : 'Manual Database Overwrite Commands'}
                </Label>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                  <Button
                    variant="outline"
                    className="text-xs py-4 sm:py-6 flex flex-col items-center justify-center gap-1 bg-background/40 hover:bg-background/60 cursor-pointer text-center"
                    onClick={handleManualPush}
                    disabled={manualSyncStatus === 'loading'}
                  >
                    <CloudUpload className="w-4 h-4 text-emerald-500" />
                    <span className="font-bold">{zh ? '数据上传覆盖' : 'Push to Cloud'}</span>
                  </Button>

                  <Button
                    variant="outline"
                    className="text-xs py-4 sm:py-6 flex flex-col items-center justify-center gap-1 bg-background/40 hover:bg-background/60 cursor-pointer text-center"
                    onClick={handleManualPull}
                    disabled={manualSyncStatus === 'loading'}
                  >
                    <CloudDownload className="w-4 h-4 text-sky-500" />
                    <span className="font-bold">{zh ? '数据拉取覆盖' : 'Pull from Cloud'}</span>
                  </Button>
                </div>

                {manualSyncMessage && (
                  <div className={cn(
                    "p-3 rounded-xl text-xs flex items-center gap-2 border mt-2",
                    manualSyncStatus === 'success' && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                    manualSyncStatus === 'error' && "bg-destructive/10 text-destructive border-destructive/20",
                    manualSyncStatus === 'loading' && "bg-foreground/5 text-foreground/70 border-foreground/10"
                  )}>
                    {manualSyncStatus === 'success' && <Check className="w-4 h-4 flex-shrink-0" />}
                    {manualSyncStatus === 'error' && <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
                    {manualSyncStatus === 'loading' && <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />}
                    <span className="leading-snug">{manualSyncMessage}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
