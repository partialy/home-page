import React from 'react';
import { motion } from 'motion/react';
import { Palette, Moon, Sun, Monitor, Image as ImageIcon } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { Theme, BackgroundStyle } from '../types';
import { translations } from '../lib/translations';
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ThemeDropdown() {
  const { settings, updateSettings } = useSettings();
  const t = translations[settings.language];

  const presetThemes = [
    { name: t.aurora, theme: 'dark', background: 'mesh' },
    { name: t.ocean, theme: 'dark', background: 'gradient-2' },
    { name: t.sunset, theme: 'light', background: 'gradient-3' },
    { name: t.minimalLight, theme: 'light', background: 'solid' },
    { name: t.minimalDark, theme: 'dark', background: 'solid' },
  ] as const;

  const applyPreset = (theme: Theme, background: BackgroundStyle) => {
    updateSettings({ theme, background });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger 
        render={
          <motion.button 
            whileHover={{ scale: 1.1, rotate: 5 }}
            whileTap={{ scale: 0.9 }}
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "h-12 w-12 rounded-full glass glass-hover cursor-pointer")}
          >
            <Palette className="h-6 w-6 text-foreground/80" />
          </motion.button>
        }
      />
      <DropdownMenuContent align="end" className="w-56 glass-panel border-none bg-background/80 dark:bg-background/80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.presetThemes}</DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-foreground/10" />
          {presetThemes.map((preset) => (
            <DropdownMenuItem 
              key={preset.name}
              onClick={() => applyPreset(preset.theme, preset.background)}
              className="cursor-pointer focus:bg-foreground/10"
            >
              <div className="flex items-center gap-2">
                <div className={`w-4 h-4 rounded-full border border-foreground/20 ${
                  preset.theme === 'dark' ? 'bg-slate-900' : 'bg-slate-100'
                }`} />
                {preset.name}
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="bg-foreground/10" />
        
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="focus:bg-foreground/10">
            <Monitor className="mr-2 h-4 w-4" />
            <span>{t.colorMode}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="glass-panel border-none bg-background/80 dark:bg-background/80">
            <DropdownMenuGroup>
              {(['light', 'dark', 'system'] as const).map((theme) => (
                <DropdownMenuItem 
                  key={theme} 
                  onClick={() => updateSettings({ theme })}
                  className="cursor-pointer focus:bg-foreground/10 capitalize"
                >
                  {theme === 'light' && <Sun className="mr-2 h-4 w-4" />}
                  {theme === 'dark' && <Moon className="mr-2 h-4 w-4" />}
                  {theme === 'system' && <Monitor className="mr-2 h-4 w-4" />}
                  {t[theme as keyof typeof t]}
                  {settings.theme === theme && <span className="ml-auto text-xs">✓</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="focus:bg-foreground/10">
            <ImageIcon className="mr-2 h-4 w-4" />
            <span>{t.background}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="glass-panel border-none bg-background/80 dark:bg-background/80">
            <DropdownMenuGroup>
              {(['gradient-1', 'gradient-2', 'gradient-3', 'mesh', 'solid'] as const).map((bg) => (
                <DropdownMenuItem 
                  key={bg} 
                  onClick={() => updateSettings({ background: bg })}
                  className="cursor-pointer focus:bg-foreground/10 capitalize"
                >
                  {bg.includes('gradient') ? t.gradient : t[bg as keyof typeof t] || bg}
                  {bg.includes('gradient') && ` ${bg.split('-')[1]}`}
                  {settings.background === bg && <span className="ml-auto text-xs">✓</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

      </DropdownMenuContent>
    </DropdownMenu>
  );
}
