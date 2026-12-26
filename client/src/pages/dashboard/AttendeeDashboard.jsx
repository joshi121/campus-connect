import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, Check, Search } from 'lucide-react';
import { api } from '../../api';
import {
  fetchWithCache,
  invalidateLocalCache,
  readLocalCache,
  writeLocalCache,
} from '../../lib/cache';
import FestCard from '../../components/FestCard';
import SponsorPitchModal from '../../components/SponsorPitchModal';

export default function AttendeeDashboard({ user }) {
  const initialAll = readLocalCache('fests:list:');
  const initialFollowed = readLocalCache('fests:following');
  const [tab, setTab] = useState('EXPLORE'); // 'EXPLORE' | 'SAVED' | 'UPDATES'
  const [q, setQ] = useState('');
  const [allFests, setAllFests] = useState(initialAll || []);
  const [followed, setFollowed] = useState(initialFollowed || []);
  const [connections, setConnections] = useState([]);
  const [pitchFest, setPitchFest] = useState(null);
  const [loading, setLoading] = useState(!initialAll);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const canSponsor =
    user?.sponsor?.status === 'APPROVED' ||
    (user?.role === 'SPONSOR' && user?.accountStatus === 'APPROVED');

  async function loadSaved(force = false) {
    try {
      if (force) invalidateLocalCache('fests:following');
      const saved = await fetchWithCache('fests:following', async () => {
        const r = await api.get('/fests/following');
        return r.data.fests || [];
      });
      setFollowed(saved);
      if (canSponsor) {
        const conns = await fetchWithCache('connections:sponsor', async () => {
          const c = await api.get('/connections?as=sponsor');
          return c.data.connections || [];
        });
        setConnections(conns);
      }
    } catch (e) {
      setError(e.message || 'Could not load your fests.');
    }
  }

  useEffect(() => {
    loadSaved();
  }, [canSponsor]);

  useEffect(() => {
    const key = `fests:list:${q.trim().toLowerCase()}`;
    const cached = readLocalCache(key);
    if (cached) {
      setAllFests(cached);
      setLoading(false);
      return undefined;
    }
    const t = setTimeout(() => {
      setLoading(true);
      fetchWithCache(key, async () => {
        const r = await api.get('/fests', { params: { q } });
        return r.data.fests || [];
      })
        .then((list) => setAllFests(list))
        .catch(() => setAllFests([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  async function unfollow(festId) {
    try {
      setError('');
      await api.delete(`/fests/${festId}/follow`);
      const next = followed.filter((f) => f.id !== festId);
      setFollowed(next);
      writeLocalCache('fests:following', next);
      setNotice('Fest removed from your saved list.');
    } catch (e) {
      setError(e.message || 'Could not unfollow fest.');
    }
  }

  const connectionFor = (festId) => connections.find((c) => c.festId === festId);
  const announcements = followed
    .flatMap((f) =>
      (f.announcements || []).map((a) => ({
        ...a,
        festName: f.name,
        festSlug: f.slug,
      }))
    )
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <>
      {notice && (
        <div className="form-notice">
          <Check size={16} />
          {notice}
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {[
          ['EXPLORE', `Explore Fests (${allFests.length})`],
          ['SAVED', `Saved Fests (${followed.length})`],
          ['UPDATES', `Live Updates (${announcements.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`btn btn-sm ${tab === key ? 'btn-dark' : 'btn-quiet'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'EXPLORE' && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">DISCOVER</div>
              <h2>
                Explore <em>fests.</em>
              </h2>
            </div>
            <span className="count-chip">{allFests.length} listed</span>
          </div>

          <div className="search-box" style={{ marginBottom: 18 }}>
            <Search size={18} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search fests, colleges, cities, or categories…"
            />
          </div>

          {loading ? (
            <div className="empty-inline">Finding fests…</div>
          ) : allFests.length ? (
            <div className="fest-grid">
              {allFests.map((f) => (
                <FestCard
                  key={f.id}
                  fest={f}
                  user={user}
                  connection={connectionFor(f.id)}
                  onSponsorClick={(target) => setPitchFest(target)}
                />
              ))}
            </div>
          ) : (
            <div className="empty-inline">No matching fests found.</div>
          )}
        </div>
      )}

      {tab === 'SAVED' && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">SAVED LINEUP</div>
              <h2>
                Your saved <em>fests.</em>
              </h2>
            </div>
            <span className="count-chip">{followed.length} saved</span>
          </div>

          {followed.length ? (
            <div className="fest-grid">
              {followed.map((f) => (
                <FestCard key={f.id} fest={f} user={user} onUnfollow={unfollow} />
              ))}
            </div>
          ) : (
            <div className="empty-inline">
              Fests you save will appear here for quick access.
            </div>
          )}
        </div>
      )}

      {tab === 'UPDATES' && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">FRESH FROM ORGANIZERS</div>
              <h2>
                Live <em>updates.</em>
              </h2>
            </div>
            <span className="count-chip">
              <Bell size={11} style={{ verticalAlign: '-1px', marginRight: 5 }} />
              {announcements.length} updates
            </span>
          </div>

          {announcements.length ? (
            announcements.map((a) => (
              <article className="announcement" key={a.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <b>{a.title}</b>
                  <Link to={`/fest/${a.festSlug}`} className="text-link">
                    {a.festName} <ArrowUpRight size={13} />
                  </Link>
                </div>
                <p>{a.body}</p>
                <small>{new Date(a.createdAt).toLocaleDateString('en-IN')}</small>
              </article>
            ))
          ) : (
            <div className="empty-inline">
              Announcements from fests you save will appear here.
            </div>
          )}
        </div>
      )}

      {pitchFest && (
        <SponsorPitchModal
          fest={pitchFest}
          onClose={() => setPitchFest(null)}
          onSent={(f) => {
            setNotice(`Sponsorship proposal sent to ${f.name}.`);
            loadSaved();
          }}
        />
      )}
    </>
  );
}
