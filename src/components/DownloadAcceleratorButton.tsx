import { useState } from 'react';
import { AlertTriangle, Zap } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

/**
 * 首页右上角代理下载弹窗按钮。
 */
export function DownloadAcceleratorButton() {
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
      setError(settings.language === 'zh' ? '地址必须以 http 或 https 开头' : 'URL must start with http or https.');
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
        className="h-10 w-10 sm:h-12 sm:w-12 rounded-full glass glass-hover cursor-pointer"
        title={settings.language === 'zh' ? '加速下载' : 'Accelerated Download'}
      >
        <Zap className="h-5 w-5 text-foreground/80" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md w-full glass-panel border border-foreground/10 bg-background/95 text-foreground p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <span>{settings.language === 'zh' ? '加速下载' : 'Accelerated Download'}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-foreground/55">
              {settings.language === 'zh' ? '输入需要加速下载的文件地址。' : 'Enter the file URL that needs accelerated download.'}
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
              placeholder={settings.language === 'zh' ? '用于加速下载来自如 Github 等地址的文件' : 'URL to a file from Github or another site'}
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
                {settings.language === 'zh' ? '取消' : 'Cancel'}
              </Button>
              <Button type="button" onClick={handleConfirm} className="cursor-pointer">
                {settings.language === 'zh' ? '确定' : 'Confirm'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
