
import { useState, useRef } from 'react';

const API = 'http://localhost:5000/api';
const authH = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
  'Content-Type': 'application/json',
});

// eSewa green brand colors
const ESEWA_GREEN  = '#60BB46';
const ESEWA_DARK   = '#3d7a2b';

export default function EsewaPayButton({ bookingId, orderId, amount, label, onError, disabled }) {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const formRef = useRef(null);

  const initiate = async () => {
    if (loading || disabled) return;
    setLoading(true);
    setError('');

    try {
      // 1. Get signed payload from our backend
      let endpoint, body;
      if (bookingId) {
        endpoint = `${API}/payments/esewa/initiate`;
        body     = JSON.stringify({ bookingId });
      } else if (orderId) {
        endpoint = `${API}/marketplace-orders/${orderId}/esewa/initiate`;
        body     = JSON.stringify({});
      } else {
        throw new Error('No bookingId or orderId provided');
      }

      const r = await fetch(endpoint, { method: 'POST', headers: authH(), body });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed to initiate payment');

      const fields = bookingId ? j.data.esewaFields : j.data.esewaFields;
      const paymentUrl = fields.paymentUrl;

      // 2. Build and auto-submit the hidden form to eSewa
      const form = formRef.current;
      form.action = paymentUrl;
      form.method = 'POST';

      // Clear previous hidden inputs
      form.innerHTML = '';

      // Add all eSewa fields as hidden inputs
      const formFields = { ...fields };
      delete formFields.paymentUrl; // don't include this in the form

      Object.entries(formFields).forEach(([name, value]) => {
        const input = document.createElement('input');
        input.type  = 'hidden';
        input.name  = name;
        input.value = value;
        form.appendChild(input);
      });

      form.submit();
    } catch (err) {
      setError(err.message || 'Payment initiation failed');
      onError?.(err.message);
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch' }}>
      <button
        onClick={initiate}
        disabled={loading || disabled}
        style={{
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'center',
          gap:            10,
          padding:        '12px 20px',
          background:     loading || disabled
            ? '#a3d996'
            : `linear-gradient(135deg, ${ESEWA_GREEN}, ${ESEWA_DARK})`,
          color:          'white',
          border:         'none',
          borderRadius:   10,
          fontSize:       14,
          fontWeight:     700,
          cursor:         loading || disabled ? 'not-allowed' : 'pointer',
          fontFamily:     "'Poppins', sans-serif",
          transition:     'all 0.15s',
          boxShadow:      loading || disabled ? 'none' : '0 4px 14px rgba(96,187,70,0.4)',
          letterSpacing:  '0.3px',
          minHeight:      46,
        }}
      >
        {loading ? (
          <>
            <Spinner />
            <span>Redirecting to eSewa…</span>
          </>
        ) : (
          <>
            <EsewaIcon />
            <span>{label || `Pay ₹${amount?.toLocaleString()} with eSewa`}</span>
          </>
        )}
      </button>

      {error && (
        <div style={{
          fontSize: 12, color: '#dc2626', background: '#fef2f2',
          border: '1px solid #fecaca', borderRadius: 7, padding: '7px 12px',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          ⚠️ {error}
        </div>
      )}

      {/* Hidden form — gets populated and auto-submitted */}
      <form ref={formRef} style={{ display: 'none' }} />
    </div>
  );
}


// ── Small components ──────────────────────────────────────────────────────────

function EsewaIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="20" fill="white" fillOpacity="0.2"/>
      <text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold" fontFamily="sans-serif">e</text>
    </svg>
  );
}

function Spinner() {
  return (
    <div style={{
      width: 16, height: 16,
      border: '2px solid rgba(255,255,255,0.4)',
      borderTopColor: 'white',
      borderRadius: '50%',
      animation: 'esewaSpin 0.7s linear infinite',
      flexShrink: 0,
    }}/>
  );
}


// ── eSewa Payment Card (full UI with amount breakdown) ────────────────────────
/**
 * EsewaPaymentCard
 * A full-featured payment card showing amount, breakdown, and eSewa branding.
 *
 * <EsewaPaymentCard
 *   title="Honda City Rental"
 *   amount={1200}
 *   breakdown={[{ label: '3 days × ₹400', value: '₹1,200' }]}
 *   bookingId={booking._id}
 *   onError={(msg) => console.error(msg)}
 * />
 */
export function EsewaPaymentCard({ title, amount, breakdown = [], bookingId, orderId, onError }) {
  return (
    <div style={{
      background: 'white',
      borderRadius: 16,
      overflow: 'hidden',
      boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
      border: '1px solid #e2e8f0',
      fontFamily: "'Poppins', sans-serif",
    }}>
      {/* Header */}
      <div style={{
        background: `linear-gradient(135deg, ${ESEWA_GREEN}15, ${ESEWA_GREEN}08)`,
        borderBottom: `2px solid ${ESEWA_GREEN}30`,
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10,
          background: `linear-gradient(135deg, ${ESEWA_GREEN}, ${ESEWA_DARK})`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20, fontWeight: 900, color: 'white',
        }}>e</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Pay with eSewa</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Secure digital payment</div>
        </div>
        <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#0f172a' }}>₹{amount?.toLocaleString()}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Total</div>
        </div>
      </div>

      {/* Breakdown */}
      <div style={{ padding: '14px 20px' }}>
        {title && (
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>{title}</div>
        )}
        {breakdown.map((item, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b', marginBottom: 4 }}>
            <span>{item.label}</span>
            <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.value}</span>
          </div>
        ))}
        <div style={{ height: 1, background: '#f1f5f9', margin: '12px 0' }}/>

        {/* eSewa test hint */}
        <div style={{
          background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8,
          padding: '9px 12px', marginBottom: 14, fontSize: 12, color: '#166534',
        }}>
          <strong>Test Mode:</strong> Use eSewa ID <code style={{ background: '#dcfce7', padding: '1px 5px', borderRadius: 4 }}>9806800001</code> · Password <code style={{ background: '#dcfce7', padding: '1px 5px', borderRadius: 4 }}>Nepal@123</code> · Token <code style={{ background: '#dcfce7', padding: '1px 5px', borderRadius: 4 }}>123456</code>
        </div>

        <EsewaPayButton
          bookingId={bookingId}
          orderId={orderId}
          amount={amount}
          onError={onError}
        />

        <p style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 10 }}>
          You'll be redirected to eSewa's secure payment page
        </p>
      </div>
    </div>
  );
}


// ── Payment Result Banner ─────────────────────────────────────────────────────
/**
 * Reads ?payment=success|failed|cancelled from URL and shows a toast/banner.
 * Drop this at the top of Dashboard.jsx's render.
 *
 * <PaymentResultBanner onNavigate={(tab) => setActiveTab(tab)} />
 */
export function PaymentResultBanner({ onNavigate }) {
  const params = new URLSearchParams(window.location.search);
  const result = params.get('payment');
  const tab    = params.get('tab');

  if (!result) return null;

  // Clean the URL without reload
  const cleanUrl = window.location.pathname;
  window.history.replaceState({}, '', cleanUrl);

  // Navigate to the right tab
  if (tab && onNavigate) {
    setTimeout(() => onNavigate(tab), 100);
  }

  const configs = {
    success:   { bg: '#f0fdf4', border: '#bbf7d0', color: '#166534', icon: '✅', msg: 'Payment successful! Your booking is being processed.' },
    failed:    { bg: '#fef2f2', border: '#fecaca', color: '#991b1b', icon: '❌', msg: 'Payment failed. Please try again.' },
    cancelled: { bg: '#fef9c3', border: '#fde68a', color: '#92400e', icon: '⚠️', msg: 'Payment was cancelled.' },
  };

  const cfg = configs[result];
  if (!cfg) return null;

  return (
    <div style={{
      margin: '0 28px 16px',
      padding: '12px 18px',
      background: cfg.bg,
      border: `1px solid ${cfg.border}`,
      borderRadius: 10,
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      fontSize: 14,
      fontWeight: 600,
      color: cfg.color,
      animation: 'fadeInDown 0.3s ease',
    }}>
      <span style={{ fontSize: 18 }}>{cfg.icon}</span>
      {cfg.msg}
    </div>
  );
}

export const esewaGlobalStyles = `
  @keyframes esewaSpin { to { transform: rotate(360deg); } }
  @keyframes fadeInDown { from { opacity:0; transform:translateY(-10px); } to { opacity:1; transform:translateY(0); } }
`;