import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarDays,
  Compass,
  Flame,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { fetchWithCache } from '../lib/cache';
import NotificationsPanel from '../components/NotificationsPanel';
import AttendeeDashboard from './dashboard/AttendeeDashboard';
import OrganizerDashboard from './dashboard/OrganizerDashboard';
import SponsorDashboard from './dashboard/SponsorDashboard';
import AdminDashboard from './dashboard/AdminDashboard';
import AdminSponsors from './dashboard/AdminSponsors';
import UpcomingFests from './dashboard/UpcomingFests';
import CampusCircle from './dashboard/CampusCircle';
import RoleGate from './dashboard/RoleGate';
import Explore from './Explore';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [section, setSection] = useState('home');
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN';
  const canOrg =
    user?.organizer?.status === 'APPROVED' ||
    (user?.role === 'ORGANIZER' && user?.accountStatus === 'APPROVED');
  const canSponsor =
    user?.sponsor?.status === 'APPROVED' ||
    (user?.role === 'SPONSOR' && user?.accountStatus === 'APPROVED');

  useEffect(() => {
    if (!user) return;
    fetchWithCache('notifications:me', async () => {
      const r = await api.get('/notifications');
      return {
        notifications: r.data.notifications || [],
        unreadCount: r.data.unreadCount || 0,
      };
    })
      .then((d) => setUnreadCount(d.unreadCount || 0))
      .catch(() => {});

    // Quietly prefetch common tabs into 5-min RAM + localStorage cache
    fetchWithCache('fests:upcoming', async () => {
      const r = await api.get('/fests/upcoming');
      return { fests: r.data.fests || [], events: r.data.events || [] };
    }).catch(() => {});

    if (!isAdmin) {
      fetchWithCache('users:list:', async () => {
        const r = await api.get('/users', { params: { q: '' } });
        return r.data.users || [];
      }).catch(() => {});
    }
  }, [user?.id, isAdmin]);

  if (!user) {
    return <div className="dashboard-wrap">Loading dashboard...</div>;
  }

  const initials = (user.name || 'U')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = isAdmin
    ? [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'upcoming', label: 'Upcoming Fests', icon: Flame, redTag: 'NEXT 30D' },
        { id: 'console', label: 'Admin Console', icon: ShieldCheck },
        { id: 'fests', label: 'Registered Fests', icon: Compass },
        { id: 'sponsors', label: 'Registered Sponsors', icon: Building2 },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
      ]
    : [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'upcoming', label: 'Upcoming Fests', icon: Flame, redTag: 'NEXT 30D' },
        { id: 'circle', label: 'Campus Circle', icon: Users },
        { id: 'organizer', label: 'Organizer Studio', icon: CalendarDays },
        { id: 'sponsor', label: 'Sponsor Hub', icon: Building2 },
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
      ];

  async function handleLogout() {
    await logout();
    nav('/');
  }

  function selectSection(id) {
    setSection(id);
    setMobileOpen(false);
  }

  const sidebarContent = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        justifyContent: 'space-between',
        gap: 20,
      }}
    >
      <div style={{ display: 'grid', gap: 18 }}>
        {/* Circular Profile */}
        <div
          style={{
            padding: 14,
            borderRadius: 14,
            border: '1px solid rgba(15, 23, 42, 0.08)',
            background: 'rgba(15, 23, 42, 0.025)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: '50%',
              background: '#111827',
              color: '#d9f99d',
              fontWeight: 700,
              fontSize: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div style={{ minWidth: 0, display: 'grid', gap: 2 }}>
            <b style={{ fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user.name}
            </b>
            <span style={{ fontSize: '0.78rem', opacity: 0.65, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user.email}
            </span>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4, alignItems: 'center' }}>
              <span
                className="dash-role"
                style={{
                  fontSize: '0.68rem',
                  padding: '4px 8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  lineHeight: 1,
                }}
              >
                {isAdmin ? 'ADMIN' : user.role === 'USER' ? 'MEMBER' : user.role}
              </span>
              {!isAdmin && canOrg && (
                <span
                  className="count-chip"
                  style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', lineHeight: 1 }}
                >
                  ORG
                </span>
              )}
              {!isAdmin && canSponsor && (
                <span
                  className="count-chip"
                  style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', lineHeight: 1 }}
                >
                  SPONSOR
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav style={{ display: 'grid', gap: 6 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`dash-nav-btn ${active ? 'active' : ''}`}
                onClick={() => selectSection(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 11,
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: active ? 600 : 500,
                  fontSize: '0.92rem',
                  textAlign: 'left',
                  background: active ? '#111827' : 'transparent',
                  color: active ? '#fff' : '#111827',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Icon size={17} />
                  {item.label}
                </span>
                {item.redTag && (
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: '#dc2626',
                      color: '#fff',
                      letterSpacing: '0.03em',
                    }}
                  >
                    {item.redTag}
                  </span>
                )}
                {item.badge > 0 && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: active ? '#d9f99d' : '#111827',
                      color: active ? '#111827' : '#fff',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Logout pinned at bottom */}
      <button
        type="button"
        onClick={handleLogout}
        className="btn btn-quiet btn-sm"
        style={{ justifyContent: 'flex-start', width: '100%' }}
      >
        <LogOut size={16} /> Logout
      </button>
    </div>
  );

  return (
    <div
      style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '20px 20px 48px',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 24,
      }}
    >
      {/* Mobile Sidebar Toggle */}
      <div className="dash-mobile-bar">
        <button
          type="button"
          className="btn btn-quiet btn-sm"
          onClick={() => setMobileOpen((o) => !o)}
        >
          {mobileOpen ? <X size={16} /> : <Menu size={16} />} Menu
        </button>
        <span className="dash-role">{isAdmin ? 'ADMIN' : 'CAMPUS'}</span>
      </div>

      <div className="dash-shell-grid">
        <aside className={`dash-sidebar ${mobileOpen ? 'open' : ''}`}>
          {sidebarContent}
        </aside>

        <section style={{ minWidth: 0 }}>
          {isAdmin ? (
            <>
              {section === 'home' && (
                <AdminDashboard view="home" onNavigate={(s) => selectSection(s)} />
              )}
              {section === 'upcoming' && <UpcomingFests />}
              {section === 'console' && (
                <AdminDashboard view="console" onNavigate={(s) => selectSection(s)} />
              )}
              {section === 'fests' && <Explore />}
              {section === 'sponsors' && <AdminSponsors />}
              {section === 'notifications' && (
                <NotificationsPanel fullPage onUnreadChange={setUnreadCount} />
              )}
            </>
          ) : (
            <>
              {section === 'home' && <AttendeeDashboard user={user} />}
              {section === 'upcoming' && <UpcomingFests />}
              {section === 'circle' && <CampusCircle />}
              {section === 'organizer' &&
                (canOrg ? <OrganizerDashboard /> : <RoleGate type="ORGANIZER" user={user} />)}
              {section === 'sponsor' &&
                (canSponsor ? <SponsorDashboard /> : <RoleGate type="SPONSOR" user={user} />)}
              {section === 'notifications' && (
                <NotificationsPanel fullPage onUnreadChange={setUnreadCount} />
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
