import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Sun, Moon, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type NavItem = {
  section?: string;
  label: string;
  to: string;
  icon: React.ReactNode;
  end?: boolean;
};

interface Props {
  items: NavItem[];
  activeSection?: string;
}

export function AppSidebar({ items, activeSection }: Props) {
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const { t, i18n } = useTranslation();

  const logoTo = React.useMemo(() => {
    if (location.pathname.startsWith('/admin')) {
      return '/admin';
    }

    if (location.pathname.startsWith('/client')) {
      return '/client';
    }

    return '/';
  }, [location.pathname]);

  const isActive = (item: NavItem) => {
    if (activeSection && item.section) {
      return item.section === activeSection;
    }

    return item.end
      ? location.pathname === item.to
      : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  return (
    <>
      {/* Mobile top bar */}
      <div className="fixed top-0 left-0 right-0 z-30 md:hidden h-14 bg-card border-b border-t-border-primary flex items-center px-4 gap-2">
        <Link to={logoTo} className="flex items-center gap-2 flex-1">
          <img src="/icon.png" alt="PieBack" className="w-8 h-8 rounded-full shrink-0 object-cover" />
          <span className="text-body font-medium text-t-text-primary">{t('sidebar.appName')}</span>
        </Link>
        <button
          onClick={() => i18n.changeLanguage(i18n.language === 'ru' ? 'en' : 'ru')}
          className="p-2 text-t-text-secondary hover:text-t-text-primary transition-colors"
        >
          <span className="text-sm font-bold w-6 text-center block">{i18n.language === 'ru' ? 'EN' : 'RU'}</span>
        </button>
        <button
          onClick={toggle}
          className="p-2 text-t-text-secondary hover:text-t-text-primary transition-colors duration-150"
        >
          {theme === 'light' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
        </button>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden h-14 bg-card border-t border-t-border-primary">
        <div className="flex items-stretch h-full">
          {items.map(item => {
            const active = isActive(item);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
                  active ? 'text-t-yellow' : 'text-t-text-tertiary'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-medium leading-tight">{item.label}</span>
              </NavLink>
            );
          })}
          <button
            onClick={logout}
            className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-t-text-tertiary transition-colors"
          >
            <LogOut size={20} strokeWidth={1.5} />
            <span className="text-[10px] font-medium leading-tight">{t('sidebar.logout')}</span>
          </button>
        </div>
      </nav>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-[260px] md:h-screen md:sticky md:top-0 md:self-start bg-card border-r border-t-border-primary flex-shrink-0">
        <nav className="flex flex-col h-full">
          <Link
            to={logoTo}
            className="p-4 flex items-center gap-3 border-b border-t-border-primary sticky top-0 bg-card z-10"
          >
            <img src="/icon.png" alt="PieBack" className="w-9 h-9 rounded-full object-cover" />
            <span className="text-card-title text-t-text-primary">{t('sidebar.appName')}</span>
          </Link>

          <div className="flex-1 py-2 overflow-y-auto">
            {items.map(item => {
              const active = isActive(item);
              return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-4 py-3 text-body transition-colors duration-150 ${
                  active
                    ? 'bg-t-bg-secondary border-l-[3px] border-t-yellow text-t-text-primary font-medium'
                    : 'text-t-text-secondary hover:bg-t-bg-secondary border-l-[3px] border-transparent transition-colors'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
              );
            })}
          </div>

          <div className="p-4 border-t border-t-border-primary space-y-2 sticky bottom-0 bg-card">
            <button
              onClick={toggle}
              className="flex items-center gap-3 w-full px-2 py-2 rounded-lg text-body text-t-text-secondary hover:bg-t-bg-secondary transition-colors duration-150"
            >
              {theme === 'light' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
              <span>{theme === 'light' ? t('sidebar.darkMode') : t('sidebar.lightMode')}</span>
            </button>
            <button
              onClick={() => i18n.changeLanguage(i18n.language === 'ru' ? 'en' : 'ru')}
              className="flex items-center gap-3 w-full px-2 py-2 rounded-lg text-body text-t-text-secondary hover:bg-t-bg-secondary transition-colors"
            >
              <span className="text-base font-bold w-5 text-center">{i18n.language === 'ru' ? 'EN' : 'RU'}</span>
              <span>{t('sidebar.lang') === 'RU' ? 'Сменить язык' : 'Change language' }</span>
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-2 py-2 rounded-lg text-body text-t-text-secondary hover:bg-t-bg-secondary transition-colors"
            >
              <LogOut size={20} strokeWidth={1.5} />
              <span>{t('sidebar.logout')}</span>
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
}
