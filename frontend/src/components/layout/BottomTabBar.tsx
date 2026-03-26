import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useWebHaptics } from "web-haptics/react";

const tabs = [
  { to: '/client', icon: Home, labelKey: 'nav.home', end: true },
  { to: '/client/select', icon: LayoutGrid, labelKey: 'nav.selectCategories' },
  { to: '/client/progress', icon: TrendingUp, labelKey: 'nav.progress' },
] as const;

export function BottomTabBar() {
  const { t } = useTranslation();
  const location = useLocation();
  const haptic = useWebHaptics();

  const isActive = (to: string, end?: boolean) =>
    end ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`);

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <nav className="h-[56px] bg-m-bg border-t border-m-border flex items-center">
        {tabs.map(({ to, icon: Icon, labelKey, end }) => {
          const active = isActive(to, end);
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => {
                if (!active) haptic.trigger("selection");
              }}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 tap-highlight-none"
            >
              <motion.div
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              >
                <Icon
                  size={24}
                  strokeWidth={1.75}
                  className={active ? 'text-m-accent-strong' : 'text-m-text-secondary'}
                />
              </motion.div>
              <span
                className={`text-[10px] font-medium leading-tight transition-colors ${
                  active ? 'text-m-accent-strong' : 'text-m-text-secondary'
                }`}
              >
                {t(labelKey)}
              </span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
