import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardTopbar } from './DashboardTopbar';

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] bg-[#EFEFEA] text-[#141513] flex relative">
      {/* Unified Semi-Transparent Stippled Green + Editorial Grain Atmospheric Backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-24 right-[6%] w-[500px] h-[500px] rounded-full opacity-42 tile-stipple-lime blur-[68px]"
        />
        <div
          className="absolute bottom-[6%] left-[18%] w-[480px] h-[480px] rounded-full opacity-34 bg-stipple-atmosphere blur-[72px]"
        />
      </div>
      <div className="bg-editorial-grid" />
      <div className="bg-grain-overlay" />

      {/* Sidebar */}
      <DashboardSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Workspace Frame */}
      <div
        className={`relative z-10 flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <DashboardTopbar
          collapsed={collapsed}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
