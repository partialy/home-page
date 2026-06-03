import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, type Variants } from 'motion/react';
import * as Icons from 'lucide-react';
import { AppItem } from '../types';
import { useSettings } from '../context/SettingsContext';
import { translations } from '../lib/translations';
import { AppFormDialog } from './AppFormDialog';
import { openUrlInWindow } from '../lib/win';

interface AppCardProps {
  app: AppItem;
  index: number;
  key?: React.Key;
  isDragging?: boolean;
  onDragStart?: (appId: string) => void;
  onDragOver?: (appId: string) => void;
  onDrop?: (appId: string) => void;
  onDragEnd?: () => void;
}

export function AppCard({ app, index, isDragging = false, onDragStart, onDragOver, onDrop, onDragEnd }: AppCardProps) {
  const { settings, updateSettings, canEditSettings } = useSettings();
  const t = translations[settings.language];

  const [showMenu, setShowMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const [showCopied, setShowCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);
  const didDragRef = useRef(false);

  const handleSave = (updatedApp: AppItem) => {
    if (!canEditSettings) return;
    const updatedApps = settings.apps.map(a => a.id === app.id ? updatedApp : a);
    updateSettings({ apps: updatedApps });
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isEditing || !canEditSettings) return;
    openMenuAt(e.clientX, e.clientY);
  };

  const openMenuAt = (clientX: number, clientY: number, preferAbove = false) => {
    const menuWidth = 170;
    const menuHeight = 190;
    let x = clientX;
    let y = preferAbove ? clientY - menuHeight - 10 : clientY;

    if (x + menuWidth > window.innerWidth) {
      x = window.innerWidth - menuWidth - 8;
    }
    if (y + menuHeight > window.innerHeight) {
      y = window.innerHeight - menuHeight - 8;
    }

    x = Math.max(8, x);
    y = Math.max(8, y);

    setMenuPos({ x, y });
    setShowMenu(true);
  };

  const isTouchLayout = () => {
    return window.matchMedia('(max-width: 1023px)').matches;
  };

  const openApp = () => {
    if (isTouchLayout()) {
      window.open(app.url, '_blank', 'noopener,noreferrer');
      return;
    }

    openUrlInWindow(app.url, app.title, settings.windowFrameStyle);
  };

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isTouchLayout() || e.pointerType === 'mouse' || isEditing) return;

    didLongPressRef.current = false;
    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      didLongPressRef.current = true;
      openMenuAt(e.clientX, e.clientY, true);
    }, 520);
  };

  const handlePointerEnd = () => {
    clearLongPressTimer();
  };

  const handleDragStart = (e: React.DragEvent) => {
    if (!canEditSettings || isEditing || showMenu) {
      e.preventDefault();
      return;
    }

    didDragRef.current = true;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', app.id);
    onDragStart?.(app.id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    onDragOver?.(app.id);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDrop?.(app.id);
  };

  const handleDragEnd = () => {
    onDragEnd?.();
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 0);
  };

  const renderIcon = () => {
    if (app.iconType === 'built-in') {
      const IconComponent = (Icons as any)[app.iconValue] || Icons.Box;
      return <IconComponent className={`${iconSizeClasses[settings.gridSize]} drop-shadow-sm`} strokeWidth={1.5} />;
    }

    return (
      <img 
        src={app.iconValue} 
        alt={app.title} 
        className={`${iconSizeClasses[settings.gridSize]} object-contain rounded-lg`}
        referrerPolicy="no-referrer"
      />
    );
  };

  const sizeClasses = {
    small: 'w-14 h-14 sm:w-16 sm:h-16 lg:w-24 lg:h-24',
    medium: 'w-16 h-16 sm:w-20 sm:h-20 lg:w-32 lg:h-32',
    large: 'w-20 h-20 sm:w-24 sm:h-24 lg:w-40 lg:h-40',
  };

  const iconSizeClasses = {
    small: 'w-5 h-5 sm:w-6 sm:h-6 lg:w-10 lg:h-10',
    medium: 'w-6 h-6 sm:w-7 sm:h-7 lg:w-12 lg:h-12',
    large: 'w-8 h-8 sm:w-9 sm:h-9 lg:w-16 lg:h-16',
  };

  const textClasses = {
    small: 'text-[10px] sm:text-[11px] lg:text-sm',
    medium: 'text-[11px] sm:text-xs lg:text-base',
    large: 'text-xs sm:text-sm lg:text-lg',
  };

  const variants: Variants = {
    initial: { opacity: 0, scale: 0.8, y: 20 },
    animate: { 
      opacity: 1, 
      scale: 1, 
      y: 0,
      transition: {
        duration: 0.4,
        delay: index * 0.05,
        type: "spring",
        stiffness: 260,
        damping: 20
      }
    },
    hover: { 
      scale: 1.08,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 15,
        delay: 0
      }
    },
    tap: { scale: 0.95 }
  };

  return (
    <>
      <motion.div
        id={`app-card-${app.id}`}
        role="link"
        tabIndex={0}
        variants={variants}
        initial="initial"
        animate="animate"
        whileHover="hover"
        whileTap="tap"
        onClick={(e) => {
          e.preventDefault();
          if (didDragRef.current) {
            didDragRef.current = false;
            return;
          }
          if (didLongPressRef.current) {
            didLongPressRef.current = false;
            return;
          }
          openApp();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            openApp();
          }
        }}
        onContextMenu={handleContextMenu}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        draggable={canEditSettings && !isEditing && !showMenu}
        onDragStartCapture={handleDragStart}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onDragEndCapture={handleDragEnd}
        className={`relative flex flex-col items-center justify-center gap-2 lg:gap-3 glass glass-hover rounded-2xl lg:rounded-3xl cursor-pointer group transition-opacity ${isDragging ? 'opacity-45 ring-2 ring-primary/45' : ''} ${sizeClasses[settings.gridSize]}`}
      >
        <div className="p-1.5 sm:p-2 lg:p-3 rounded-2xl transition-colors duration-300 group-hover:bg-white/20 dark:group-hover:bg-black/20 text-foreground/80">
          {renderIcon()}
        </div>
        <span className={`font-medium text-foreground/80 group-hover:text-foreground transition-colors px-2 text-center truncate w-full ${textClasses[settings.gridSize]}`}>
          {app.title}
        </span>
      </motion.div>

      <AnimatePresence>
        {showMenu && (
          <>
            <div 
              className="fixed inset-0 z-50 bg-black/5 dark:bg-white/5 backdrop-blur-[0.5px]" 
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowMenu(false);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowMenu(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.12, ease: "easeOut" }}
              className="fixed bg-background/95 border border-foreground/10 rounded-2xl p-1.5 shadow-2xl z-[100] min-w-[170px] text-sm flex flex-col focus:outline-none select-none"
              style={{ top: menuPos.y, left: menuPos.x }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openUrlInWindow(app.url, app.title, settings.windowFrameStyle);
                  setShowMenu(false);
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-foreground/80 hover:text-foreground hover:bg-foreground/10 rounded-xl text-left font-medium transition-colors cursor-pointer"
              >
                <Icons.Play className="w-4 h-4 opacity-75" />
                <span>{t.open}</span>
              </button>
              
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openUrlInWindow(app.url, app.title, settings.windowFrameStyle);
                  setShowMenu(false);
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-foreground/80 hover:text-foreground hover:bg-foreground/10 rounded-xl text-left font-medium transition-colors cursor-pointer"
              >
                <Icons.AppWindow className="w-4 h-4 opacity-75" />
                <span>{t.openNewTab}</span>
              </button>

              {canEditSettings && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    setIsEditing(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-foreground/80 hover:text-foreground hover:bg-foreground/10 rounded-xl text-left font-medium transition-colors cursor-pointer"
                >
                  <Icons.Edit2 className="w-4 h-4 opacity-75" />
                  <span>{t.edit}</span>
                </button>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(app.url);
                  setShowCopied(true);
                  setTimeout(() => setShowCopied(false), 2000);
                  setShowMenu(false);
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-foreground/80 hover:text-foreground hover:bg-foreground/10 rounded-xl text-left font-medium transition-colors cursor-pointer"
              >
                <Icons.Link className="w-4 h-4 opacity-75" />
                <span>{t.copyLink}</span>
              </button>

              {canEditSettings && <div className="h-[1px] bg-foreground/10 my-1.5" />}

              {canEditSettings && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    updateSettings({ apps: settings.apps.filter(a => a.id !== app.id) });
                    setShowMenu(false);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-red-500 hover:text-red-600 hover:bg-red-500/15 rounded-xl text-left font-medium transition-colors cursor-pointer"
                >
                  <Icons.Trash2 className="w-4 h-4" />
                  <span>{t.delete}</span>
                </button>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCopied && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -30 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-emerald-500 text-white px-4 py-2.5 rounded-full shadow-2xl text-xs font-semibold z-[110] flex items-center gap-2 border border-emerald-400/20 select-none cursor-default"
          >
            <Icons.Check className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>{settings.language === 'zh' ? '链接已成功复制！' : 'Link copied to clipboard!'}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AppFormDialog
        open={canEditSettings && isEditing}
        onOpenChange={setIsEditing}
        appToEdit={app}
        onSave={handleSave}
      />
    </>
  );
}
