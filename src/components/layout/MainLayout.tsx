import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import css from './MainLayout.module.css';

interface MainLayoutProps {
  children: ReactNode;
}

// Un solo layout para todas las pantallas (las pantallas abiertas viven dentro de <main>)
export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className={css.shell}>
      <Sidebar />
      <div className={css.content}>
        <Topbar />
        <main className={css.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
