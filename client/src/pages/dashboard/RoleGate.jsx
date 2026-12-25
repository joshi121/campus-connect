import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  Check,
  Clock,
  Handshake,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export default function RoleGate({ type, user }) {
  const { refreshUser } = useAuth();
  const isOrg = type === 'ORGANIZER';
  const profile = isOrg ? user.organizer : user.sponsor;
  const status = profile?.status;

  const [showReapply, setShowReapply] = useState(false);
  const [showSponsorForm, setShowSponsorForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [orgForm, setOrgForm] = useState({
    committeeName: '',
    college: user.college || 'MNIT Jaipur',
    phone: '',
    description: '',
  });

  const [sponsorForm, setSponsorForm] = useState({
    companyName: '',
    logoUrl: '',
    registeredOffice: '',
    gstNumber: '',
    industry: '',
    website: '',
    phone: '',
    budgetMode: 'RANGE',
    budgetMin: '10000',
    budgetMax: '100000',
    budgetPlusAmount: '',
    preferredCategories: [],
    description: '',
  });

  async function uploadSponsorLogo(fileList) {
    if (!fileList?.length) return;
    setUploadingLogo(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('files', fileList[0]);
      const r = await api.post('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSponsorForm((prev) => ({ ...prev, logoUrl: r.data.urls?.[0] || '' }));
    } catch (e) {
      setError(e.message || 'Could not upload logo.');
    } finally {
      setUploadingLogo(false);
    }
  }

  function toggleCategory(cat) {
    setSponsorForm((prev) => {
      const exists = prev.preferredCategories.includes(cat);
      return {
        ...prev,
        preferredCategories: exists
          ? prev.preferredCategories.filter((c) => c !== cat)
          : [...prev.preferredCategories, cat],
      };
    });
  }

  async function submitOrganizer(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api.post('/applications/organizer', orgForm);
      await refreshUser();
      setNotice('Organizer verification request submitted.');
      setShowReapply(false);
    } catch (err) {
      setError(err.message || 'Could not submit organizer request.');
    } finally {
      setBusy(false);
    }
  }

  async function submitSponsor(e) {
    e.preventDefault();
    if (busy) return;

    let budgetRange = '';
    if (sponsorForm.budgetMode === 'PLUS') {
      const extra = Number(sponsorForm.budgetPlusAmount);
      budgetRange =
        extra >= 500000 ? `₹${extra.toLocaleString('en-IN')} (₹5L+)` : '₹5,00,000+';
    } else {
      const minVal = Math.max(3000, Math.min(500000, Number(sponsorForm.budgetMin) || 3000));
      const maxVal = Math.max(
        minVal,
        Math.min(500000, Number(sponsorForm.budgetMax) || minVal)
      );
      budgetRange = `₹${minVal.toLocaleString('en-IN')} – ₹${maxVal.toLocaleString('en-IN')}`;
    }

    setBusy(true);
    setError('');
    try {
      await api.post('/applications/sponsor', {
        ...sponsorForm,
        budgetRange,
      });
      await refreshUser();
      setNotice('Sponsor verification request submitted.');
      setShowReapply(false);
    } catch (err) {
      setError(err.message || 'Could not submit sponsor request.');
    } finally {
      setBusy(false);
    }
  }

  if (status === 'PENDING') {
    return (
      <div className="dash-panel">
        <div
          style={{
            padding: 22,
            borderRadius: 14,
            border: '2px solid #d97706',
            background: '#fffbeb',
            color: '#92400e',
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1.05rem' }}>
            <Clock size={19} /> {isOrg ? 'Organizer Studio' : 'Sponsor Hub'} — Verification Pending
          </div>
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            We will review your request and once verified by our team we will list you as{' '}
            <strong>{isOrg ? 'Organizer' : 'Sponsor'}</strong>.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'REJECTED' && !showReapply) {
    return (
      <div className="dash-panel">
        <div
          style={{
            padding: 22,
            borderRadius: 14,
            border: '2px solid #dc2626',
            background: '#fef2f2',
            color: '#991b1b',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <ShieldAlert size={19} /> Application Not Approved
          </div>
          <p style={{ margin: 0 }}>
            {profile?.rejectionReason ||
              'Your request was not approved. Update your details and re-apply.'}
          </p>
          <div>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => {
                setShowReapply(true);
                setShowSponsorForm(true);
              }}
            >
              Re-apply as {isOrg ? 'Organizer' : 'Sponsor'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isOrg && !showSponsorForm) {
    return (
      <div className="dash-panel" style={{ display: 'grid', gap: 22 }}>
        <div className="panel-heading" style={{ marginBottom: 0 }}>
          <div>
            <div className="eyebrow">SPONSOR HUB / WHY PARTNER WITH CAMPUSES</div>
            <h2>
              Put your brand in front of <em>every campus.</em>
            </h2>
            <p style={{ margin: '8px 0 0', opacity: 0.78, maxWidth: 640, lineHeight: 1.55 }}>
              Get started and publicise your brand by sponsoring college fests, stalls, and live events tailored to your locality and preferences.
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 14,
          }}
        >
          {[
            {
              icon: <Users size={18} />,
              title: 'Hyper-local Campus Reach',
              body: 'Connect directly with thousands of Gen-Z students across cultural, tech, and sports fests in your target city.',
            },
            {
              icon: <Sparkles size={18} />,
              title: 'Verified Footfall Proof',
              body: 'Review admin-approved fests with previous-year event glimpses, promo videos, and expected crowd numbers.',
            },
            {
              icon: <TrendingUp size={18} />,
              title: 'Transparent Ask Prices',
              body: 'Pick Title, Co-Title, Main Sponsor, or Stall packages that match your exact marketing budget.',
            },
            {
              icon: <Handshake size={18} />,
              title: 'Direct Organizer Connect',
              body: 'Send your sponsorship pitch in one click and unlock direct organizer contact as soon as they accept.',
            },
          ].map((item) => (
            <div
              key={item.title}
              style={{
                padding: 18,
                borderRadius: 14,
                border: '1px solid rgba(15, 23, 42, 0.1)',
                background: 'rgba(15, 23, 42, 0.02)',
                display: 'grid',
                gap: 8,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: '#111827',
                  color: '#d9f99d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {item.icon}
              </div>
              <b style={{ fontSize: '0.98rem' }}>{item.title}</b>
              <p style={{ margin: 0, fontSize: '0.88rem', opacity: 0.76, lineHeight: 1.5 }}>
                {item.body}
              </p>
            </div>
          ))}
        </div>

        <div
          style={{
            padding: 18,
            borderRadius: 14,
            background: '#111827',
            color: '#fff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: '0.78rem', color: '#d9f99d', fontWeight: 700, letterSpacing: '0.06em' }}>
              READY TO GROW?
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 600, marginTop: 2 }}>
              Get verified and start sponsoring fests in your locality & preference.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-lime btn-sm"
            onClick={() => setShowSponsorForm(true)}
          >
            Register as Sponsor <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dash-panel">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">VERIFICATION REQUIRED</div>
          <h2>
            Get verified to act as{' '}
            <em>{isOrg ? 'an organizer.' : 'a sponsor.'}</em>
          </h2>
        </div>
        <span className="count-chip">
          {isOrg ? <CalendarPlus size={12} /> : <Building2 size={12} />}
        </span>
      </div>

      {notice && (
        <div className="form-notice">
          <Check size={16} />
          {notice}
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      {isOrg ? (
        <form onSubmit={submitOrganizer} className="auth-form">
          <label>
            Committee / Fest name
            <input
              required
              placeholder="e.g. Cultural Committee / Blitzschlag"
              value={orgForm.committeeName}
              onChange={(e) => setOrgForm({ ...orgForm, committeeName: e.target.value })}
            />
          </label>
          <label>
            College
            <input
              required
              value={orgForm.college}
              onChange={(e) => setOrgForm({ ...orgForm, college: e.target.value })}
            />
          </label>
          <label>
            Phone number
            <input
              required
              type="tel"
              placeholder="10-digit mobile for verification"
              value={orgForm.phone}
              onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })}
            />
          </label>
          <label>
            Verification details / role note
            <input
              placeholder="Your position, official link, or fest details"
              value={orgForm.description}
              onChange={(e) => setOrgForm({ ...orgForm, description: e.target.value })}
            />
          </label>
          <button disabled={busy} className="btn btn-dark btn-sm">
            {busy ? 'Submitting…' : 'Submit for Admin Approval'}
          </button>
        </form>
      ) : (
        <form onSubmit={submitSponsor} className="auth-form">
          <label>
            Company / Brand name
            <input
              required
              placeholder="Your company"
              value={sponsorForm.companyName}
              onChange={(e) => setSponsorForm({ ...sponsorForm, companyName: e.target.value })}
            />
          </label>
          <label>
            Company logo (shown on your horizontal sponsor card)
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="url"
                style={{ flex: 1, minWidth: 180 }}
                placeholder="Paste logo URL or upload →"
                value={sponsorForm.logoUrl}
                onChange={(e) => setSponsorForm({ ...sponsorForm, logoUrl: e.target.value })}
              />
              <label className="btn btn-quiet btn-xs" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> {uploadingLogo ? 'Uploading…' : 'Upload logo'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => uploadSponsorLogo(e.target.files)}
                />
              </label>
            </div>
          </label>
          <label>
            Registered office address / city
            <input
              required
              placeholder="e.g. Malviya Nagar, Jaipur"
              value={sponsorForm.registeredOffice}
              onChange={(e) =>
                setSponsorForm({ ...sponsorForm, registeredOffice: e.target.value })
              }
            />
          </label>
          <label>
            GST Number (optional — adds GST Verified badge)
            <input
              placeholder="e.g. 08ABCDE1234F1Z5"
              value={sponsorForm.gstNumber}
              onChange={(e) => setSponsorForm({ ...sponsorForm, gstNumber: e.target.value })}
            />
          </label>
          <label>
            Industry
            <input
              placeholder="e.g. EdTech, Food & Beverage, Fintech"
              value={sponsorForm.industry}
              onChange={(e) => setSponsorForm({ ...sponsorForm, industry: e.target.value })}
            />
          </label>

          <div style={{ display: 'grid', gap: 8 }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              Sponsorship budget breakdown
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-xs ${sponsorForm.budgetMode === 'RANGE' ? 'btn-dark' : 'btn-quiet'}`}
                onClick={() => setSponsorForm({ ...sponsorForm, budgetMode: 'RANGE' })}
              >
                Custom Range (₹3,000 – ₹5,00,000)
              </button>
              <button
                type="button"
                className={`btn btn-xs ${sponsorForm.budgetMode === 'PLUS' ? 'btn-dark' : 'btn-quiet'}`}
                onClick={() => setSponsorForm({ ...sponsorForm, budgetMode: 'PLUS' })}
              >
                ₹5,00,000+
              </button>
            </div>

            {sponsorForm.budgetMode === 'RANGE' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ margin: 0 }}>
                  Lower limit (min ₹3,000)
                  <input
                    type="number"
                    min="3000"
                    max="500000"
                    step="500"
                    required
                    value={sponsorForm.budgetMin}
                    onChange={(e) =>
                      setSponsorForm({ ...sponsorForm, budgetMin: e.target.value })
                    }
                  />
                </label>
                <label style={{ margin: 0 }}>
                  Upper limit (max ₹5,00,000)
                  <input
                    type="number"
                    min="3000"
                    max="500000"
                    step="500"
                    required
                    value={sponsorForm.budgetMax}
                    onChange={(e) =>
                      setSponsorForm({ ...sponsorForm, budgetMax: e.target.value })
                    }
                  />
                </label>
              </div>
            ) : (
              <input
                type="number"
                min="500000"
                step="10000"
                placeholder="Optional: type your ₹5,00,000+ budget (e.g. 800000)"
                value={sponsorForm.budgetPlusAmount}
                onChange={(e) =>
                  setSponsorForm({ ...sponsorForm, budgetPlusAmount: e.target.value })
                }
              />
            )}
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              Preferred fest categories
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['Cultural', 'Technical', 'Sports', 'Management', 'Stalls', 'Music / Concert'].map(
                (cat) => {
                  const active = sponsorForm.preferredCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className="btn btn-quiet btn-xs"
                      style={
                        active
                          ? { borderColor: '#111827', boxShadow: 'inset 0 0 0 1px #111827' }
                          : undefined
                      }
                    >
                      {active ? `✓ ${cat}` : cat}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <label>
            Website or LinkedIn
            <input
              placeholder="https://yourcompany.com"
              value={sponsorForm.website}
              onChange={(e) => setSponsorForm({ ...sponsorForm, website: e.target.value })}
            />
          </label>
          <label>
            Phone number
            <input
              required
              type="tel"
              placeholder="Contact number for verification"
              value={sponsorForm.phone}
              onChange={(e) => setSponsorForm({ ...sponsorForm, phone: e.target.value })}
            />
          </label>
          <label>
            About your sponsorship interest
            <input
              placeholder="What kind of fests or events you sponsor"
              value={sponsorForm.description}
              onChange={(e) => setSponsorForm({ ...sponsorForm, description: e.target.value })}
            />
          </label>
          <button disabled={busy} className="btn btn-dark btn-sm">
            {busy ? 'Submitting…' : 'Submit for Admin Approval'}
          </button>
        </form>
      )}
    </div>
  );
}
