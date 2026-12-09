import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/authContextStore';
import { useToast } from '../../context/toastContext';
import {
  LayoutDashboard,
  Scan,
  MessageSquareWarning,
  History,
  FileText,
  BookOpen,
  Settings,
  ArrowLeft,
  ChevronRight,
  LogOut
} from 'lucide-react';

interface DashboardSidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile
}) => {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { showToast } = useToast();

  const userName = user?.name || 'Guest Analyst';
  const userSub = user?.email || 'Not signed in';
  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const navItems = [
    { name: 'Overview', path: '/dashboard', icon: LayoutDashboard, badge: null },
    { name: 'Media Analysis', path: '/dashboard/media', icon: Scan, badge: 'PRO' },
    { name: 'Scam Detection', path: '/dashboard/scam', icon: MessageSquareWarning, badge: 'LIVE' },
    { name: 'Analysis History', path: '/dashboard/history', icon: History, badge: null },
    { name: 'Reports & Dossiers', path: '/dashboard/reports', icon: FileText, badge: null },
    { name: 'Methodology', path: '/dashboard/methodology', icon: BookOpen, badge: null },
    { name: 'Settings', path: '/dashboard/settings', icon: Settings, badge: null }
  ];

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white/75 backdrop-blur-xl border-r border-[#D4D6D0]/90 transition-all duration-300 ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Top Logo */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#D4D6D0]/80">
          <Link to="/dashboard" className="flex items-center overflow-hidden" onClick={onCloseMobile}>
            <BrandLogo size="sm" theme="light" iconOnly={collapsed} />
          </Link>

          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-[4px] text-[#5C5F58] hover:text-[#141513] hover:bg-[#F3F4F0] border border-[#D4D6D0]"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronRight className={`w-4 h-4 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`} />
          </button>
        </div>

        {/* Stippled Forensic Engine Strip */}
        {!collapsed && (
          <div className="p-2.5 mx-3 my-3 rounded-[4px] tile-stipple-lime text-white flex items-center justify-between text-[10px] font-mono border border-[#141513]">
            <div className="flex items-center gap-2 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FA37] animate-pulse" />
              <span>FORENSIC CORE 4.2</span>
            </div>
            <span className="bg-[#D4FA37] text-[#141513] px-1.5 py-0.5 rounded-[2px] font-bold">
              ACTIVE
            </span>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/dashboard'
                ? location.pathname === '/dashboard'
                : location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/dashboard'}
                onClick={onCloseMobile}
                className={({ isActive: isMatch }) => `
                  group relative flex items-center gap-3 px-3 py-3 lg:py-2.5 min-h-[44px] lg:min-h-0 rounded-[4px] text-xs font-semibold transition-all duration-150 border
                  ${
                    isMatch
                      ? 'bg-[#D4FA37] text-[#141513] border-[#141513] shadow-[2px_2px_0px_#141513]'
                      : 'text-[#4A4D46] hover:text-[#141513] hover:bg-[#F3F4F0] border-transparent'
                  }
                `}
                title={collapsed ? item.name : undefined}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#141513]' : 'text-[#5C5F58] group-hover:text-[#141513]'
                  }`}
                />

                {!collapsed && <span className="truncate flex-1">{item.name}</span>}

                {!collapsed && item.badge && (
                  <span
                    className={`px-1.5 py-0.5 text-[9px] font-mono font-bold rounded-[2px] ${
                      isActive ? 'bg-[#141513] text-[#D4FA37]' : 'bg-[#EFEFE9] text-[#141513] border border-[#D4D6D0]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Actions: Back to Website & User Profile */}
        <div className="p-3 border-t border-[#D4D6D0] space-y-2 bg-[#F7F7F4]">
          <Link
            to="/"
            onClick={onCloseMobile}
            className={`flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] lg:min-h-0 rounded-[4px] text-xs font-semibold text-[#141513] bg-white hover:bg-[#EFEFE9] border border-[#141513] transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
            title="Back to Public Website"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Back to Website</span>}
          </Link>

          {!collapsed ? (
            <div className="p-2.5 rounded-[4px] bg-white border border-[#D4D6D0] flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[4px] bg-[#141513] flex items-center justify-center text-xs font-mono text-[#D4FA37] font-bold shrink-0">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-[#141513] block truncate">
                  {userName}
                </span>
                <span className="text-[10px] font-mono text-[#5C5F58] block truncate">
                  {userSub}
                </span>
              </div>
              {user && (
                <button
                  onClick={async () => {
                    await signOut();
                    showToast('Signed out from session.', 'info');
                  }}
                  title="Sign Out"
                  className="p-1.5 text-[#5C5F58] hover:text-[#DC2626] rounded-[4px]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex justify-center p-1">
              <div className="w-8 h-8 rounded-[4px] bg-[#141513] flex items-center justify-center text-xs font-mono text-[#D4FA37] font-bold">
                {initials}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
