import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
import { AuthProtectedLink } from '../common/AuthProtectedLink';
import { useAuth } from '../../context/authContextStore';
import { useToast } from '../../context/toastContext';
import { ArrowUpRight, Menu, X, LogOut, LayoutDashboard, ChevronDown, Lock } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, signOut, openSignIn } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [userMenuOpen]);

  const navLinks = [
    { name: 'Home', href: '#hero' },
    { name: 'Repository', href: '#threat-landscape' },
    { name: 'Capabilities', href: '#capabilities' },
    { name: 'Methodology', href: '#how-it-works' },
    { name: 'Technology', href: '#technology' }
  ];

  const handleNavClick = (href: string) => {
    setMobileMenuOpen(false);
    const element = document.querySelector(href);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await signOut();
    showToast('Signed out successfully.', 'info');
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b ${
        scrolled
          ? 'bg-[#F7F7F4]/82 backdrop-blur-2xl border-[#141513]/12 shadow-[0_6px_28px_rgba(20,21,19,0.06)]'
          : 'bg-[#F4F4EF]/38 backdrop-blur-md border-[#141513]/8'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Crisp Geometric Brand Mark */}
        <Link to="/" className="group flex items-center min-w-0 shrink-0">
          <span className="inline-flex origin-left scale-[0.88] sm:scale-100 transition-transform">
            <BrandLogo size="md" theme="light" />
          </span>
        </Link>

        {/* Center: Clean Minimal Editorial Navigation Links */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className="px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] text-[#4A4D46] hover:text-[#141513] hover:bg-[#141513]/[0.045] rounded-full transition-colors"
            >
              {link.name}
            </a>
          ))}
        </nav>

        {/* Right: Minimal Auth Control + Primary Dashboard Pill */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {user ? (
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-expanded={userMenuOpen}
                className="h-9 pl-1.5 pr-3 rounded-full bg-white/75 hover:bg-white border border-[#141513]/15 text-xs font-semibold text-[#141513] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-[#141513] text-[#D4FA37] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="max-w-[116px] truncate">{user.name}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#5C5F58] transition-transform duration-200 ${
                    userMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl glass-panel bg-white/95 border border-[#141513]/20 shadow-[0_12px_32px_rgba(20,21,19,0.12)] p-2 z-50 animate-fade-in">
                  <div className="px-2.5 py-2 border-b border-[#E6E8E2] mb-1">
                    <div className="text-xs font-bold text-[#141513] truncate">{user.name}</div>
                    <div className="text-[10px] font-mono text-[#5C5F58] truncate">{user.email}</div>
                    <span className="inline-block mt-1 px-1.5 py-0.5 bg-[#DCF957] text-[#141513] text-[9px] font-mono font-bold uppercase rounded-[3px]">
                      {user.provider === 'google' ? 'Google Account' : 'Email Account'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate('/dashboard');
                    }}
                    className="w-full px-2.5 py-2 text-left text-xs font-medium text-[#141513] hover:bg-[#F3F4F0] rounded-lg flex items-center gap-2 cursor-pointer"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Open Dashboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full px-2.5 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEE2E2]/70 rounded-lg flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openSignIn()}
              className="h-9 px-3.5 rounded-full hover:bg-[#141513]/[0.05] text-xs font-semibold text-[#141513] transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}

          <AuthProtectedLink
            to="/dashboard"
            className="group h-9 inline-flex items-center gap-2 px-4 rounded-full text-xs font-semibold bg-[#141513] text-white hover:bg-[#262824] shadow-[0_2px_10px_rgba(20,21,19,0.12)] transition-all active:scale-[0.98]"
          >
            {user ? (
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FA37]" />
            ) : (
              <Lock className="w-3 h-3 text-[#D4FA37]" />
            )}
            <span>Dashboard</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#D4FA37] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </AuthProtectedLink>
        </div>

        {/* Mobile & Tablet Actions (< lg) */}
        <div className="flex lg:hidden items-center gap-1 sm:gap-1.5 shrink-0">
          <AuthProtectedLink
            to="/dashboard"
            className="px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold bg-[#141513] text-white inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
          >
            {user ? (
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FA37]" />
            ) : (
              <Lock className="w-3 h-3 text-[#D4FA37]" />
            )}
            <span>Dashboard</span>
          </AuthProtectedLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            className="p-1.5 sm:p-2 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center text-[#141513] rounded-full hover:bg-[#141513]/[0.05] cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Dropdown Drawer (< lg) */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#F7F7F4]/95 backdrop-blur-2xl border-b border-[#141513]/12 px-4 py-4 space-y-1 animate-fade-in">
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className="block px-3.5 py-2.5 text-sm font-medium text-[#141513] hover:bg-[#141513]/[0.05] rounded-xl transition-colors"
            >
              {link.name}
            </a>
          ))}
          <div className="pt-3 mt-2 border-t border-[#141513]/10 flex flex-col gap-2">
            {user ? (
              <div className="px-3.5 py-2.5 bg-white/80 border border-[#141513]/12 rounded-xl flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#141513] truncate">{user.name}</div>
                  <div className="text-[10px] font-mono text-[#5C5F58] truncate">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-xs font-semibold text-[#DC2626] px-2.5 py-1 rounded-lg hover:bg-[#FEE2E2]/60 shrink-0 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSignIn();
                }}
                className="w-full min-h-[44px] py-2.5 text-xs font-semibold border border-[#141513]/20 text-[#141513] bg-white/85 rounded-full cursor-pointer"
              >
                Sign In / Create Account
              </button>
            )}
            <AuthProtectedLink
              to="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full min-h-[44px] py-2.5 text-xs font-semibold bg-[#141513] text-white rounded-full flex items-center justify-center gap-1.5"
            >
              {!user && <Lock className="w-3.5 h-3.5 text-[#D4FA37]" />}
              <span>Open Dashboard</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#D4FA37]" />
            </AuthProtectedLink>
          </div>
        </div>
      )}
    </header>
  );
};
