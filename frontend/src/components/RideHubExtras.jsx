
import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, Star, X, CheckCheck } from 'lucide-react';

const API = 'http://localhost:5000/api';
const aH  = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' });
const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export function NotificationBell({ onNavigate }) {
  const [open,   setOpen]   = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const fetchNotifs = useCallback(async () => {
    try {
      const r = await fetch(`${API}/notifications`, { headers: aH() });
      if (!r.ok) return;
      const j = await r.json();
      const nd = j?.data || {};
      setNotifs(Array.isArray(nd.notifications) ? nd.notifications : []);
      setUnread(nd.unreadCount || 0);
    } catch {}
  }, []);

  // Poll every 10 s
  useEffect(() => {
    fetchNotifs();
    const id = setInterval(fetchNotifs, 10000);
    return () => clearInterval(id);
  }, [fetchNotifs]);

  // Click-outside to close
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const markRead = async (id) => {
    await fetch(`${API}/notifications/${id}/read`, { method: 'PATCH', headers: aH() }).catch(() => {});
    setNotifs(ns => ns.map(n => n._id === id ? { ...n, read: true } : n));
    setUnread(c => Math.max(0, c - 1));
  };

  const markAll = async () => {
    await fetch(`${API}/notifications/read-all`, { method: 'PATCH', headers: aH() }).catch(() => {});
    setNotifs(ns => ns.map(n => ({ ...n, read: true })));
    setUnread(0);
  };

  const clearAll = async () => {
    await fetch(`${API}/notifications`, { method: 'DELETE', headers: aH() }).catch(() => {});
    setNotifs([]); setUnread(0);
  };

  const deleteOne = async (id, e) => {
    e.stopPropagation();
    await fetch(`${API}/notifications/${id}`, { method: 'DELETE', headers: aH() }).catch(() => {});
    setNotifs(ns => ns.filter(n => n._id !== id));
  };

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ position: 'relative', width: 40, height: 40, borderRadius: 10, border: '1px solid #e2e8f0', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
      >
        <Bell size={20} />
        {unread > 0 && (
          <span style={{ position: 'absolute', top: -4, right: -4, background: '#ef4444', color: 'white', fontSize: 10, fontWeight: 800, padding: '1px 5px', borderRadius: 20, minWidth: 18, textAlign: 'center' }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: 340,
          background: 'white', borderRadius: 14, boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
          border: '1px solid #e2e8f0', zIndex: 200, overflow: 'hidden',
        }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>Notifications</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {unread > 0 && (
                <button onClick={markAll} style={NB.action}>Mark all read</button>
              )}
              {notifs.length > 0 && (
                <button onClick={clearAll} style={{ ...NB.action, color: '#ef4444' }}>Clear all</button>
              )}
            </div>
          </div>

          {/* List */}
          <div style={{ maxHeight: 380, overflowY: 'auto' }}>
            {notifs.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                <Bell size={28} color="#e2e8f0" style={{ marginBottom: 8, display: 'block', margin: '0 auto 8px' }} />
                No notifications yet
              </div>
            ) : notifs.map(n => (
              <div
                key={n._id}
                onClick={() => { markRead(n._id); if (n.link && onNavigate) { onNavigate(n.link); setOpen(false); } }}
                style={{
                  display: 'flex', alignItems: 'flex-start', padding: '12px 16px',
                  borderBottom: '1px solid #f8fafc', cursor: 'pointer',
                  background: n.read ? 'white' : '#f0f9ff',
                  transition: 'background 0.15s',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: n.read ? 500 : 700, color: '#0f172a', lineHeight: 1.4 }}>{n.title}</div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, lineHeight: 1.4 }}>{n.message}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 5 }}>{fmt(n.createdAt)}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginLeft: 10, flexShrink: 0 }}>
                  {!n.read && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563eb' }} />}
                  <button onClick={(e) => deleteOne(n._id, e)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#cbd5e1', padding: 2, display: 'flex', lineHeight: 1 }}>
                    <X size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
const NB = {
  action: { fontSize: 12, color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit', padding: '4px 8px', borderRadius: 6 },
};

export function ReviewModal({ modal, onClose, onDone }) {
  const [rating,      setRating]      = useState(5);
  const [comment,     setComment]     = useState('');
  const [hovered,     setHovered]     = useState(0);
  const [submitting,  setSubmitting]  = useState(false);
  const [error,       setError]       = useState('');

  // Reset when modal opens
  useEffect(() => {
    if (modal) { setRating(5); setComment(''); setError(''); setHovered(0); }
  }, [modal]);

  if (!modal) return null;

  const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true); setError('');
    try {
      const body = {
        targetType:  modal.type,
        targetId:    modal.targetId,
        targetName:  modal.targetName,
        rating,
        comment,
        bookingId:   modal.bookingId,
        orderId:     modal.orderId,
      };
      const r = await fetch(`${API}/reviews`, { method: 'POST', headers: aH(), body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed');
      onDone?.(j.data);
      onClose();
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  const displayed = hovered || rating;

  return (
    <div style={RV.overlay} onClick={onClose}>
      <div style={RV.modal} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={RV.header}>
          <div>
            <h3 style={RV.title}>Leave a Review</h3>
            <p style={RV.subtitle}>{modal.targetName}</p>
          </div>
          <button style={RV.closeBtn} onClick={onClose}><X size={18} /></button>
        </div>

        <form onSubmit={submit} style={RV.body}>

          {/* Stars */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={RV.starsLabel}>Your Rating</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, margin: '10px 0 6px' }}>
              {[1,2,3,4,5].map(s => (
                <button
                  key={s}
                  type="button"
                  onMouseEnter={() => setHovered(s)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => setRating(s)}
                  style={{
                    fontSize: 40, background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                    color:     s <= displayed ? '#f59e0b' : '#e2e8f0',
                    transform: s <= displayed ? 'scale(1.2)' : 'scale(1)',
                    transition: 'all 0.12s',
                    lineHeight: 1,
                  }}
                >
                  ★
                </button>
              ))}
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#f59e0b', minHeight: 20 }}>
              {LABELS[displayed]}
            </div>
          </div>

          {/* Comment */}
          <div style={{ marginBottom: 20 }}>
            <label style={RV.lbl}>Tell us more (optional)</label>
            <textarea
              rows={4}
              placeholder="Share your experience — what you loved, what could be improved..."
              value={comment}
              onChange={e => setComment(e.target.value)}
              style={RV.textarea}
            />
          </div>

          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#991b1b', marginBottom: 16 }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" style={RV.cancelBtn} onClick={onClose}>Cancel</button>
            <button type="submit" style={{ ...RV.submitBtn, opacity: submitting ? 0.6 : 1 }} disabled={submitting}>
              {submitting ? 'Submitting…' : '⭐ Submit Review'}
            </button>
          </div>

          <p style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 12 }}>
            Reviews help other users make better decisions.
          </p>
        </form>
      </div>
    </div>
  );
}

const RV = {
  overlay:    { position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: 16 },
  modal:      { width: '100%', maxWidth: 440, background: 'white', borderRadius: 18, overflow: 'hidden', boxShadow: '0 24px 64px rgba(0,0,0,0.25)' },
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '20px 22px 16px', borderBottom: '1px solid #f1f5f9', background: 'linear-gradient(135deg, #fffbeb, #fef9c3)' },
  title:      { margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' },
  subtitle:   { margin: '4px 0 0', fontSize: 13, color: '#64748b' },
  closeBtn:   { background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  body:       { padding: '20px 22px' },
  starsLabel: { fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 },
  lbl:        { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px' },
  textarea:   { width: '100%', padding: '10px 14px', border: '1.5px solid #e2e8f0', borderRadius: 10, fontSize: 14, outline: 'none', color: '#0f172a', fontFamily: "'Poppins',sans-serif", resize: 'vertical', lineHeight: 1.6, background: '#fafafa', boxSizing: 'border-box' },
  cancelBtn:  { padding: '11px 20px', background: 'transparent', border: '1px solid #e2e8f0', borderRadius: 10, fontSize: 14, cursor: 'pointer', color: '#64748b', fontFamily: 'inherit' },
  submitBtn:  { flex: 1, padding: '11px', background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: 'white', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' },
};


export function StarDisplay({ rating, count }) {
  if (!rating) return null;
  const full = Math.floor(rating);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      {[1,2,3,4,5].map(s => (
        <span key={s} style={{ fontSize: 14, color: s <= full ? '#f59e0b' : '#e2e8f0', lineHeight: 1 }}>★</span>
      ))}
      <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginLeft: 2 }}>{Number(rating).toFixed(1)}</span>
      {count !== undefined && <span style={{ fontSize: 11, color: '#94a3b8' }}>({count})</span>}
    </span>
  );
}


export function useReviews() {
  const [myReviews, setMyReviews] = useState([]);

  useEffect(() => {
    fetch(`${API}/reviews/my`, { headers: aH() })
      .then(r => r.json())
      .then(j => setMyReviews(Array.isArray(j?.data) ? j.data : []))
      .catch(() => {});
  }, []);

  const hasReviewed = useCallback((targetType, targetId) =>
    myReviews.some(r => r.targetType === targetType && String(r.targetId) === String(targetId)),
    [myReviews]
  );

  const addReview = useCallback((review) => {
    setMyReviews(prev => [review, ...prev]);
  }, []);

  return { myReviews, hasReviewed, addReview };
}