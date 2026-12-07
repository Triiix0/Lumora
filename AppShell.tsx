import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { History, LogOut, Menu, ScanSearch, Settings, X } from 'lucide-react';
import { LumoraLogo } from '@/components/LumoraLogo';
import { useAuth } from '@/lib/auth-context';

const navItems = [
  { to: '/workspace', label: 'Scanner', icon: ScanSearch },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Account', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-[100svh] bg-[#09090B] text-[#FAFAFA] flex flex-col md:flex-row">
      <header className="flex items-center justify-between h-16 px-4 border-b border-[#27272A] md:hidden">
        <Link to="/" aria-label="LUMORA home">
          <LumoraLogo />
        </Link>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded border border-[#27272A] text-[#E4E4E7] hover:text-[#FAFAFA]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </motion.button>
      </header>

      {mobileOpen && (
        <nav
          aria-label="Mobile workspace navigation"
          className="border-b border-[#27272A] bg-[#111114] px-4 py-3 space-y-1 md:hidden"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded px-3 py-2 text-[14px] ${
                    isActive
                      ? 'bg-[#18181B] text-[#FAFAFA] font-medium'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                  }`
                }
              >
                <Icon className="h-4 w-4" strokeWidth={1.6} />
                {item.label}
              </NavLink>
            );
          })}
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded px-3 py-2 text-[14px] text-[#A1A1AA] hover:text-[#FAFAFA]"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.6} />
              Sign out
            </button>
          )}
        </nav>
      )}

      <aside className="hidden md:flex md:w-[228px] md:shrink-0 md:flex-col border-r border-[#27272A] bg-[#09090B]">
        <div className="h-16 px-6 flex items-center border-b border-[#27272A]">
          <Link to="/" aria-label="LUMORA home">
            <LumoraLogo />
          </Link>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 rounded px-3 py-2 text-[14px] transition-colors ${
                    isActive
                      ? 'bg-[#111114] text-[#FAFAFA] font-medium'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#111114]/60'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-[#FACC15]"
                      />
                    )}
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#27272A] p-4 space-y-3">
          {user ? (
            <>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-[#FAFAFA]">{user.name}</div>
                <div className="truncate text-[12px] text-[#A1A1AA]">{user.email}</div>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleLogout}
                className="inline-flex w-full items-center gap-2 rounded border border-[#27272A] px-3 py-1.5 text-[13px] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#111114] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                Sign out
              </motion.button>
            </>
          ) : (
            <Link
              to="/auth"
              className="inline-flex w-full items-center justify-center rounded bg-[#FACC15] px-3 py-2 text-[13px] font-semibold text-[#09090B] hover:bg-[#EAB308]"
            >
              Sign in
            </Link>
          )}
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-[1220px] px-4 sm:px-8 py-6 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
