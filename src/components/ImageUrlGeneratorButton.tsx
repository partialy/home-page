import { useRef, useState, type ChangeEvent } from 'react';
import { AlertTriangle, Check, Copy, ImagePlus, Loader2, Lock, Upload } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const IMAGE_HOST = 'https://image.yixivip.top';
const IMAGE_UPLOAD_ENDPOINT = `${IMAGE_HOST}/upload`;

type ImageUrlKey = 'full' | 'thumb' | 'cover';

type ImageUploadResult = {
  fullUrl: string;
  thumbUrl: string;
  coverUrl: string;
  width: number;
  height: number;
};

type ImageUploadResponse = {
  code?: number;
  msg?: string;
  success?: boolean;
  data?: {
    src?: string;
    width?: number;
    height?: number;
    thumb_src?: string;
    cover_src?: string;
  } | null;
};

function buildImageUrl(path?: string) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${IMAGE_HOST}${path}`;
}

function parseUploadResult(result: ImageUploadResponse): ImageUploadResult | null {
  if (!result.success || !result.data?.src || !result.data.thumb_src || !result.data.cover_src) return null;

  return {
    fullUrl: buildImageUrl(result.data.src),
    thumbUrl: buildImageUrl(result.data.thumb_src),
    coverUrl: buildImageUrl(result.data.cover_src),
    width: result.data.width || 0,
    height: result.data.height || 0,
  };
}

/**
 * 首页右上角图片 URL 生成器弹窗按钮。
 */
export function ImageUrlGeneratorButton() {
  const { settings, isLoggedIn, authToken } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImageUploadResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<ImageUrlKey | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const zh = settings.language === 'zh';

  const copyUrl = async (key: ImageUrlKey, url: string) => {
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setError(zh ? '复制失败，请手动复制链接。' : 'Copy failed. Please copy the URL manually.');
    }
  };

  const saveImageUrlRecord = async (fileName: string, imageUrls: ImageUploadResult) => {
    if (!authToken) {
      throw new Error(zh ? '登录状态无效，无法保存上传记录。' : 'Invalid login state. Failed to save upload record.');
    }

    const response = await fetch('/api/image-url-records', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        fileName,
        fullUrl: imageUrls.fullUrl,
        thumbUrl: imageUrls.thumbUrl,
        coverUrl: imageUrls.coverUrl,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || (zh ? '保存上传记录失败。' : 'Failed to save upload record.'));
    }
  };

  const uploadImage = async (file: File) => {
    setError('');
    setResult(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(IMAGE_UPLOAD_ENDPOINT, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json() as ImageUploadResponse;
      const parsed = parseUploadResult(data);

      if (response.ok && parsed) {
        setResult(parsed);
        try {
          await saveImageUrlRecord(file.name, parsed);
        } catch (recordErr: any) {
          setError(recordErr.message || (zh ? '图片已上传，但记录保存失败。' : 'Image uploaded, but the record was not saved.'));
        }
        return;
      }

      setError(data.msg || (zh ? '上传接口返回缺少图片地址。' : 'The upload response is missing image URLs.'));
    } catch (err: any) {
      setError(zh ? `网络错误: ${err.message}` : `Network error: ${err.message}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isLoggedIn) {
      setError(zh ? '请先登录后再上传图片。' : 'Please sign in before uploading images.');
      e.target.value = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      setError(zh ? '请选择图片文件。' : 'Please select an image file.');
      e.target.value = '';
      return;
    }

    void uploadImage(file);
  };

  const openFilePicker = () => {
    if (!isLoggedIn) {
      setError(zh ? '请先登录后再上传图片。' : 'Please sign in before uploading images.');
      return;
    }
    fileInputRef.current?.click();
  };

  const renderUrlRow = (label: string, key: ImageUrlKey, url: string) => {
    if (!url) return null;

    return (
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-foreground/55">{label}</div>
        <div className="flex gap-2">
          <Input
            value={url}
            readOnly
            className="h-9 min-w-0 bg-foreground/5 border-foreground/10 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void copyUrl(key, url)}
            className="h-9 w-9 shrink-0 cursor-pointer"
            title={zh ? '复制链接' : 'Copy URL'}
          >
            {copiedKey === key ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(true)}
        className="h-10 w-10 sm:h-12 sm:w-12 rounded-full glass glass-hover cursor-pointer"
        title={zh ? '图片 URL 生成器' : 'Image URL Generator'}
      >
        <ImagePlus className="h-5 w-5 text-foreground/80" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-lg w-full glass-panel border border-foreground/10 bg-background/95 text-foreground p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-primary" />
              <span>{zh ? '图片 URL 生成器' : 'Image URL Generator'}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-foreground/55">
              {zh ? '上传图片后生成可复制的直链。' : 'Upload an image to generate copyable direct URLs.'}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 pt-1">
            <button
              type="button"
              onClick={openFilePicker}
              disabled={uploading || !isLoggedIn}
              className={cn(
                "flex min-h-[116px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-foreground/15 bg-foreground/5 px-4 py-5 text-center transition-colors",
                isLoggedIn && !uploading ? "cursor-pointer hover:bg-foreground/10" : "cursor-not-allowed opacity-70"
              )}
            >
              {uploading ? (
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              ) : isLoggedIn ? (
                <Upload className="h-6 w-6 text-foreground/70" />
              ) : (
                <Lock className="h-6 w-6 text-foreground/55" />
              )}
              <span className="text-sm font-medium text-foreground/80">
                {uploading
                  ? (zh ? '正在上传...' : 'Uploading...')
                  : isLoggedIn
                    ? (zh ? '选择图片上传' : 'Choose Image')
                    : (zh ? '登录后可上传图片' : 'Sign in to upload images')}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
              disabled={!isLoggedIn || uploading}
            />

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                <div className="flex flex-col items-center gap-2 rounded-xl border border-foreground/10 bg-foreground/5 p-3">
                  <img
                    src={result.fullUrl}
                    alt={zh ? '上传图片预览' : 'Uploaded image preview'}
                    className="max-h-52 max-w-full rounded-lg object-contain"
                    referrerPolicy="no-referrer"
                  />
                  {(result.width > 0 || result.height > 0) && (
                    <span className="text-[11px] text-foreground/50">
                      {result.width} x {result.height}
                    </span>
                  )}
                </div>

                {renderUrlRow(zh ? '完整图片地址' : 'Full Image URL', 'full', result.fullUrl)}
                {renderUrlRow(zh ? '缩略图地址' : 'Thumbnail URL', 'thumb', result.thumbUrl)}
                {renderUrlRow(zh ? '封面图地址' : 'Cover URL', 'cover', result.coverUrl)}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
