import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MailCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Login() {
  const { user, loading, login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form);
      nav('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back." subtitle="Your campus story picks up right here.">
      <form onSubmit={submit} className="auth-form">
        <label>
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@college.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Your password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </label>
        {error && <div className="form-error">{error}</div>}
        <button disabled={busy} className="btn btn-dark btn-full">
          {busy ? 'Signing in…' : 'Log in'} <ArrowRight size={16} />
        </button>
      </form>
      <p className="auth-switch">
        New to CampusConnect? <Link to="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function Signup() {
  const { user, loading, sendOtp, signup } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const initialRole = ['USER', 'ORGANIZER', 'SPONSOR'].includes(params.get('role'))
    ? params.get('role')
    : 'USER';

  const [role, setRole] = useState(initialRole);
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [otp, setOtp] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    college: 'MNIT Jaipur',
    companyName: '',
    committeeName: '',
    industry: '',
    website: '',
    phone: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  async function requestOtp(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await sendOtp({ email: form.email, role });
      setOtpInfo(res.message || 'Verification code sent.');
      setStep('otp');
    } catch (err) {
      setError(err.message || 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyAndSignup(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signup({
        ...form,
        otp,
        role,
        profile: {
          companyName: form.companyName,
          committeeName: form.committeeName,
          industry: form.industry,
          website: form.website,
          phone: form.phone,
          description: form.description,
        },
      });
      nav('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title={step === 'otp' ? 'Verify your email.' : 'Find your people.'}
      subtitle={
        step === 'otp'
          ? `We sent a 6-digit code to ${form.email.trim()}.`
          : 'One account. Your place in the campus ecosystem.'
      }
    >
      {step === 'details' ? (
        <>
          <div className="role-select">
            {[
              ['USER', 'Attendee'],
              ['ORGANIZER', 'Organizer'],
              ['SPONSOR', 'Sponsor'],
            ].map(([v, l]) => (
              <button
                type="button"
                className={role === v ? 'selected' : ''}
                onClick={() => {
                  setRole(v);
                  setError('');
                }}
                key={v}
              >
                {l}
              </button>
            ))}
          </div>

          <form onSubmit={requestOtp} className="auth-form">
            <label>
              Full name
              <input
                required
                placeholder="Your name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Email address
              <input
                required
                type="email"
                placeholder={role === 'ORGANIZER' ? 'name@mnit.ac.in' : 'you@example.com'}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>

            {role === 'ORGANIZER' && (
              <>
                <label>
                  Committee / fest team
                  <input
                    required
                    value={form.committeeName}
                    onChange={(e) => setForm({ ...form, committeeName: e.target.value })}
                    placeholder="e.g. Cultural Committee / Blitzschlag"
                  />
                </label>
                <label>
                  Phone number
                  <input
                    required
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="10-digit mobile for admin verification"
                  />
                </label>
                <label>
                  Verification note
                  <input
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Your role in the committee or fest link"
                  />
                </label>
              </>
            )}

            {role === 'SPONSOR' && (
              <>
                <label>
                  Company / brand name
                  <input
                    required
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    placeholder="Your company"
                  />
                </label>
                <label>
                  Industry
                  <input
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    placeholder="e.g. Food & beverage, EdTech"
                  />
                </label>
                <label>
                  Website or LinkedIn
                  <input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://yourcompany.com"
                  />
                </label>
                <label>
                  Phone number
                  <input
                    required
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Contact number for admin verification"
                  />
                </label>
              </>
            )}

            <label>
              Password
              <input
                required
                minLength="8"
                type="password"
                placeholder="At least 8 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button disabled={busy} className="btn btn-dark btn-full">
              {busy ? 'Sending code…' : 'Send verification code'} <ArrowRight size={16} />
            </button>
          </form>
        </>
      ) : (
        <form onSubmit={verifyAndSignup} className="auth-form">
          {otpInfo && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(15, 23, 42, 0.05)',
                fontSize: '0.88rem',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <MailCheck size={16} />
              <span>{otpInfo}</span>
            </div>
          )}
          <label>
            6-digit verification code
            <input
              required
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              style={{ letterSpacing: '0.3em', fontSize: '1.15rem', fontWeight: 600 }}
            />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button disabled={busy || otp.length < 6} className="btn btn-dark btn-full">
            {busy ? 'Verifying…' : 'Verify & Create account'} <ArrowRight size={16} />
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              disabled={busy}
              onClick={() => {
                setStep('details');
                setOtp('');
                setError('');
              }}
            >
              <ArrowLeft size={14} /> Edit details
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              disabled={busy}
              onClick={requestOtp}
            >
              Resend code
            </button>
          </div>
        </form>
      )}

      <p className="fine-print">
        {role === 'USER'
          ? 'Attendees are activated immediately after email verification.'
          : 'Organizers and Sponsors are reviewed by an admin after email verification.'}
      </p>
      <p className="auth-switch">
        Already a member? <Link to="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <div className="auth-side">
        <Link to="/" className="brand brand-light">
          <span className="brand-mark">
            <Sparkles size={18} />
          </span>
          campus<span>connect</span>
        </Link>
        <div className="auth-side-copy">
          <div className="eyebrow light">CAMPUS IS BETTER TOGETHER</div>
          <h2>
            Make room
            <br />
            for <em>more.</em>
          </h2>
          <p>Discover the moments, people and possibilities that make campus life unforgettable.</p>
        </div>
        <div className="auth-side-foot">01 / COMMUNITY FIRST</div>
      </div>
      <div className="auth-main">
        <div className="auth-back">
          <Link to="/">
            <ArrowLeft size={15} /> Back to home
          </Link>
        </div>
        <div className="auth-box">
          <div className="eyebrow">YOUR CAMPUS. YOUR COMMUNITY.</div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
