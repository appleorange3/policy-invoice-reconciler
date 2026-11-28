/**
 * Main layout component with navigation sidebar.
 * Refined for precision and trust — enterprise finance aesthetic.
 */

import { useState, useEffect } from 'react';
import { useLocation, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  ClipboardList,
  UserCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { ViewMode } from '@/types';
import './Layout.css';

const NAV_ITEMS = [
  { mode: 'dashboard' as ViewMode, label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
  { mode: 'invoices' as ViewMode, label: 'Invoices', icon: FileText, href: '/invoices' },
  { mode: 'audit' as ViewMode, label: 'Audit Log', icon: ClipboardList, href: '/audit' },
  { mode: 'review' as ViewMode, label: 'Review Queue', icon: UserCheck, href: '/review' },
] as const;

export function Layout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  const location = useLocation();

  // Simulate backend health check
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await fetch('/api/health', { method: 'GET' });
        setBackendStatus(res.ok ? 'connected' : 'disconnected');
      } catch {
        setBackendStatus('disconnected');
      }
    };
    checkBackend();
    const interval = setInterval(checkBackend, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="layout">
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Main navigation">
        <div className="sidebar-header">
          {!collapsed && (
            <div className="logo">
              <span className="logo-mark" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="28" height="28" rx="6" fill="currentColor"/>
                  <path d="M8 10h12M8 14h12M8 18h7" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
                </svg>
              </span>
              <span className="logo-text">Invoice Reconciler</span>
            </div>
          )}
          <button
            className="collapse-btn"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ mode, label, icon: Icon, href }) => (
            <NavLink
              key={mode}
              to={href}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''} ${collapsed ? 'collapsed' : ''}`
              }
              title={collapsed ? label : undefined}
              aria-current={location.pathname.startsWith(href) ? 'page' : undefined}
            >
              <Icon size={18} className="nav-icon" aria-hidden="true" />
              {!collapsed && <span className="nav-label">{label}</span>}
              {collapsed && location.pathname.startsWith(href) && (
                <span className="nav-active-indicator" aria-hidden="true" />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {!collapsed && (
            <div className="status-indicator">
              <span
                className={`status-dot ${backendStatus}`}
                aria-hidden="true"
              />
              <span className="status-text">
                {backendStatus === 'connected' ? 'Backend connected' :
                 backendStatus === 'disconnected' ? 'Backend offline' : 'Checking…'}
              </span>
            </div>
          )}
        </div>
      </aside>

      <main className={`main-content ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {children}
      </main>
    </div>
  );
}