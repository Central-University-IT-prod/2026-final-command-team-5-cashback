import React from 'react';
import { AppSidebar, type NavItem } from './AppSidebar';

interface Props {
  children: React.ReactNode;
  navItems: NavItem[];
  activeSection?: string;
}

export function AppLayout({ children, navItems, activeSection }: Props) {
  return (
    <div className="flex min-h-screen w-full bg-transparent">
      <AppSidebar items={navItems} activeSection={activeSection} />
      <main className="flex-1 min-h-screen overflow-x-hidden pt-14 md:pt-0 pb-14 md:pb-0">
        {children}
      </main>
    </div>
  );
}
