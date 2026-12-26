import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  MapPin,
  Send,
  Ticket,
  Users
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import SponsorPitchModal from '../components/SponsorPitchModal';

export default function Fest() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [fest, setFest] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [following, setFollowing] = useState(false);
  const [connection, setConnection] = useState(null);
  const [showPitch, setShowPitch] = useState(false);

  useEffect(() => {
    api
      .get(`/fests/${slug}`)
      .then((r) => setFest(r.data.fest))
      .catch((e) => setError(e.response?.data?.message || e.message || 'Fest not found.'));
  }, [slug]);

  useEffect(() => {
    if (!fest) return;
    document.title = `${fest.name} (${fest.college}) — CampusConnect`;
    return () => {
      document.title = 'CampusConnect — Discover College Fests & Sponsor Campus Events in India';
    };
  }, [fest]);

  const canSponsor =
    user?.sponsor?.status === 'APPROVED' ||
    (user?.role === 'SPONSOR' && user?.accountStatus === 'APPROVED');

  useEffect(() => {
    if (!fest || !user) return;
    api
      .get('/fests/following')
      .then((r) => {
        const list = r.data.fests || [];
        setFollowing(list.some((x) => x.id === fest.id));
      })
      .catch(() => {});
    if (canSponsor) {
      api
        .get('/connections?as=sponsor')
        .then((r) => {
          const match = (r.data.connections || []).find(
            (c) => c.festId === fest.id
          );
          setConnection(match || null);
        })
        .catch(() => {});
    }
  }, [user, fest?.id, canSponsor]);

  async function toggleFollow() {
    if (!user) {
      setNotice('Log in as an attendee to follow this fest.');
      return;
    }
    try {
      if (following) {
        await api.delete(`/fests/${fest.id}/follow`);
        setFollowing(false);
        setFest((f) => ({
          ...f,
          _count: { ...f._count, followers: Math.max(0, (f._count?.followers || 1) - 1) }
        }));
        setNotice('Unfollowed this fest.');
      } else {
        await api.post(`/fests/${fest.id}/follow`);
        setFollowing(true);
        setFest((f) => ({
          ...f,
          _count: { ...f._count, followers: (f._count?.followers || 0) + 1 }
        }));
        setNotice('You are now following this fest.');
      }
    } catch (e) {
      setNotice(e.response?.data?.message || e.message || 'Could not update follow status.');
    }
  }

  if (error) {
    return (
      <div className="empty-state">
        <h2>{error}</h2>
        <Link to="/explore" className="text-link">
          Back to explore
        </Link>
      </div>
    );
  }

  if (!fest) return <div className="loading-state">Loading fest…</div>;

  const isOwner = fest.organizerId === user?.id;
  const coverImage = fest.logoUrl || fest.posterUrl;
  const tiers = Array.isArray(fest.sponsorshipTiers) ? fest.sponsorshipTiers : [];
  const gallery = Array.isArray(fest.galleryUrls) ? fest.galleryUrls : [];

  return (
    <div className="page-wrap fest-detail">
      <Link to="/explore" className="back-link">
        <ArrowLeft size={15} /> All fests
      </Link>

      <div
        className="fest-detail-cover"
        style={
          coverImage
            ? {
                backgroundImage: `linear-gradient(0deg,rgba(16,24,40,.75),rgba(16,24,40,.05)),url(${coverImage})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }
            : {}
        }
      >
        <span className="cover-tag">
          {fest.affiliationType === 'PRIVATE' ? `Private · ${fest.college}` : fest.college}
        </span>
        <div>
          <div className="eyebrow light">
            {fest.category ? fest.category.toUpperCase() : 'THE FEST SPOTLIGHT'}
          </div>
          <h1>{fest.name}</h1>
          <p>
            <MapPin size={15} />
            {fest.venue ? `${fest.venue}, ${fest.city}` : fest.city}
            {fest.expectedFootfall
              ? ` · ${Number(fest.expectedFootfall).toLocaleString('en-IN')}+ expected footfall`
              : ''}
          </p>
        </div>
      </div>

      <div className="fest-detail-grid">
        <section>
          <div className="detail-heading">
            <div>
              <div className="eyebrow">THE STORY</div>
              <h2>
                About this <em>fest.</em>
              </h2>
            </div>

            {user && user.role !== 'ADMIN' && (
              <button
                className={`btn btn-sm ${following ? 'btn-quiet' : 'btn-dark'}`}
                onClick={toggleFollow}
              >
                {following ? (
                  <>
                    <Check size={15} /> Following
                  </>
                ) : (
                  <>
                    Follow fest <ArrowUpRight size={15} />
                  </>
                )}
              </button>
            )}

            {isOwner && (
              <Link to="/dashboard" className="btn btn-dark btn-sm">
                Manage in studio <ArrowUpRight size={15} />
              </Link>
            )}
          </div>

          {tiers.length > 0 && (
            <div style={{ margin: '18px 0' }}>
              <div className="eyebrow">SPONSORSHIP PACKAGES</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: 10,
                  marginTop: 8,
                }}
              >
                {tiers.map((t, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      border: '1px solid rgba(15, 23, 42, 0.12)',
                      background: '#fff',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', opacity: 0.7 }}>{t.tier}</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 2 }}>
                      ₹{Number(t.askPrice || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {gallery.length > 0 && (
            <div style={{ margin: '20px 0' }}>
              <div className="eyebrow">PREVIOUS YEAR GLIMPSES (FOOTFALL PROOF)</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 10,
                  marginTop: 8,
                }}
              >
                {gallery.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`${fest.name} glimpse ${idx + 1}`}
                    style={{
                      width: '100%',
                      height: 120,
                      objectFit: 'cover',
                      borderRadius: 12,
                      border: '1px solid rgba(15, 23, 42, 0.1)',
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {fest.promoVideoUrl && (
            <div style={{ margin: '18px 0' }}>
              <div className="eyebrow">PROMOTIONAL VIDEO</div>
              {fest.promoVideoUrl.includes('/uploads/') ? (
                <video
                  controls
                  src={fest.promoVideoUrl}
                  style={{ width: '100%', maxHeight: 320, borderRadius: 12, marginTop: 8 }}
                />
              ) : (
                <a
                  href={fest.promoVideoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-quiet btn-sm"
                  style={{ marginTop: 8 }}
                >
                  Watch promo video <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          )}

          {fest.brochureUrl && (
            <div style={{ margin: '18px 0' }}>
              <div className="eyebrow">FEST BROCHURE</div>
              <a
                href={fest.brochureUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-quiet btn-sm"
                style={{ marginTop: 8 }}
              >
                View / Download Brochure <ArrowUpRight size={14} />
              </a>
            </div>
          )}

          <p className="detail-description">{fest.description}</p>
          {notice && <div className="form-notice">{notice}</div>}

          <div className="detail-heading events-heading">
            <div>
              <div className="eyebrow">SAVE YOUR DATE</div>
              <h2>
                On the <em>lineup.</em>
              </h2>
            </div>
          </div>

          {fest.events.length ? (
            fest.events.map((e) => (
              <article className="event-row" key={e.id}>
                <div className="event-date">
                  <CalendarDays size={20} />
                  <span>
                    {e.startsAt
                      ? new Date(e.startsAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short'
                        })
                      : 'TBA'}
                  </span>
                </div>
                <div className="event-info">
                  <h3>{e.name}</h3>
                  <p>{e.description || e.category || 'More details coming soon.'}</p>
                  {e.performers?.length > 0 && (
                    <small>Featuring: {e.performers.join(', ')}</small>
                  )}
                </div>
                <div className="event-type">{e.category || 'EVENT'}</div>
              </article>
            ))
          ) : (
            <div className="empty-inline">
              The lineup is being put together. Check back soon.
            </div>
          )}

          {fest.announcements.length > 0 && (
            <>
              <div className="detail-heading events-heading">
                <div>
                  <div className="eyebrow">FRESH FROM THE TEAM</div>
                  <h2>
                    Latest <em>updates.</em>
                  </h2>
                </div>
              </div>
              {fest.announcements.map((a) => (
                <article className="announcement" key={a.id}>
                  <b>{a.title}</b>
                  <p>{a.body}</p>
                  <small>{new Date(a.createdAt).toLocaleDateString('en-IN')}</small>
                </article>
              ))}
            </>
          )}
        </section>

        <aside className="fest-aside">
          <div className="aside-card">
            <div className="eyebrow">THE QUICK LOOK</div>
            <div className="aside-stat">
              <CalendarDays />
              <span>
                <b>
                  {fest.startDate
                    ? new Date(fest.startDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      })
                    : 'Dates to be announced'}
                </b>
                <small>Fest date</small>
              </span>
            </div>
            <div className="aside-stat">
              <Ticket />
              <span>
                <b>{fest.events.length} events</b>
                <small>On the schedule</small>
              </span>
            </div>
            <div className="aside-stat">
              <Users />
              <span>
                <b>{fest._count?.followers || 0} followers</b>
                <small>Campus community</small>
              </span>
            </div>
            <div className="aside-divider" />
            <div className="eyebrow">ORGANIZED BY</div>
            <b>{fest.organizer?.name || 'Campus organizer'}</b>
          </div>

          {fest.promoVideoUrl && (
            <a
              className="video-link"
              href={fest.promoVideoUrl}
              target="_blank"
              rel="noreferrer"
            >
              Watch the promo <ArrowUpRight size={16} />
            </a>
          )}

          {user?.role === 'SPONSOR' &&
            (connection ? (
              <Link to="/dashboard" className="btn btn-quiet btn-full">
                Proposal: {connection.status} <ArrowUpRight size={16} />
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-lime btn-full"
                onClick={() => setShowPitch(true)}
              >
                <Send size={15} /> Sponsor this fest
              </button>
            ))}

          {!user && (
            <Link to="/signup?role=SPONSOR" className="btn btn-lime btn-full">
              Sponsor this fest <ArrowUpRight size={16} />
            </Link>
          )}
        </aside>
      </div>

      {showPitch && (
        <SponsorPitchModal
          fest={fest}
          onClose={() => setShowPitch(false)}
          onSent={() => {
            setNotice('Sponsorship proposal sent to the organizing committee.');
            api
              .get('/connections')
              .then((r) => {
                const match = (r.data.connections || []).find(
                  (c) => c.festId === fest.id
                );
                setConnection(match || null);
              })
              .catch(() => {});
          }}
        />
      )}
    </div>
  );
}
