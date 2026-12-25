import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Check,
  ExternalLink,
  Mail,
  Send
} from 'lucide-react';
import { api } from '../../api';
import SponsorPitchModal from '../../components/SponsorPitchModal';

export default function SponsorDashboard() {
  const [allFests, setAllFests] = useState([]);
  const [connections, setConnections] = useState([]);
  const [pitchFest, setPitchFest] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      setError('');
      const [f, c] = await Promise.all([
        api.get('/fests'),
        api.get('/connections?as=sponsor')
      ]);
      setAllFests(f.data.fests || []);
      setConnections(c.data.connections || []);
    } catch (e) {
      setError(
        e.response?.data?.message || e.message || 'Could not load sponsor hub.'
      );
    }
  }

  useEffect(() => {
    load();
  }, []);

  const connectionFor = (festId) =>
    connections.find((c) => c.festId === festId);

  return (
    <>
      {notice && (
        <div className="form-notice">
          <Check size={16} />
          {notice}
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      <div className="dash-stats">
        <div>
          <span>AVAILABLE FESTS</span>
          <b>{allFests.length}</b>
        </div>
        <div>
          <span>YOUR PROPOSALS</span>
          <b>{connections.length}</b>
        </div>
        <div>
          <span>ACCEPTED</span>
          <b>{connections.filter((c) => c.status === 'ACCEPTED').length}</b>
        </div>
      </div>

      <div className="dash-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">FIND YOUR AUDIENCE</div>
            <h2>
              Meet the <em>campus.</em>
            </h2>
          </div>
          <span className="count-chip">{allFests.length} published fests</span>
        </div>

        {allFests.length ? (
          allFests.map((f) => {
            const existing = connectionFor(f.id);
            return (
              <div className="manage-row" key={f.id}>
                <div className="manage-icon">
                  <CalendarDays />
                </div>

                <div className="manage-info">
                  <b>{f.name}</b>
                  <span>
                    {f.college} · {f.city} · {f._count?.events || 0} events ·{' '}
                    {f._count?.followers || 0} followers
                  </span>
                </div>

                <Link to={`/fest/${f.slug}`} className="btn btn-quiet btn-xs">
                  View fest <ExternalLink size={14} />
                </Link>

                {existing ? (
                  <span
                    className={`status-pill ${
                      existing.status === 'ACCEPTED'
                        ? 'live'
                        : existing.status === 'REJECTED'
                          ? 'closed'
                          : ''
                    }`}
                  >
                    {existing.status}
                  </span>
                ) : (
                  <button
                    className="btn btn-dark btn-xs"
                    onClick={() => setPitchFest(f)}
                  >
                    <Send size={14} /> Pitch
                  </button>
                )}
              </div>
            );
          })
        ) : (
          <div className="empty-inline">
            No published fests yet. Check back as organizers publish their pages.
          </div>
        )}
      </div>

      <div className="dash-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">YOUR OUTREACH</div>
            <h2>
              Connection <em>requests.</em>
            </h2>
          </div>
        </div>

        {connections.length ? (
          connections.map((c) => (
            <div className="connection-row" key={c.id}>
              <div className="connection-avatar">
                <Building2 />
              </div>

              <div className="connection-info">
                <b>{c.fest.name}</b>
                <span>{c.fest.college}</span>
                {c.message && <p>{c.message}</p>}
                {c.status === 'ACCEPTED' && c.organizer?.email && (
                  <div className="unlocked-contact">
                    <Mail size={13} />
                    <span>
                      Contact unlocked: <b>{c.organizer.name}</b> ·{' '}
                      <a
                        href={`mailto:${c.organizer.email}`}
                        style={{ textDecoration: 'underline' }}
                      >
                        {c.organizer.email}
                      </a>
                    </span>
                  </div>
                )}
              </div>

              <span
                className={`status-pill ${
                  c.status === 'ACCEPTED'
                    ? 'live'
                    : c.status === 'REJECTED'
                      ? 'closed'
                      : ''
                }`}
              >
                {c.status}
              </span>
            </div>
          ))
        ) : (
          <div className="empty-inline">
            Your sent sponsorship proposals will show up here.
          </div>
        )}
      </div>

      {pitchFest && (
        <SponsorPitchModal
          fest={pitchFest}
          onClose={() => setPitchFest(null)}
          onSent={(f) => {
            setNotice(`Sponsorship proposal sent to ${f.name}.`);
            load();
          }}
        />
      )}
    </>
  );
}
