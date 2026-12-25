import React, { useEffect, useState } from 'react';
import { Check, Plus, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import { api } from '../../api';

export default function AdminDashboard({ view = 'console', onNavigate }) {
  const [section, setSection] = useState('REQUESTS'); // 'REQUESTS' | 'FESTS' | 'USERS'
  const [reqTab, setReqTab] = useState('PENDING');
  const [festTab, setFestTab] = useState('PENDING_APPROVAL');
  const [stats, setStats] = useState({
    totalUsers: 0,
    pendingApprovals: 0,
    pendingFests: 0,
    approvedOrganizers: 0,
    approvedSponsors: 0,
    publishedFests: 0,
    totalConnections: 0,
  });
  const [requests, setRequests] = useState([]);
  const [fests, setFests] = useState([]);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'USER',
    college: 'MNIT Jaipur',
    committeeName: '',
    companyName: '',
  });

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [reasons, setReasons] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadOverviewAndRequests(selectedTab = reqTab) {
    setLoading(true);
    setError('');
    try {
      const [ov, reqs] = await Promise.all([
        api.get('/admin/overview'),
        api.get(`/admin/requests?status=${selectedTab}`),
      ]);
      setStats(ov.data.stats);
      setRequests(reqs.data.requests || []);
    } catch (err) {
      setError(err.message || 'Could not load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }

  async function loadUsers(q = userSearch) {
    setLoading(true);
    setError('');
    try {
      const r = await api.get(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setUsers(r.data.users || []);
    } catch (err) {
      setError(err.message || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }

  async function loadFests(selectedTab = festTab) {
    setLoading(true);
    setError('');
    try {
      const [ov, f] = await Promise.all([
        api.get('/admin/overview'),
        api.get(`/admin/fests?status=${selectedTab}`),
      ]);
      setStats(ov.data.stats);
      setFests(f.data.fests || []);
    } catch (err) {
      setError(err.message || 'Could not load fests.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (section === 'REQUESTS') {
      loadOverviewAndRequests(reqTab);
    } else if (section === 'FESTS') {
      loadFests(festTab);
    } else {
      loadUsers(userSearch);
    }
  }, [section, reqTab, festTab]);

  async function handleFestDelete(fest) {
    if (
      !window.confirm(
        `Delete fest "${fest.name}"? The organizer's user account will remain unchanged.`
      )
    ) {
      return;
    }
    setBusyId(fest.id);
    setError('');
    setNotice('');
    try {
      await api.delete(`/admin/fests/${fest.id}`);
      setNotice(`Deleted fest "${fest.name}" (organizer account unchanged).`);
      await loadFests(festTab);
    } catch (err) {
      setError(err.message || 'Could not delete fest.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRequestAction(type, id, action) {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await api.patch(`/admin/requests/${type}/${id}`, {
        action,
        reason: reasons[id] || '',
      });
      setNotice(`${type} request ${action === 'APPROVE' ? 'approved' : 'rejected'}.`);
      await loadOverviewAndRequests(reqTab);
    } catch (err) {
      setError(err.message || 'Could not update request.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddUser(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.post('/admin/users', addForm);
      setNotice(`Account created for ${addForm.email}.`);
      setShowAddUser(false);
      setAddForm({
        name: '',
        email: '',
        password: '',
        role: 'USER',
        college: 'MNIT Jaipur',
        committeeName: '',
        companyName: '',
      });
      await loadUsers(userSearch);
      const ov = await api.get('/admin/overview');
      setStats(ov.data.stats);
    } catch (err) {
      setError(err.message || 'Could not create user.');
    }
  }

  async function handleDeleteUser(u) {
    if (!window.confirm(`Delete account for ${u.name} (${u.email})? This cannot be undone.`)) {
      return;
    }
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      await api.delete(`/admin/users/${u.id}`);
      setNotice(`Deleted account ${u.email}.`);
      await loadUsers(userSearch);
      const ov = await api.get('/admin/overview');
      setStats(ov.data.stats);
    } catch (err) {
      setError(err.message || 'Could not delete user.');
    } finally {
      setBusyId(null);
    }
  }

  if (view === 'home') {
    return (
      <div style={{ display: 'grid', gap: 22 }}>
        <div className="panel-heading" style={{ marginBottom: 0 }}>
          <div>
            <div className="eyebrow">DASHBOARD OVERVIEW</div>
            <h2 style={{ margin: 0 }}>
              Current <em>stats.</em>
            </h2>
          </div>
        </div>

        <div className="dash-stats">
          <div>
            <span>PENDING APPROVALS</span>
            <b>{(stats.pendingApprovals || 0) + (stats.pendingFests || 0)}</b>
          </div>
          <div>
            <span>REGISTERED USERS</span>
            <b>{stats.totalUsers}</b>
          </div>
          <div>
            <span>ORGANIZERS / SPONSORS</span>
            <b>
              {stats.approvedOrganizers} / {stats.approvedSponsors}
            </b>
          </div>
          <div>
            <span>PUBLISHED FESTS</span>
            <b>{stats.publishedFests}</b>
          </div>
        </div>

        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">QUICK ACTIONS</div>
              <h2>
                Admin <em>overview.</em>
              </h2>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => onNavigate?.('console')}
            >
              Open Admin Console ({(stats.pendingApprovals || 0) + (stats.pendingFests || 0)} pending)
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => onNavigate?.('fests')}
            >
              View Registered Fests ({stats.publishedFests})
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => onNavigate?.('notifications')}
            >
              Check Notifications
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      {notice && (
        <div className="form-notice">
          <Check size={16} />
          {notice}
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn-sm ${section === 'REQUESTS' ? 'btn-dark' : 'btn-quiet'}`}
          onClick={() => setSection('REQUESTS')}
        >
          Account Requests ({stats.pendingApprovals})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${section === 'FESTS' ? 'btn-dark' : 'btn-quiet'}`}
          onClick={() => setSection('FESTS')}
        >
          Fest Approvals ({stats.pendingFests || 0})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${section === 'USERS' ? 'btn-dark' : 'btn-quiet'}`}
          onClick={() => setSection('USERS')}
        >
          Manage Users ({stats.totalUsers})
        </button>
      </div>

      {section === 'FESTS' && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">FEST VERIFICATION</div>
              <h2>
                Fest <em>submissions.</em>
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                ['PENDING_APPROVAL', 'PENDING'],
                ['PUBLISHED', 'PUBLISHED'],
                ['REJECTED', 'REJECTED'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFestTab(val)}
                  className={`btn btn-xs ${festTab === val ? 'btn-dark' : 'btn-quiet'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="empty-inline">Loading fest submissions…</div>
          ) : fests.length === 0 ? (
            <div className="empty-inline">No fests in this tab.</div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {fests.map((f) => {
                const tiers = Array.isArray(f.sponsorshipTiers) ? f.sponsorshipTiers : [];
                const gallery = Array.isArray(f.galleryUrls) ? f.galleryUrls : [];
                return (
                  <div
                    key={f.id}
                    style={{
                      padding: 18,
                      borderRadius: 14,
                      border: '1px solid rgba(15, 23, 42, 0.1)',
                      background: '#fff',
                      display: 'grid',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div>
                        <b style={{ fontSize: '1.05rem' }}>{f.name}</b>
                        <div style={{ fontSize: '0.88rem', opacity: 0.72 }}>
                          By {f.organizer?.name} ({f.organizer?.email}) ·{' '}
                          {f.affiliationType === 'PRIVATE' ? `Private: ${f.college}` : f.college}
                        </div>
                      </div>
                      <span className="dash-role">{f.category || 'FEST'}</span>
                    </div>

                    {(f.logoUrl || f.posterUrl) && (
                      <img
                        src={f.logoUrl || f.posterUrl}
                        alt={f.name}
                        style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 10 }}
                      />
                    )}

                    <div style={{ fontSize: '0.9rem', display: 'grid', gap: 4 }}>
                      <div>
                        <strong>Footfall:</strong>{' '}
                        {f.expectedFootfall
                          ? `${Number(f.expectedFootfall).toLocaleString('en-IN')}+`
                          : '—'}{' '}
                        · <strong>Venue:</strong> {f.venue || '—'}, {f.city}
                      </div>
                      {tiers.length > 0 && (
                        <div>
                          <strong>Sponsorships:</strong>{' '}
                          {tiers
                            .map((t) => `${t.tier} (₹${Number(t.askPrice || 0).toLocaleString('en-IN')})`)
                            .join(' · ')}
                        </div>
                      )}
                      <div>
                        <strong>Credibility media:</strong> {gallery.length} past photo(s) ·{' '}
                        {f.promoVideoUrl ? (
                          <a href={f.promoVideoUrl} target="_blank" rel="noreferrer">
                            Promo video
                          </a>
                        ) : (
                          'No promo video'
                        )}
                        {' · '}
                        {f.brochureUrl ? (
                          <a href={f.brochureUrl} target="_blank" rel="noreferrer">
                            Fest brochure
                          </a>
                        ) : (
                          'No brochure'
                        )}
                      </div>
                      <p style={{ margin: '4px 0 0', opacity: 0.8 }}>{f.description}</p>
                    </div>

                    {festTab === 'PENDING_APPROVAL' ? (
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          disabled={busyId === f.id}
                          onClick={() => handleFestAction(f.id, 'APPROVE')}
                          className="btn btn-dark btn-xs"
                        >
                          <Check size={14} /> Approve & Publish
                        </button>
                        <input
                          type="text"
                          placeholder="Optional rejection reason…"
                          value={reasons[f.id] || ''}
                          onChange={(e) => setReasons({ ...reasons, [f.id]: e.target.value })}
                          style={{
                            flex: 1,
                            minWidth: 180,
                            padding: '7px 10px',
                            borderRadius: 10,
                            border: '1px solid rgba(15, 23, 42, 0.16)',
                          }}
                        />
                        <button
                          type="button"
                          disabled={busyId === f.id}
                          onClick={() => handleFestAction(f.id, 'REJECT')}
                          className="btn btn-quiet btn-xs"
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          disabled={busyId === f.id}
                          onClick={() => handleFestDelete(f)}
                          className="btn btn-quiet btn-xs"
                        >
                          <Trash2 size={14} /> Delete fest
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'REQUESTS' && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">APPROVAL QUEUE</div>
              <h2>
                Organizer & Sponsor <em>requests.</em>
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['PENDING', 'APPROVED', 'REJECTED'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setReqTab(s)}
                  className={`btn btn-xs ${reqTab === s ? 'btn-dark' : 'btn-quiet'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="empty-inline">Loading verification requests…</div>
          ) : requests.length === 0 ? (
            <div className="empty-inline">
              No {reqTab.toLowerCase()} organizer or sponsor requests.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {requests.map((r) => (
                <div
                  key={`${r.type}-${r.id}`}
                  style={{
                    padding: 18,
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
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <b style={{ fontSize: '1.02rem' }}>{r.user.name}</b>
                      <div style={{ fontSize: '0.88rem', opacity: 0.72 }}>
                        {r.user.email} · {r.user.emailVerified ? 'Email verified' : 'Unverified'}
                      </div>
                    </div>
                    <span className="dash-role">{r.type}</span>
                  </div>

                  <div style={{ fontSize: '0.9rem', display: 'grid', gap: 4, opacity: 0.88 }}>
                    {r.type === 'ORGANIZER' ? (
                      <>
                        <div>
                          <strong>Committee / Fest:</strong> {r.profile.committeeName || '—'}
                        </div>
                        <div>
                          <strong>College:</strong> {r.user.college || '—'} ·{' '}
                          <strong>Phone:</strong> {r.profile.phone || '—'}
                        </div>
                        {r.profile.description && (
                          <div>
                            <strong>Note:</strong> {r.profile.description}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {r.profile.logoUrl && (
                          <img
                            src={r.profile.logoUrl}
                            alt={r.profile.companyName || 'Logo'}
                            style={{
                              width: 52,
                              height: 52,
                              objectFit: 'cover',
                              borderRadius: 10,
                              border: '1px solid rgba(15,23,42,0.1)',
                            }}
                          />
                        )}
                        <div>
                          <strong>Company:</strong> {r.profile.companyName || '—'} ·{' '}
                          <strong>Industry:</strong> {r.profile.industry || '—'}
                        </div>
                        <div>
                          <strong>Registered Office:</strong> {r.profile.registeredOffice || '—'} ·{' '}
                          <strong>GST:</strong> {r.profile.gstNumber || 'Not provided'}
                        </div>
                        <div>
                          <strong>Budget:</strong> {r.profile.budgetRange || '—'} ·{' '}
                          <strong>Phone:</strong> {r.profile.phone || '—'} ·{' '}
                          <strong>Website:</strong> {r.profile.website || '—'}
                        </div>
                        {Array.isArray(r.profile.preferredCategories) &&
                          r.profile.preferredCategories.length > 0 && (
                            <div>
                              <strong>Preferred Categories:</strong>{' '}
                              {r.profile.preferredCategories.join(', ')}
                            </div>
                          )}
                        {r.profile.description && (
                          <div>
                            <strong>Note:</strong> {r.profile.description}
                          </div>
                        )}
                      </>
                    )}
                    {r.rejectionReason && (
                      <div style={{ color: '#b91c1c' }}>
                        <strong>Rejection reason:</strong> {r.rejectionReason}
                      </div>
                    )}
                  </div>

                  {reqTab === 'PENDING' ? (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleRequestAction(r.type, r.id, 'APPROVE')}
                        className="btn btn-dark btn-xs"
                      >
                        <Check size={14} /> Approve
                      </button>
                      <input
                        type="text"
                        placeholder="Optional rejection reason…"
                        value={reasons[r.id] || ''}
                        onChange={(e) => setReasons({ ...reasons, [r.id]: e.target.value })}
                        style={{
                          flex: 1,
                          minWidth: 180,
                          padding: '7px 10px',
                          borderRadius: 10,
                          border: '1px solid rgba(15, 23, 42, 0.16)',
                        }}
                      />
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleRequestAction(r.type, r.id, 'REJECT')}
                        className="btn btn-quiet btn-xs"
                      >
                        <X size={14} /> Reject
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.82rem', opacity: 0.65, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ShieldCheck size={14} /> Status: {r.status}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'USERS' && (
        <div className="dash-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">USER MANAGEMENT</div>
              <h2>
                All <em>accounts.</em>
              </h2>
            </div>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => setShowAddUser((s) => !s)}
            >
              <UserPlus size={15} /> {showAddUser ? 'Close form' : 'Add user'}
            </button>
          </div>

          {showAddUser && (
            <form onSubmit={handleAddUser} className="auth-form" style={{ marginBottom: 20 }}>
              <h3 style={{ margin: '0 0 6px' }}>Create verified user</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: 12,
                }}
              >
                <label>
                  Full name
                  <input
                    required
                    value={addForm.name}
                    onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  />
                </label>
                <label>
                  Email
                  <input
                    required
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  />
                </label>
                <label>
                  Password (min 8 chars)
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  />
                </label>
                <label>
                  Role
                  <select
                    value={addForm.role}
                    onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                  >
                    <option value="USER">Attendee (USER)</option>
                    <option value="ORGANIZER">Organizer</option>
                    <option value="SPONSOR">Sponsor</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </label>
              </div>
              {addForm.role === 'ORGANIZER' && (
                <label>
                  Committee / Fest name
                  <input
                    value={addForm.committeeName}
                    onChange={(e) => setAddForm({ ...addForm, committeeName: e.target.value })}
                  />
                </label>
              )}
              {addForm.role === 'SPONSOR' && (
                <label>
                  Company name
                  <input
                    value={addForm.companyName}
                    onChange={(e) => setAddForm({ ...addForm, companyName: e.target.value })}
                  />
                </label>
              )}
              <button className="btn btn-dark btn-sm">
                <Plus size={15} /> Create account
              </button>
            </form>
          )}

          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <input
              type="text"
              placeholder="Search users by name, email, or college…"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: 10,
                border: '1px solid rgba(15, 23, 42, 0.16)',
              }}
            />
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => loadUsers(userSearch)}
            >
              Search
            </button>
          </div>

          {loading ? (
            <div className="empty-inline">Loading users…</div>
          ) : users.length === 0 ? (
            <div className="empty-inline">No matching users found.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {users.map((u) => (
                <div className="manage-row" key={u.id}>
                  <div className="manage-info">
                    <b>
                      {u.name}{' '}
                      <span className="count-chip" style={{ marginLeft: 6 }}>
                        {u.role}
                      </span>
                    </b>
                    <span>
                      {u.email} · {u.college || 'MNIT Jaipur'}
                      {u.organizer ? ` · Organizer: ${u.organizer.status}` : ''}
                      {u.sponsor ? ` · Sponsor: ${u.sponsor.status}` : ''}
                    </span>
                  </div>
                  {u.role !== 'ADMIN' && (
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleDeleteUser(u)}
                      className="btn btn-quiet btn-xs"
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
