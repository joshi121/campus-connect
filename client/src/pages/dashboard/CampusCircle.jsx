import React, { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { api } from '../../api';
import { readLocalCache, writeLocalCache } from '../../lib/cache';

export default function CampusCircle() {
  const [q, setQ] = useState('');
  const initialUsers = readLocalCache('users:list:');
  const [users, setUsers] = useState(initialUsers || []);
  const [loading, setLoading] = useState(!initialUsers);

  useEffect(() => {
    const key = `users:list:${q.trim().toLowerCase()}`;
    const cached = readLocalCache(key);
    if (cached) {
      setUsers(cached);
      setLoading(false);
    }
    const t = setTimeout(() => {
      if (!cached) setLoading(true);
      api
        .get('/users', { params: { q } })
        .then((r) => {
          const list = r.data.users || [];
          setUsers(list);
          writeLocalCache(key, list);
        })
        .catch(() => {
          if (!cached) setUsers([]);
        })
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="dash-panel">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">CAMPUS CIRCLE</div>
          <h2>
            People on <em>CampusConnect.</em>
          </h2>
        </div>
        <span className="count-chip">
          <Users size={11} style={{ verticalAlign: '-1px', marginRight: 5 }} />
          {users.length} members
        </span>
      </div>

      <div className="search-box" style={{ marginBottom: 18 }}>
        <Search size={18} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search registered users by name or college…"
        />
      </div>

      {loading ? (
        <div className="empty-inline">Finding campus members…</div>
      ) : users.length === 0 ? (
        <div className="empty-inline">No matching users found.</div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: 12,
          }}
        >
          {users.map((u) => {
            const initials = (u.name || 'U')
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            const isOrg = u.organizer?.status === 'APPROVED';
            const isSponsor = u.sponsor?.status === 'APPROVED';

            return (
              <div
                key={u.id}
                style={{
                  padding: 16,
                  borderRadius: 14,
                  border: '1px solid rgba(15, 23, 42, 0.1)',
                  background: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: '#111827',
                    color: '#d9f99d',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {initials}
                </div>
                <div style={{ minWidth: 0, display: 'grid', gap: 3 }}>
                  <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u.name}
                  </b>
                  <span style={{ fontSize: '0.84rem', opacity: 0.7 }}>
                    {u.college || 'MNIT Jaipur'}
                  </span>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
                    {isOrg && (
                      <span className="count-chip" style={{ fontSize: '0.7rem' }}>
                        Organizer
                      </span>
                    )}
                    {isSponsor && (
                      <span className="count-chip" style={{ fontSize: '0.7rem' }}>
                        Sponsor
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
