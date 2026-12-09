import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  ArrowLeft,
  Menu,
  ShieldAlert,
  ChevronRight,
  CheckCircle2,
  X,
  ArrowUpRight
} from 'lucide-react';
import { useAuth } from '../../context/authContextStore';
import { fetchUserForensicCases, PersistedForensicCase } from '../../services/forensicPersistence';

interface DashboardTopbarProps {
  onOpenMobileMenu: () => void;
  collapsed: boolean;
}

export const DashboardTopbar: React.FC<DashboardTopbarProps> = ({ onOpenMobileMenu }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [flaggedAlerts, setFlaggedAlerts] = useState<PersistedForensicCase[]>([]);
  const notifyContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (
        showNotifications &&
        notifyContainerRef.current &&
        !notifyContainerRef.current.contains(ev.target as Node)
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showNotifications]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetchUserForensicCases(user.id).then(({ cases }) => {
      if (!active) return;
      const highRisk = cases
        .filter((c) => c.riskLevel === 'critical' || c.riskLevel === 'high')
        .slice(0, 4);
      setFlaggedAlerts(highRisk);
    });
    return () => {
      active = false;
    };
  }, [user?.id, location.pathname]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/dashboard/history?q=${encodeURIComponent(trimmed)}` : '/dashboard/history');
  };

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const getBreadcrumbTitle = (seg: string) => {
    switch (seg) {
      case 'dashboard': return 'Dashboard';
      case 'media': return 'Media Analysis Studio';
      case 'scam': return 'Scam Intelligence Suite';
      case 'history': return 'Analysis History';
      case 'reports': return 'Forensic Reports';
      case 'methodology': return 'Methodology';
      case 'settings': return 'Settings';
      default: return seg;
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/75 backdrop-blur-xl border-b border-[#D4D6D0]/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
      {/* Left: Mobile Trigger & Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={onOpenMobileMenu}
          className="p-2 -ml-1 text-[#141513] lg:hidden rounded-[4px] min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-mono min-w-0 overflow-hidden">
          <Link to="/" className="hidden sm:inline text-[#6E716A] hover:text-[#141513] transition-colors shrink-0">
            DECEPTRA
          </Link>
          <ChevronRight className="hidden sm:inline w-3 h-3 text-[#A1A59C] shrink-0" />
          {pathSegments.map((seg, i) => {
            const isLast = i === pathSegments.length - 1;
            const fullPath = '/' + pathSegments.slice(0, i + 1).join('/');
            return (
              <React.Fragment key={seg}>
                {isLast ? (
                  <span className="font-semibold bg-[#D4FA37] text-[#141513] px-1.5 py-0.5 rounded-[2px] truncate">
                    {getBreadcrumbTitle(seg)}
                  </span>
                ) : (
                  <>
                    <Link to={fullPath} className="hidden sm:inline text-[#6E716A] hover:text-[#141513] shrink-0">
                      {getBreadcrumbTitle(seg)}
                    </Link>
                    <ChevronRight className="hidden sm:inline w-3 h-3 text-[#A1A59C] shrink-0" />
                  </>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Right: Live Global Search, Dynamic Alerts & Exit */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <form onSubmit={handleGlobalSearch} className="relative hidden md:block w-52 lg:w-64">
          <Search className="w-3.5 h-3.5 text-[#6E716A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search hash, ID, verdict..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search forensic cases"
            className="w-full pl-8 pr-3 py-1.5 bg-[#F7F7F4] border border-[#D4D6D0] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513] placeholder-[#82857D]"
          />
        </form>

        {/* Notifications Popover */}
        <div ref={notifyContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((v) => !v)}
            aria-expanded={showNotifications}
            aria-label="Forensic Alerts"
            className="p-2 rounded-[4px] bg-white border border-[#D4D6D0] hover:border-[#141513] text-[#141513] relative transition-colors cursor-pointer"
            title="Forensic Alerts"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#D4FA37] border border-[#141513]" />
          </button>

          {showNotifications && (
            <div
              role="region"
              aria-label="Real-Time Alerts"
              className="absolute right-0 top-full mt-2 w-[min(21rem,calc(100vw-24px))] rounded-[8px] glass-panel bg-white/95 border-[1.5px] border-[#141513] shadow-[6px_6px_0px_rgba(20,21,19,0.16)] p-4 z-50 animate-fade-in"
            >
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#D4D6D0]">
                <span className="text-xs font-mono font-bold text-[#141513]">REAL-TIME ALERTS</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold bg-[#D4FA37] text-[#141513] px-1.5 py-0.5 rounded-[2px]">
                    {flaggedAlerts.length > 0 ? `${flaggedAlerts.length} FLAGGED` : 'ALL CLEAR'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    aria-label="Close notifications"
                    className="p-0.5 rounded text-[#5C5F58] hover:text-[#141513] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 text-xs max-h-64 overflow-y-auto">
                {flaggedAlerts.length > 0 ? (
                  flaggedAlerts.map((alert) => {
                    const targetRoute =
                      alert.modality === 'scam'
                        ? `/dashboard/scam?case=${alert.id}`
                        : `/dashboard/media?case=${alert.id}`;
                    return (
                      <Link
                        key={alert.id}
                        to={targetRoute}
                        onClick={() => setShowNotifications(false)}
                        className="block p-2.5 rounded-[4px] bg-[#FEE2E2]/80 hover:bg-[#FEE2E2] border border-[#FCA5A5] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-1 text-[#991B1B] font-bold mb-1">
                          <span className="flex items-center gap-1.5 min-w-0 truncate">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{alert.title}</span>
                          </span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                        </div>
                        <p className="text-[11px] font-mono text-[#7F1D1D] truncate">
                          {alert.caseCode} • {alert.verdict} ({alert.authenticityScore}/100)
                        </p>
                      </Link>
                    );
                  })
                ) : (
                  <div className="p-2.5 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0]">
                    <div className="flex items-center gap-1.5 text-[#141513] font-bold mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      <span>Cloud Vault Active</span>
                    </div>
                    <p className="text-[11px] text-[#4A4D46]">
                      No high-risk synthetic or phishing incidents flagged in your personal history yet.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Back to Website */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-semibold text-white bg-[#141513] hover:bg-[#292B27] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#D4FA37]" />
          <span className="hidden sm:inline">Back to Website</span>
          <span className="sm:hidden">Exit</span>
        </Link>
      </div>
    </header>
  );
};
