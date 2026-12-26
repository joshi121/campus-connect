import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../api';
import { fetchWithCache, readLocalCache, writeLocalCache } from '../lib/cache';

export default function NotificationsPanel({ fullPage = false, onUnreadChange }) {
  const cached = readLocalCache('notifications:me');
  const [notifications, setNotifications] = useState(cached?.notifications || []);
  const [unreadCount, setUnreadCount] = useState(cached?.unreadCount || 0);
  const [open, setOpen] = useState(fullPage);

  async function load() {
    try {
      const data = await fetchWithCache('notifications:me', async () => {
        const r = await api.get('/notifications');
        return {
          notifications: r.data.notifications || [],
          unreadCount: r.data.unreadCount || 0,
        };
      });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
      onUnreadChange?.(data.unreadCount);
    } catch {
      // ignore silently
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => {
        const nextList = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
        setUnreadCount((c) => {
          const next = Math.max(0, c - 1);
          writeLocalCache('notifications:me', { notifications: nextList, unreadCount: next });
          onUnreadChange?.(next);
          return next;
        });
        return nextList;
      });
    } catch {
      // ignore
    }
  }

  async function markAllRead() {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => {
        const nextList = prev.map((n) => ({ ...n, read: true }));
        writeLocalCache('notifications:me', { notifications: nextList, unreadCount: 0 });
        return nextList;
      });
      setUnreadCount(0);
      onUnreadChange?.(0);
    } catch {
      // ignore
    }
  }

  const isExpanded = fullPage || open;

  return (
    <div className="dash-panel">
      <div className="panel-heading" style={{ marginBottom: isExpanded ? 14 : 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Bell size={18} />
          <div>
            <div className="eyebrow">INBOX & UPDATES</div>
            <h2 style={{ margin: 0 }}>
              Notifications{' '}
              {unreadCount > 0 && (
                <span className="count-chip" style={{ marginLeft: 8 }}>
                  {unreadCount} new
                </span>
              )}
            </h2>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-quiet btn-xs" onClick={markAllRead}>
              <CheckCheck size={14} /> Mark all read
            </button>
          )}
          {!fullPage && (
            <button
              type="button"
              className="btn btn-dark btn-xs"
              onClick={() => setOpen((o) => !o)}
            >
              {open ? 'Hide' : `View (${notifications.length})`}
            </button>
          )}
        </div>
      </div>

      {isExpanded && (
        <div style={{ display: 'grid', gap: 10 }}>
          {notifications.length === 0 ? (
            <div className="empty-inline">No notifications yet.</div>
          ) : (
            notifications.map((n) => {
              const borderColor =
                n.type === 'SUCCESS'
                  ? '#16a34a'
                  : n.type === 'WARNING'
                    ? '#d97706'
                    : 'rgba(15, 23, 42, 0.14)';
              return (
                <div
                  key={n.id}
                  onClick={() => !n.read && markRead(n.id)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: `1.5px solid ${n.read ? 'rgba(15,23,42,0.08)' : borderColor}`,
                    background: n.read ? 'rgba(15,23,42,0.02)' : '#fff',
                    cursor: n.read ? 'default' : 'pointer',
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <b style={{ fontSize: '0.95rem' }}>{n.title}</b>
                    <small style={{ opacity: 0.6 }}>
                      {new Date(n.createdAt).toLocaleDateString('en-IN')}
                      {!n.read ? ' · New' : ''}
                    </small>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', opacity: 0.8 }}>{n.body}</p>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
