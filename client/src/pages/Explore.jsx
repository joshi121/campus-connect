import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Search } from 'lucide-react';
import { api } from '../api';
import { fetchWithCache, invalidateLocalCachePrefix, readLocalCache } from '../lib/cache';
import { useAuth } from '../context/AuthContext';
import FestCard from '../components/FestCard';
import SponsorPitchModal from '../components/SponsorPitchModal';

export default function Explore() {
  const { user } = useAuth();
  const initialFests = readLocalCache('fests:list:');
  const [q, setQ] = useState('');
  const [fests, setFests] = useState(initialFests || []);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(!initialFests);
  const [pitchFest, setPitchFest] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const key = `fests:list:${q.trim().toLowerCase()}`;
    const cached = readLocalCache(key);
    if (cached) {
      setFests(cached);
      setLoading(false);
      return undefined;
    }
    const t = setTimeout(() => {
      setLoading(true);
      fetchWithCache(key, async () => {
        const r = await api.get('/fests', { params: { q } });
        return r.data.fests || [];
      })
        .then((list) => setFests(list))
        .catch(() => setFests([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const canSponsor =
    user?.sponsor?.status === 'APPROVED' ||
    (user?.role === 'SPONSOR' && user?.accountStatus === 'APPROVED');

  useEffect(() => {
    if (canSponsor) {
      api
        .get('/connections?as=sponsor')
        .then((r) => setConnections(r.data.connections || []))
        .catch(() => setConnections([]));
    } else {
      setConnections([]);
    }
  }, [canSponsor]);

  const connectionFor = (festId) =>
    connections.find((c) => c.festId === festId);

  async function handleAdminDeleteFest(fest) {
    if (
      !window.confirm(
        `Delete fest "${fest.name}"? The organizer's user account will remain unchanged.`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/admin/fests/${fest.id}`);
      invalidateLocalCachePrefix('fests:');
      setFests((prev) => prev.filter((item) => item.id !== fest.id));
      setNotice(`Deleted fest "${fest.name}" (organizer account unchanged).`);
    } catch (e) {
      setNotice(e.message || 'Could not delete fest.');
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-hero">
        <div className="eyebrow">THE CAMPUS CALENDAR / 001</div>
        <h1>
          Find your next
          <br />
          <em>big thing.</em>
        </h1>
        <p>
          {canSponsor
            ? 'Browse active college festivals, review audience reach, and pitch organizing teams directly.'
            : 'Discover college festivals, explore the lineup and make a plan worth showing up for.'}
        </p>
      </div>

      {notice && (
        <div className="form-notice">
          <Check size={16} />
          {notice}
        </div>
      )}

      <div className="explore-toolbar">
        <div className="search-box">
          <Search size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search fests, colleges or cities…"
          />
        </div>
        <span>
          {fests.length} {fests.length === 1 ? 'fest' : 'fests'} listed
        </span>
      </div>

      {loading ? (
        <div className="loading-state">Finding campus stories…</div>
      ) : fests.length ? (
        <div className="fest-grid explore-grid">
          {fests.map((f) => (
            <FestCard
              key={f.id}
              fest={f}
              user={user}
              connection={connectionFor(f.id)}
              onSponsorClick={(target) => setPitchFest(target)}
              onAdminDelete={user?.role === 'ADMIN' ? handleAdminDeleteFest : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-symbol">✳</div>
          <h3>{user?.role === 'ADMIN' ? 'No matching fests found.' : 'No fests found.'}</h3>
          {user?.role !== 'ADMIN' && (
            <>
              <p>Try another search, or register yourself as an organizer.</p>
              <Link
                to={user ? '/dashboard' : '/signup?role=ORGANIZER'}
                className="btn btn-dark"
              >
                Register as an organizer <ArrowUpRight size={16} />
              </Link>
            </>
          )}
        </div>
      )}

      {pitchFest && (
        <SponsorPitchModal
          fest={pitchFest}
          onClose={() => setPitchFest(null)}
          onSent={(f) => {
            setNotice(`Sponsorship proposal sent to ${f.name}.`);
            api
              .get('/connections')
              .then((r) => setConnections(r.data.connections || []))
              .catch(() => {});
          }}
        />
      )}
    </div>
  );
}
