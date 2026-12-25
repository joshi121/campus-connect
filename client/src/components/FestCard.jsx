import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, MapPin, Send, Trash2, Users } from 'lucide-react';

export default function FestCard({
  fest,
  user,
  connection,
  onSponsorClick,
  onUnfollow,
  onAdminDelete,
}) {
  const isOwnFest = fest.organizerId === user?.id;
  const canSponsor =
    user?.sponsor?.status === 'APPROVED' ||
    (user?.role === 'SPONSOR' && user?.accountStatus === 'APPROVED');
  const coverImage = fest.logoUrl || fest.posterUrl;
  const tiers = Array.isArray(fest.sponsorshipTiers) ? fest.sponsorshipTiers : [];
  const badgeText =
    fest.affiliationType === 'PRIVATE'
      ? fest.college || 'Private Event'
      : fest.college;

  return (
    <div className="fest-card-shell">
      <Link className="fest-card" to={`/fest/${fest.slug}`}>
        <div
          className="fest-cover"
          style={
            coverImage
              ? {
                  backgroundImage: `linear-gradient(0deg,rgba(0,0,0,.45),transparent),url(${coverImage})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {}
          }
        >
          <span className="cover-tag">{badgeText}</span>
          {isOwnFest && <span className="cover-badge-own">YOUR FEST</span>}
          <span className="cover-arrow">
            <ArrowUpRight />
          </span>
        </div>

        <div className="fest-meta">
          <span>
            <MapPin size={13} />
            {fest.venue ? `${fest.venue}, ${fest.city}` : fest.city}
          </span>
          {fest.category && <span>{fest.category}</span>}
          <span>
            <CalendarDays size={13} />
            {fest.expectedFootfall
              ? `${Number(fest.expectedFootfall).toLocaleString('en-IN')}+ footfall`
              : `${fest._count?.events || 0} events`}
          </span>
        </div>

        <h3>{fest.name}</h3>
        <p>{fest.description}</p>

        {tiers.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {tiers.slice(0, 3).map((t, i) => (
              <span
                key={i}
                className="count-chip"
                style={{ fontSize: '0.75rem' }}
              >
                {t.tier}: ₹{Number(t.askPrice || 0).toLocaleString('en-IN')}
              </span>
            ))}
            {tiers.length > 3 && (
              <span className="count-chip" style={{ fontSize: '0.75rem' }}>
                +{tiers.length - 3} more
              </span>
            )}
          </div>
        )}
      </Link>

      {canSponsor && (
        <div className="fest-card-foot">
          <span className="reach-pill">
            <Users size={12} /> {fest._count?.followers || 0} followers
          </span>
          {connection ? (
            <span
              className={`status-pill ${
                connection.status === 'ACCEPTED'
                  ? 'live'
                  : connection.status === 'REJECTED'
                    ? 'closed'
                    : ''
              }`}
            >
              {connection.status}
            </span>
          ) : (
            onSponsorClick && (
              <button
                type="button"
                className="btn btn-dark btn-xs"
                onClick={() => onSponsorClick(fest)}
              >
                <Send size={12} /> Sponsor
              </button>
            )
          )}
        </div>
      )}

      {onUnfollow && (
        <div className="fest-card-foot">
          <span className="reach-pill">
            <Users size={12} /> {fest._count?.followers || 0} following
          </span>
          <button
            type="button"
            className="btn btn-quiet btn-xs"
            onClick={() => onUnfollow(fest.id)}
          >
            Unfollow
          </button>
        </div>
      )}

      {onAdminDelete && (
        <div className="fest-card-foot">
          <span className="reach-pill">
            <Users size={12} /> {fest._count?.followers || 0} followers
          </span>
          <button
            type="button"
            className="btn btn-quiet btn-xs"
            onClick={() => onAdminDelete(fest)}
          >
            <Trash2 size={13} /> Delete fest
          </button>
        </div>
      )}
    </div>
  );
}
