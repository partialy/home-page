import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useSettings } from '../context/SettingsContext';
import { Solar, Lunar } from 'lunar-typescript';
import { Cloud, Sun, CloudRain, CloudSnow, CloudLightning, Wind, MapPin } from 'lucide-react';

interface WeatherInfo {
  temp: number;
  condition: string;
  icon: React.ReactNode;
  city: string;
}

export function Clock() {
  const [time, setTime] = useState(new Date());
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const { settings } = useSettings();

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!settings.showWeather) {
      setWeather(null);
      return;
    }

    const fetchWeather = async () => {
      try {
        // 1. Get coordinates for the city
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(settings.city)}&count=1&language=en&format=json`);
        const geoData = await geoRes.json();
        
        if (!geoData.results || geoData.results.length === 0) return;
        
        const { latitude, longitude, name } = geoData.results[0];

        // 2. Get weather for coordinates
        const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
        const weatherData = await weatherRes.json();
        
        if (weatherData.current_weather) {
          const code = weatherData.current_weather.weathercode;
          let icon = <Cloud className="w-4 h-4" />;
          let condition = 'Cloudy';

          if (code === 0) { icon = <Sun className="w-4 h-4 text-yellow-500" />; condition = 'Clear'; }
          else if (code <= 3) { icon = <Cloud className="w-4 h-4 text-blue-400" />; condition = 'Partly Cloudy'; }
          else if (code <= 67) { icon = <CloudRain className="w-4 h-4 text-blue-500" />; condition = 'Rainy'; }
          else if (code <= 77) { icon = <CloudSnow className="w-4 h-4 text-slate-200" />; condition = 'Snowy'; }
          else if (code <= 99) { icon = <CloudLightning className="w-4 h-4 text-purple-500" />; condition = 'Stormy'; }

          setWeather({
            temp: Math.round(weatherData.current_weather.temperature),
            condition,
            icon,
            city: name
          });
        }
      } catch (error) {
        console.error('Failed to fetch weather:', error);
      }
    };

    fetchWeather();
    const weatherTimer = setInterval(fetchWeather, 30 * 60 * 1000); // Update every 30 mins
    return () => clearInterval(weatherTimer);
  }, [settings.showWeather, settings.city]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString(settings.language === 'zh' ? 'zh-CN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: settings.showSeconds ? '2-digit' : undefined,
      hour12: false,
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString(settings.language === 'zh' ? 'zh-CN' : 'en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  };

  const getLunarDate = (date: Date) => {
    if (!settings.showLunar || settings.language !== 'zh') return null;
    try {
      const solar = Solar.fromDate(date);
      const lunar = Lunar.fromSolar(solar);
      return `农历 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
    } catch (e) {
      return null;
    }
  };

  const lunarDate = getLunarDate(time);

  return (
    <motion.div 
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      transition={{ 
        duration: 0.8, 
        ease: "easeOut",
        scale: { type: "spring", stiffness: 300, damping: 20 }
      }}
      className="flex flex-col items-center justify-center mb-5 sm:mb-6 lg:mb-4 drop-shadow-sm select-none cursor-default"
    >
      {weather && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={{ scale: 1.1, y: -2 }}
          transition={{ type: "spring", stiffness: 400, damping: 15 }}
          className="flex items-center gap-2 lg:gap-3 px-2.5 lg:px-4 py-1 lg:py-1.5 rounded-full glass mb-2.5 lg:mb-3 text-foreground/80 text-[11px] lg:text-sm font-medium cursor-pointer"
        >
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3 h-3 opacity-60" />
            <span>{weather.city}</span>
          </div>
          <span className="opacity-30">|</span>
          <div className="flex items-center gap-1.5">
            {weather.icon}
            <span>{weather.temp}°C</span>
          </div>
        </motion.div>
      )}

      <motion.h1 
        whileHover={{ scale: 1.05 }}
        transition={{ type: "spring", stiffness: 300, damping: 15 }}
        className="text-[2.15rem] sm:text-4xl lg:text-8xl font-bold tracking-tighter tabular-nums text-transparent bg-clip-text bg-gradient-to-b from-foreground to-foreground/70 cursor-default leading-none"
      >
        {formatTime(time)}
      </motion.h1>
      
      <motion.div 
        whileHover={{ scale: 1.05 }}
        transition={{ type: "spring", stiffness: 300, damping: 15 }}
        className="flex flex-col items-center mt-2 lg:mt-2 cursor-default"
      >
        <p className="text-xs sm:text-sm lg:text-xl font-medium text-foreground/80 tracking-wide uppercase leading-snug">
          {formatDate(time)}
        </p>
        {lunarDate && (
          <p className="text-[11px] sm:text-xs lg:text-sm font-medium text-foreground/50 mt-1.5 lg:mt-0.5 leading-snug">
            {lunarDate}
          </p>
        )}
      </motion.div>
    </motion.div>
  );
}
