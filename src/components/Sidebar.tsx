import React from 'react';
import { motion } from 'motion/react';
import { useSettings } from '../context/SettingsContext';
import { cn } from "@/lib/utils";
import { LayoutGrid } from 'lucide-react';

interface SidebarProps {
  activeCategoryId: string;
  onSelectCategory: (id: string) => void;
}

export function Sidebar({ activeCategoryId, onSelectCategory }: SidebarProps) {
  const { settings } = useSettings();

  return (
    <motion.div
      initial={{ x: -100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="fixed left-6 top-1/2 -translate-y-1/2 z-40 flex flex-col gap-4 p-3 rounded-2xl glass border-none shadow-2xl"
    >
      <motion.button
        whileHover={{ 
          scale: 1.15,
          rotate: -3,
        }}
        whileTap={{ scale: 0.95 }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 20,
          delay: 0
        }}
        onClick={() => onSelectCategory('all')}
        className={cn(
          "w-12 h-12 rounded-xl flex items-center justify-center group relative transition-colors duration-200 cursor-pointer",
          activeCategoryId === 'all' 
            ? "bg-primary text-primary-foreground shadow-lg" 
            : "text-foreground/60 bg-transparent hover:bg-foreground/5"
        )}
      >
        <LayoutGrid className="w-6 h-6" />
        <span className="absolute left-16 px-2 py-1 rounded bg-popover text-popover-foreground text-xs opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
          {settings.language === 'zh' ? '全部' : 'All'}
        </span>
      </motion.button>

      <div className="w-8 h-px bg-foreground/10 mx-auto" />

      {settings.categories.filter(c => c.id !== 'all').map((category) => (
        <motion.button
          key={category.id}
          whileHover={{ 
            scale: 1.15,
            rotate: 3,
          }}
          whileTap={{ scale: 0.95 }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 20,
            delay: 0
          }}
          onClick={() => onSelectCategory(category.id)}
          className={cn(
            "w-12 h-12 rounded-xl flex items-center justify-center group relative transition-colors duration-200 cursor-pointer",
            activeCategoryId === category.id 
              ? "bg-primary text-primary-foreground shadow-lg" 
              : "text-foreground/60 bg-transparent hover:bg-foreground/5"
          )}
        >
          <span className="text-sm font-bold uppercase">
            {category.name.substring(0, 2)}
          </span>
          <span className="absolute left-16 px-2 py-1 rounded bg-popover text-popover-foreground text-xs opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
            {category.name}
          </span>
        </motion.button>
      ))}
    </motion.div>
  );
}
