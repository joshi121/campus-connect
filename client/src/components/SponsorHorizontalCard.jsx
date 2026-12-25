import React, { useState } from 'react';
import { Building2, CheckCircle2, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';

export default function SponsorHorizontalCard({ sponsor }) {
  const [expanded, setExpanded] = useState(false);
  const categories = Array.isArray(sponsor.preferredCategories)
    ? sponsor.preferredCategories
    : [];

  return (
    <div
      style={{
        padding: '14px 16px',
        borderRadius: 14,
        border: '1px solid rgba(15, 23, 42, 0.1)',
        background: '#fff',
        display: 'grid',
        gap: 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        {/* Left: Company Logo */}
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 12,
            border: '1px solid rgba(15, 23, 42, 0.1)',
            background: 'rgba(15, 23, 42, 0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {sponsor.logoUrl ? (
            <img
              src={sponsor.logoUrl}
              alt={sponsor.companyName}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <Building2 size={22} opacity={0.6} />
          )}
        </div>

        {/* Middle: Details */}
        <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <b style={{ fontSize: '1rem' }}>{sponsor.companyName || sponsor.user?.name}</b>
            <span
              className="count-chip"
              style={{
                background: '#f0fdf4',
                color: '#166534',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <CheckCircle2 size={11} /> Verified
            </span>
            {sponsor.gstVerified && (
              <span
                className="count-chip"
                style={{
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ShieldCheck size={11} /> GST Verified
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: '0.86rem',
              opacity: 0.75,
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            {sponsor.industry && <span>{sponsor.industry}</span>}
            {sponsor.registeredOffice && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <MapPin size={12} /> {sponsor.registeredOffice}
              </span>
            )}
            {sponsor.budgetRange && <span>Budget: {sponsor.budgetRange}</span>}
          </div>

          {categories.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
              {categories.map((cat) => (
                <span key={cat} className="count-chip" style={{ fontSize: '0.73rem' }}>
                  {cat}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
          {sponsor.website && (
            <a
              href={
                sponsor.website.startsWith('http')
                  ? sponsor.website
                  : `https://${sponsor.website}`
              }
              target="_blank"
              rel="noreferrer"
              className="btn btn-quiet btn-xs"
            >
              Website <ExternalLink size={13} />
            </a>
          )}
          <button
            type="button"
            className="btn btn-dark btn-xs"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? 'Hide details' : 'View profile'}
          </button>
        </div>
      </div>

      {expanded && (
        <div
          style={{
            paddingTop: 10,
            borderTop: '1px solid rgba(15, 23, 42, 0.08)',
            fontSize: '0.88rem',
            display: 'grid',
            gap: 4,
            opacity: 0.85,
          }}
        >
          {sponsor.description && <div>{sponsor.description}</div>}
          {sponsor.gstNumber && (
            <div>
              <strong>GSTIN:</strong> {sponsor.gstNumber}
            </div>
          )}
          {sponsor.user?.name && (
            <div>
              <strong>Representative:</strong> {sponsor.user.name}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
