import React, { useEffect, useState } from 'react';
import { Check, Search, Trash2 } from 'lucide-react';
import { api } from '../../api';
import SponsorHorizontalCard from '../../components/SponsorHorizontalCard';

export default function AdminSponsors() {
  const [q, setQ] = useState('');
  const [sponsors, setSponsors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function load(search = q) {
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/admin/sponsors', { params: { q: search } });
      setSponsors(r.data.sponsors || []);
    } catch (e) {
      setError(e.message || 'Could not load registered sponsors.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => load(q), 220);
    return () => clearTimeout(t);
  }, [q]);

  async function deleteSponsor(s) {
    const label = s.companyName || s.user?.name || 'this sponsor';
    if (
      !window.confirm(
        `Delete sponsor profile "${label}"? The user account (${s.user?.email}) will remain intact.`
      )
    ) {
      return;
    }
    setBusyId(s.id);
    setError('');
    setNotice('');
    try {
      await api.delete(`/admin/sponsors/${s.id}`);
      setSponsors((prev) => prev.filter((item) => item.id !== s.id));
      setNotice(`Removed sponsor profile "${label}" (user account unchanged).`);
    } catch (e) {
      setError(e.message || 'Could not delete sponsor profile.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="dash-panel">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">SPONSOR DIRECTORY</div>
          <h2>
            Registered <em>sponsors.</em>
          </h2>
        </div>
        <span className="count-chip">{sponsors.length} verified</span>
      </div>

      {notice && (
        <div className="form-notice">
          <Check size={16} />
          {notice}
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      <div className="search-box" style={{ marginBottom: 18 }}>
        <Search size={18} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search sponsors by company, industry, office, or owner…"
        />
      </div>

      {loading ? (
        <div className="empty-inline">Loading registered sponsors…</div>
      ) : sponsors.length === 0 ? (
        <div className="empty-inline">No matching registered sponsors found.</div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {sponsors.map((s) => (
            <div key={s.id} style={{ display: 'grid', gap: 8 }}>
              <SponsorHorizontalCard sponsor={s} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 6px' }}>
                <span style={{ fontSize: '0.82rem', opacity: 0.65 }}>
                  Account: {s.user?.name} ({s.user?.email})
                </span>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => deleteSponsor(s)}
                  className="btn btn-quiet btn-xs"
                >
                  <Trash2 size={14} /> Delete sponsor profile
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
