import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Flame, MapPin } from 'lucide-react';
import { api } from '../../api';
import { fetchWithCache, readLocalCache } from '../../lib/cache';

function countdownLabel(dateStr) {
  if (!dateStr) return 'Soon';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  return `In ${diffDays} days`;
}

export default function UpcomingFests() {
  const initial = readLocalCache('fests:upcoming');
  const [fests, setFests] = useState(initial?.fests || []);
  const [events, setEvents] = useState(initial?.events || []);
  const [loading, setLoading] = useState(!initial);

  useEffect(() => {
    if (initial) return;
    fetchWithCache('fests:upcoming', async () => {
      const r = await api.get('/fests/upcoming');
      return { fests: r.data.fests || [], events: r.data.events || [] };
    })
      .then((data) => {
        setFests(data.fests);
        setEvents(data.events);
      })
      .catch(() => {
        setFests([]);
        setEvents([]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <div className="dash-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">NEXT 30 DAYS / SOONEST FIRST</div>
            <h2>
              Upcoming <em>fests.</em>
            </h2>
          </div>
          <span
            className="count-chip"
            style={{ background: '#dc2626', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Flame size={12} /> {fests.length} in next 30 days
          </span>
        </div>

        {loading ? (
          <div className="empty-inline">Loading upcoming fests…</div>
        ) : fests.length === 0 ? (
          <div className="empty-inline">
            No fests scheduled in the next 30 days yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {fests.map((f) => (
              <Link
                key={f.id}
                to={`/fest/${f.slug}`}
                style={{
                  padding: 16,
                  borderRadius: 14,
                  border: '1px solid rgba(15, 23, 42, 0.1)',
                  background: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                  flexWrap: 'wrap',
                  textDecoration: 'none',
                  color: 'inherit',
                }}
              >
                <div style={{ display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <b style={{ fontSize: '1.05rem' }}>{f.name}</b>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: '#fef2f2',
                        color: '#dc2626',
                        border: '1px solid #fecaca',
                      }}
                    >
                      {countdownLabel(f.startDate)}
                    </span>
                    {f.category && (
                      <span className="count-chip" style={{ fontSize: '0.72rem' }}>
                        {f.category}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.88rem', opacity: 0.74, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CalendarDays size={13} />
                      {new Date(f.startDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} />
                      {f.venue ? `${f.venue}, ${f.city}` : `${f.college}, ${f.city}`}
                    </span>
                  </div>
                </div>
                <span className="btn btn-dark btn-xs">
                  View fest <ArrowUpRight size={13} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {events.length > 0 && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">EVENT SCHEDULE / NEXT 30 DAYS</div>
              <h2>
                Upcoming <em>events.</em>
              </h2>
            </div>
            <span className="count-chip">{events.length} events</span>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {events.map((ev) => (
              <Link
                key={ev.id}
                to={`/fest/${ev.fest.slug}`}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid rgba(15, 23, 42, 0.09)',
                  background: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  textDecoration: 'none',
                  color: 'inherit',
                }}
              >
                <div style={{ display: 'grid', gap: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <b>{ev.name}</b>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: '#fef2f2',
                        color: '#dc2626',
                      }}
                    >
                      {countdownLabel(ev.startsAt)}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.85rem', opacity: 0.72 }}>
                    {ev.fest.name} ({ev.fest.college}) ·{' '}
                    {new Date(ev.startsAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {ev.venue ? ` · ${ev.venue}` : ''}
                  </span>
                </div>
                <ArrowUpRight size={15} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
