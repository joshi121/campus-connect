import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { api } from '../api';

const TIERS = [
  'Title Sponsor',
  'Co-Sponsor',
  'Event / Pro-Night Partner',
  'Stall / Experience Zone',
  'Custom Partnership'
];

export default function SponsorPitchModal({ fest, onClose, onSent }) {
  const [tier, setTier] = useState(TIERS[0]);
  const [budget, setBudget] = useState('');
  const [pitch, setPitch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!fest) return null;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const parts = [`Tier: ${tier}`];
      if (budget.trim()) parts.push(`Budget: ${budget.trim()}`);
      if (pitch.trim()) parts.push(pitch.trim());

      await api.post('/connections', {
        festId: fest.id,
        message: parts.join(' · ')
      });
      onSent?.(fest);
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Could not send sponsorship request.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              SPONSORSHIP PROPOSAL
            </div>
            <h3>Pitch {fest.name}</h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div>
            <label>Sponsorship tier</label>
            <div className="tier-select">
              {TIERS.map((t) => (
                <button
                  type="button"
                  key={t}
                  className={tier === t ? 'selected' : ''}
                  onClick={() => setTier(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <label>
            Estimated budget (optional)
            <input
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="e.g. ₹25,000 – ₹50,000 or In-kind / Merch"
            />
          </label>

          <label>
            Your pitch to the organizing team
            <textarea
              required
              rows="4"
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder="Share what your brand does and how you'd like to collaborate at the fest…"
            />
          </label>

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button type="button" className="btn btn-quiet" onClick={onClose}>
              Cancel
            </button>
            <button disabled={busy} className="btn btn-dark" type="submit">
              <Send size={14} /> {busy ? 'Sending…' : 'Send proposal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
