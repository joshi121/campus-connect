import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Check,
  ExternalLink,
  FileText,
  Megaphone,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../../api';
import SponsorHorizontalCard from '../../components/SponsorHorizontalCard';

const CATEGORIES = [
  'Cultural',
  'Technical',
  'Sports',
  'Management',
  'Literary',
  'Music / Concert',
  'Social / Summit',
  'Other',
];

const DEFAULT_TIER_NAMES = [
  'Title Sponsor',
  'Main Sponsor',
  'Co-Title Sponsor',
  'Stall / Booth',
];

export default function OrganizerDashboard() {
  const [section, setSection] = useState('FESTS'); // 'FESTS' | 'PITCHES' | 'SPONSORS'
  const [fests, setFests] = useState([]);
  const [connections, setConnections] = useState([]);
  const [verifiedSponsors, setVerifiedSponsors] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState('');
  const [busyFest, setBusyFest] = useState(false);
  const [busyActionId, setBusyActionId] = useState('');

  const [showFest, setShowFest] = useState(false);
  const [showEvent, setShowEvent] = useState('');
  const [showAnnounce, setShowAnnounce] = useState('');

  const [festForm, setFestForm] = useState({
    name: '',
    affiliationType: 'COLLEGE',
    college: 'MNIT Jaipur',
    categorySelect: 'Cultural',
    customCategory: '',
    venue: '',
    expectedFootfall: '',
    city: 'Jaipur',
    startDate: '',
    endDate: '',
    logoUrl: '',
    promoVideoUrl: '',
    brochureUrl: '',
    galleryUrls: [],
    description: '',
    sponsorshipTiers: [{ tier: 'Title Sponsor', askPrice: '' }],
  });

  const [eventForm, setEventForm] = useState({
    name: '',
    description: '',
    category: '',
    venue: '',
    startsAt: '',
    performers: '',
    passInfo: '',
  });

  const [announceForm, setAnnounceForm] = useState({ title: '', body: '' });

  const getError = (e, fallback) => e.response?.data?.message || e.message || fallback;

  async function load() {
    try {
      setError('');
      const [f, c, s] = await Promise.all([
        api.get('/fests/mine'),
        api.get('/connections?as=organizer'),
        api.get('/sponsors'),
      ]);
      setFests(f.data.fests || []);
      setConnections(c.data.connections || []);
      setVerifiedSponsors(s.data.sponsors || []);
    } catch (e) {
      setError(getError(e, 'Could not load organizer studio.'));
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function uploadFiles(fileList, field) {
    if (!fileList?.length) return;
    setUploading(field);
    setError('');
    try {
      const fd = new FormData();
      Array.from(fileList).forEach((file) => fd.append('files', file));
      const r = await api.post('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const urls = r.data.urls || [];
      if (field === 'logoUrl') {
        setFestForm((prev) => ({ ...prev, logoUrl: urls[0] || '' }));
      } else if (field === 'promoVideoUrl') {
        setFestForm((prev) => ({ ...prev, promoVideoUrl: urls[0] || '' }));
      } else if (field === 'brochureUrl') {
        setFestForm((prev) => ({ ...prev, brochureUrl: urls[0] || '' }));
      } else if (field === 'galleryUrls') {
        setFestForm((prev) => ({
          ...prev,
          galleryUrls: [...prev.galleryUrls, ...urls],
        }));
      }
    } catch (e) {
      setError(getError(e, 'File upload failed.'));
    } finally {
      setUploading('');
    }
  }

  async function createFest(e) {
    e.preventDefault();
    if (busyFest) return;
    if (
      festForm.startDate &&
      festForm.endDate &&
      new Date(festForm.endDate) < new Date(festForm.startDate)
    ) {
      setError('End date must be on or after the start date.');
      return;
    }

    const category =
      festForm.categorySelect === 'Other'
        ? festForm.customCategory.trim()
        : festForm.categorySelect;

    setBusyFest(true);
    try {
      setError('');
      await api.post('/fests', {
        name: festForm.name,
        affiliationType: festForm.affiliationType,
        college:
          festForm.affiliationType === 'PRIVATE'
            ? festForm.college || 'Private Organization'
            : festForm.college,
        category,
        venue: festForm.venue,
        expectedFootfall: festForm.expectedFootfall,
        city: festForm.city,
        startDate: festForm.startDate,
        endDate: festForm.endDate,
        logoUrl: festForm.logoUrl,
        posterUrl: festForm.logoUrl,
        promoVideoUrl: festForm.promoVideoUrl,
        brochureUrl: festForm.brochureUrl,
        galleryUrls: festForm.galleryUrls,
        description: festForm.description,
        sponsorshipTiers: festForm.sponsorshipTiers.filter((t) => t.tier.trim()),
      });

      setNotice(
        'Fest submitted for Admin approval! Once verified, it will go live in Explore Fests.'
      );
      setShowFest(false);
      setFestForm({
        name: '',
        affiliationType: 'COLLEGE',
        college: 'MNIT Jaipur',
        categorySelect: 'Cultural',
        customCategory: '',
        venue: '',
        expectedFootfall: '',
        city: 'Jaipur',
        startDate: '',
        endDate: '',
        logoUrl: '',
        promoVideoUrl: '',
        brochureUrl: '',
        galleryUrls: [],
        description: '',
        sponsorshipTiers: [{ tier: 'Title Sponsor', askPrice: '' }],
      });
      await load();
    } catch (e) {
      setError(getError(e, 'Could not submit fest.'));
    } finally {
      setBusyFest(false);
    }
  }

  async function toggleFestVisibility(fest) {
    try {
      setError('');
      const nextStatus = fest.status === 'PUBLISHED' ? 'DRAFT' : 'PENDING_APPROVAL';
      await api.patch(`/fests/${fest.id}`, { status: nextStatus });
      setNotice(
        nextStatus === 'DRAFT'
          ? 'Fest moved to draft.'
          : 'Fest submitted for admin review.'
      );
      await load();
    } catch (e) {
      setError(getError(e, 'Could not update fest.'));
    }
  }

  async function deleteFest(fest) {
    if (!window.confirm(`Delete "${fest.name}"? This cannot be undone.`)) return;
    if (busyActionId) return;
    setBusyActionId(fest.id);
    try {
      setError('');
      await api.delete(`/fests/${fest.id}`);
      setNotice(`Deleted "${fest.name}".`);
      await load();
    } catch (e) {
      setError(getError(e, 'Could not delete fest.'));
    } finally {
      setBusyActionId('');
    }
  }

  async function addEvent(e) {
    e.preventDefault();
    try {
      setError('');
      await api.post(`/fests/${showEvent}/events`, {
        ...eventForm,
        performers: eventForm.performers
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setNotice('Event added to the fest.');
      setShowEvent('');
      setEventForm({
        name: '',
        description: '',
        category: '',
        venue: '',
        startsAt: '',
        performers: '',
        passInfo: '',
      });
      await load();
    } catch (e) {
      setError(getError(e, 'Could not add event.'));
    }
  }

  async function postAnnouncement(e) {
    e.preventDefault();
    try {
      setError('');
      await api.post(`/fests/${showAnnounce}/announcements`, announceForm);
      setNotice('Announcement published to your fest page and followers.');
      setShowAnnounce('');
      setAnnounceForm({ title: '', body: '' });
      await load();
    } catch (e) {
      setError(getError(e, 'Could not publish announcement.'));
    }
  }

  async function respond(id, status) {
    if (busyActionId) return;
    setBusyActionId(id);
    try {
      setError('');
      await api.patch(`/connections/${id}`, { status });
      setNotice(`Sponsorship request ${status.toLowerCase()}.`);
      await load();
    } catch (e) {
      setError(getError(e, 'Could not update request.'));
    } finally {
      setBusyActionId('');
    }
  }

  const totalFollowers = fests.reduce((n, f) => n + (f._count?.followers || 0), 0);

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
          <span>YOUR FESTS</span>
          <b>{fests.length}</b>
        </div>
        <div>
          <span>INTERESTED SPONSORS</span>
          <b>{connections.filter((c) => c.status === 'PENDING').length}</b>
        </div>
        <div>
          <span>TOTAL FOLLOWERS</span>
          <b>{totalFollowers}</b>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {[
          ['FESTS', `Your Registered Fests (${fests.length})`],
          ['PITCHES', `Interested Sponsors (${connections.length})`],
          ['SPONSORS', `Active Sponsors (${verifiedSponsors.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`btn btn-sm ${section === key ? 'btn-dark' : 'btn-quiet'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'FESTS' && (
      <div className="dash-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">YOUR FEST PORTFOLIO</div>
            <h2>
              Build your <em>lineup.</em>
            </h2>
          </div>

          <button
            className="btn btn-dark btn-sm"
            onClick={() => setShowFest(!showFest)}
          >
            <Plus size={16} /> Register new fest
          </button>
        </div>

        {showFest && (
          <form className="dash-form" onSubmit={createFest}>
            <div className="form-grid">
              <label>
                Fest / Event name
                <input
                  required
                  value={festForm.name}
                  onChange={(e) => setFestForm({ ...festForm, name: e.target.value })}
                  placeholder="e.g. Blitzschlag 2027"
                />
              </label>

              <label>
                Event category
                <select
                  value={festForm.categorySelect}
                  onChange={(e) =>
                    setFestForm({ ...festForm, categorySelect: e.target.value })
                  }
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              {festForm.categorySelect === 'Other' && (
                <label className="full-field">
                  Specify custom category
                  <input
                    required
                    value={festForm.customCategory}
                    onChange={(e) =>
                      setFestForm({ ...festForm, customCategory: e.target.value })
                    }
                    placeholder="Type your event category"
                  />
                </label>
              )}

              <label>
                Affiliation
                <select
                  value={festForm.affiliationType}
                  onChange={(e) =>
                    setFestForm({
                      ...festForm,
                      affiliationType: e.target.value,
                      college:
                        e.target.value === 'PRIVATE'
                          ? 'Private Organization'
                          : 'MNIT Jaipur',
                    })
                  }
                >
                  <option value="COLLEGE">College Affiliated</option>
                  <option value="PRIVATE">Private Organization / Independent Event</option>
                </select>
              </label>

              <label>
                {festForm.affiliationType === 'PRIVATE'
                  ? 'Organization name'
                  : 'College name'}
                <input
                  required
                  value={festForm.college}
                  onChange={(e) => setFestForm({ ...festForm, college: e.target.value })}
                  placeholder={
                    festForm.affiliationType === 'PRIVATE'
                      ? 'Your organization name'
                      : 'e.g. MNIT Jaipur'
                  }
                />
              </label>

              <label>
                Expected footfall
                <input
                  required
                  type="number"
                  min="1"
                  value={festForm.expectedFootfall}
                  onChange={(e) =>
                    setFestForm({ ...festForm, expectedFootfall: e.target.value })
                  }
                  placeholder="e.g. 5000"
                />
              </label>

              <label>
                Venue
                <input
                  required
                  value={festForm.venue}
                  onChange={(e) => setFestForm({ ...festForm, venue: e.target.value })}
                  placeholder="e.g. Central Lawn, MNIT"
                />
              </label>

              <label>
                City
                <input
                  value={festForm.city}
                  onChange={(e) => setFestForm({ ...festForm, city: e.target.value })}
                />
              </label>

              <label>
                Expected start date
                <input
                  type="date"
                  value={festForm.startDate}
                  onChange={(e) =>
                    setFestForm({ ...festForm, startDate: e.target.value })
                  }
                />
              </label>

              <label>
                Expected end date
                <input
                  type="date"
                  value={festForm.endDate}
                  onChange={(e) =>
                    setFestForm({ ...festForm, endDate: e.target.value })
                  }
                />
              </label>

              <label className="full-field">
                Fest Logo (rectangular image shown on Explore Fest card)
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="url"
                    style={{ flex: 1, minWidth: 200 }}
                    value={festForm.logoUrl}
                    onChange={(e) =>
                      setFestForm({ ...festForm, logoUrl: e.target.value })
                    }
                    placeholder="Paste image URL or upload a rectangular logo →"
                  />
                  <label className="btn btn-quiet btn-xs" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />{' '}
                    {uploading === 'logoUrl' ? 'Uploading…' : 'Upload logo'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => uploadFiles(e.target.files, 'logoUrl')}
                    />
                  </label>
                </div>
              </label>

              <label className="full-field">
                Previous year glimpse photos (optional — increases credibility & proves footfall)
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="btn btn-quiet btn-xs" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />{' '}
                    {uploading === 'galleryUrls' ? 'Uploading…' : 'Upload photos'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(e) => uploadFiles(e.target.files, 'galleryUrls')}
                    />
                  </label>
                  <span style={{ fontSize: '0.84rem', opacity: 0.7 }}>
                    {festForm.galleryUrls.length} photo(s) attached
                  </span>
                </div>
              </label>

              <label className="full-field">
                Promotional video ~3 min (optional — increases credibility)
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="url"
                    style={{ flex: 1, minWidth: 200 }}
                    value={festForm.promoVideoUrl}
                    onChange={(e) =>
                      setFestForm({ ...festForm, promoVideoUrl: e.target.value })
                    }
                    placeholder="YouTube / Drive link or upload video →"
                  />
                  <label className="btn btn-quiet btn-xs" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />{' '}
                    {uploading === 'promoVideoUrl' ? 'Uploading…' : 'Upload video'}
                    <input
                      type="file"
                      accept="video/*"
                      hidden
                      onChange={(e) => uploadFiles(e.target.files, 'promoVideoUrl')}
                    />
                  </label>
                </div>
              </label>

              <label className="full-field">
                Fest brochure — PDF, Word, PPT, or link (optional — proves credibility)
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="url"
                    style={{ flex: 1, minWidth: 200 }}
                    value={festForm.brochureUrl}
                    onChange={(e) =>
                      setFestForm({ ...festForm, brochureUrl: e.target.value })
                    }
                    placeholder="Paste brochure link or upload PDF/DOC/PPT →"
                  />
                  <label className="btn btn-quiet btn-xs" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />{' '}
                    {uploading === 'brochureUrl' ? 'Uploading…' : 'Upload brochure'}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,application/pdf"
                      hidden
                      onChange={(e) => uploadFiles(e.target.files, 'brochureUrl')}
                    />
                  </label>
                </div>
              </label>

              <div className="full-field" style={{ display: 'grid', gap: 8 }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Sponsorship types & ask price (₹)
                </span>
                {festForm.sponsorshipTiers.map((row, idx) => (
                  <div
                    key={idx}
                    style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <select
                      value={DEFAULT_TIER_NAMES.includes(row.tier) ? row.tier : 'CUSTOM'}
                      onChange={(e) => {
                        const next = [...festForm.sponsorshipTiers];
                        next[idx].tier =
                          e.target.value === 'CUSTOM' ? '' : e.target.value;
                        setFestForm({ ...festForm, sponsorshipTiers: next });
                      }}
                    >
                      {DEFAULT_TIER_NAMES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                      <option value="CUSTOM">Custom tier…</option>
                    </select>
                    {!DEFAULT_TIER_NAMES.includes(row.tier) && (
                      <input
                        placeholder="Custom tier name"
                        value={row.tier}
                        onChange={(e) => {
                          const next = [...festForm.sponsorshipTiers];
                          next[idx].tier = e.target.value;
                          setFestForm({ ...festForm, sponsorshipTiers: next });
                        }}
                      />
                    )}
                    <input
                      type="number"
                      min="0"
                      placeholder="Ask price (₹)"
                      value={row.askPrice}
                      onChange={(e) => {
                        const next = [...festForm.sponsorshipTiers];
                        next[idx].askPrice = e.target.value;
                        setFestForm({ ...festForm, sponsorshipTiers: next });
                      }}
                    />
                    {festForm.sponsorshipTiers.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-quiet btn-xs"
                        onClick={() => {
                          setFestForm({
                            ...festForm,
                            sponsorshipTiers: festForm.sponsorshipTiers.filter(
                              (_, i) => i !== idx
                            ),
                          });
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <div>
                  <button
                    type="button"
                    className="btn btn-quiet btn-xs"
                    onClick={() =>
                      setFestForm({
                        ...festForm,
                        sponsorshipTiers: [
                          ...festForm.sponsorshipTiers,
                          { tier: 'Stall / Booth', askPrice: '' },
                        ],
                      })
                    }
                  >
                    <Plus size={14} /> Add sponsorship tier
                  </button>
                </div>
              </div>

              <label className="full-field">
                Description
                <textarea
                  required
                  rows="3"
                  value={festForm.description}
                  onChange={(e) =>
                    setFestForm({ ...festForm, description: e.target.value })
                  }
                  placeholder="Tell sponsors and attendees what makes your fest special..."
                />
              </label>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-quiet"
                disabled={busyFest}
                onClick={() => setShowFest(false)}
              >
                Cancel
              </button>
              <button className="btn btn-dark" type="submit" disabled={busyFest}>
                {busyFest ? 'Submitting…' : 'Submit fest for approval'} <ArrowUpRight size={15} />
              </button>
            </div>
          </form>
        )}

        {fests.length ? (
          <div className="manage-list">
            {fests.map((f) => (
              <div className="manage-item" key={f.id}>
                <div className="manage-row">
                  <div className="manage-icon">
                    <FileText />
                  </div>

                  <div className="manage-info">
                    <b>{f.name}</b>
                    <span>
                      {f.college}
                      {f.category ? ` · ${f.category}` : ''}
                      {f.expectedFootfall
                        ? ` · ${Number(f.expectedFootfall).toLocaleString('en-IN')}+ footfall`
                        : ''}
                      {` · ${f._count?.events || 0} events · ${f._count?.followers || 0} followers`}
                    </span>
                    {f.status === 'REJECTED' && f.rejectionReason && (
                      <span style={{ color: '#b91c1c' }}>
                        Not approved: {f.rejectionReason}
                      </span>
                    )}
                  </div>

                  <span
                    className={`status-pill ${
                      f.status === 'PUBLISHED'
                        ? 'live'
                        : f.status === 'REJECTED'
                          ? 'closed'
                          : ''
                    }`}
                  >
                    {f.status === 'PUBLISHED'
                      ? 'LIVE'
                      : f.status === 'PENDING_APPROVAL'
                        ? 'PENDING REVIEW'
                        : f.status}
                  </span>

                  <button
                    className="btn btn-quiet btn-xs"
                    onClick={() => {
                      setShowAnnounce('');
                      setShowEvent(showEvent === f.id ? '' : f.id);
                    }}
                  >
                    <Plus size={14} /> Event
                  </button>

                  <button
                    className="btn btn-quiet btn-xs"
                    onClick={() => {
                      setShowEvent('');
                      setShowAnnounce(showAnnounce === f.id ? '' : f.id);
                    }}
                  >
                    <Megaphone size={14} /> Update
                  </button>

                  {f.status !== 'PENDING_APPROVAL' && (
                    <button
                      className="btn btn-quiet btn-xs"
                      onClick={() => toggleFestVisibility(f)}
                    >
                      {f.status === 'PUBLISHED' ? 'Unpublish' : 'Submit for review'}
                    </button>
                  )}

                  {f.status === 'PUBLISHED' && (
                    <Link className="icon-link" to={`/fest/${f.slug}`}>
                      <ExternalLink size={16} />
                    </Link>
                  )}

                  <button
                    type="button"
                    className="btn btn-quiet btn-xs"
                    disabled={busyActionId === f.id}
                    onClick={() => deleteFest(f)}
                    title="Delete fest"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>

                {showEvent === f.id && (
                  <form className="inline-event-form" onSubmit={addEvent}>
                    <b>Add an event to {f.name}</b>
                    <div className="form-grid">
                      <label>
                        Event name
                        <input
                          required
                          value={eventForm.name}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, name: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Category
                        <input
                          value={eventForm.category}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, category: e.target.value })
                          }
                          placeholder="Pro Night / Competition"
                        />
                      </label>
                      <label>
                        Venue
                        <input
                          value={eventForm.venue}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, venue: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Date & time
                        <input
                          type="datetime-local"
                          value={eventForm.startsAt}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, startsAt: e.target.value })
                          }
                        />
                      </label>
                      <label className="full-field">
                        Performers (comma separated)
                        <input
                          value={eventForm.performers}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, performers: e.target.value })
                          }
                        />
                      </label>
                      <label className="full-field">
                        Description
                        <textarea
                          rows="2"
                          value={eventForm.description}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, description: e.target.value })
                          }
                        />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => setShowEvent('')}
                      >
                        Cancel
                      </button>
                      <button className="btn btn-dark btn-sm" type="submit">
                        Save event
                      </button>
                    </div>
                  </form>
                )}

                {showAnnounce === f.id && (
                  <form className="inline-event-form" onSubmit={postAnnouncement}>
                    <b>Post an announcement for {f.name}</b>
                    <div className="form-grid">
                      <label className="full-field">
                        Headline
                        <input
                          required
                          value={announceForm.title}
                          onChange={(e) =>
                            setAnnounceForm({ ...announceForm, title: e.target.value })
                          }
                          placeholder="e.g. Pro Night entry gates open at 6 PM"
                        />
                      </label>
                      <label className="full-field">
                        Message
                        <textarea
                          required
                          rows="2"
                          value={announceForm.body}
                          onChange={(e) =>
                            setAnnounceForm({ ...announceForm, body: e.target.value })
                          }
                          placeholder="Share schedule updates, pass instructions, or sponsor shoutouts…"
                        />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => setShowAnnounce('')}
                      >
                        Cancel
                      </button>
                      <button className="btn btn-dark btn-sm" type="submit">
                        Publish update
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-inline">
            No fest pages yet. Register your first fest above.
          </div>
        )}
      </div>
      )}

      {section === 'PITCHES' && (
      <div className="dash-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">INBOUND OPPORTUNITIES</div>
            <h2>
              Interested <em>sponsors.</em>
            </h2>
          </div>
          <span className="count-chip">{connections.length} total</span>
        </div>

        {connections.length ? (
          connections.map((c) => (
            <div className="connection-row" key={c.id}>
              <div className="connection-avatar">
                <Building2 />
              </div>

              <div className="connection-info">
                <b>{c.sponsor?.sponsor?.companyName || c.sponsor?.name}</b>
                <span>
                  {c.fest.name}
                  {c.sponsor?.sponsor?.industry
                    ? ` · ${c.sponsor.sponsor.industry}`
                    : ''}
                  {` · ${c.sponsor?.email}`}
                </span>
                {c.message && <p>{c.message}</p>}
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

              {c.status === 'PENDING' && (
                <div className="connection-actions">
                  <button
                    disabled={busyActionId === c.id}
                    onClick={() => respond(c.id, 'ACCEPTED')}
                    className="btn btn-dark btn-xs"
                  >
                    Accept
                  </button>
                  <button
                    disabled={busyActionId === c.id}
                    onClick={() => respond(c.id, 'REJECTED')}
                    className="btn btn-quiet btn-xs"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="empty-inline">
            Sponsor pitches will appear here when brands reach out.
          </div>
        )}
      </div>
      )}

      {section === 'SPONSORS' && (
      <div className="dash-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">VERIFIED BRANDS</div>
            <h2>
              Active <em>sponsors.</em>
            </h2>
          </div>
          <span className="count-chip">{verifiedSponsors.length} verified</span>
        </div>

        {verifiedSponsors.length ? (
          <div style={{ display: 'grid', gap: 12 }}>
            {verifiedSponsors.map((s) => (
              <SponsorHorizontalCard key={s.id} sponsor={s} />
            ))}
          </div>
        ) : (
          <div className="empty-inline">
            Verified sponsor companies will appear here once approved by the admin.
          </div>
        )}
      </div>
      )}
    </>
  );
}
