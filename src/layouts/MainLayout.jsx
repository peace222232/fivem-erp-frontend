import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

// Remembers whether the side menu is folded to icons (large screens).
const FOLD_KEY = 'fivem_sidebar_folded';

export default function MainLayout() {
  const { branch } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(FOLD_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FOLD_KEY, collapsed ? '1' : '0');
    } catch {
      /* private mode: just don't remember */
    }
  }, [collapsed]);

  // Close the phone menu when the window grows to desktop size.
  useEffect(() => {
    const onResize = () => window.innerWidth >= 1024 && setMobileOpen(false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar open={mobileOpen} collapsed={collapsed} onClose={() => setMobileOpen(false)} onExpand={() => setCollapsed(false)} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar onMenu={() => setMobileOpen(true)} collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
        <main className="flex-1 overflow-y-auto bg-background p-4 sm:p-6">
          {/* A new branch starts every page afresh, so nothing from the other branch stays on screen. */}
          <Outlet key={branch?.code} />
        </main>
      </div>
    </div>
  );
}
