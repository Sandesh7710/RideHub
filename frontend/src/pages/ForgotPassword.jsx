import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail, Lock, ArrowRight, Car, CheckCircle, AlertCircle,
  Eye, EyeOff, RefreshCw, ArrowLeft, Shield,
} from "lucide-react";

const API = "http://localhost:5000/api";

/* ─── Step labels ────────────────────────────────────────────── */
const STEPS = [
  { n: 1, label: "Enter Email"   },
  { n: 2, label: "Verify OTP"   },
  { n: 3, label: "New Password" },
];

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step,       setStep]       = useState(1);
  const [email,      setEmail]      = useState("");
  const [otp,        setOtp]        = useState(["", "", "", "", "", ""]); // 6 boxes
  const [resetToken, setResetToken] = useState("");
  const [newPass,    setNewPass]    = useState("");
  const [confirmPass,setConfirmPass]= useState("");
  const [showPass,   setShowPass]   = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [msg,        setMsg]        = useState({ text: "", type: "" });
  const [countdown,  setCountdown]  = useState(0); // resend timer

  const otpRefs = useRef([]);

  /* ── countdown timer for resend ── */
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  /* ── OTP input handlers ── */
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;            // digits only
    const next = [...otp];
    next[index] = value.slice(-1);               // one digit per box
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
    if (e.key === "ArrowLeft"  && index > 0) otpRefs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || "");
    setOtp(next);
    const focusIdx = Math.min(pasted.length, 5);
    otpRefs.current[focusIdx]?.focus();
  };

  const otpValue = otp.join("");

  /* ── Step 1: Request OTP ── */
  const handleSendOtp = async (e) => {
    e?.preventDefault();
    if (!email.trim()) return setMsg({ text: "Please enter your email address.", type: "error" });
    setLoading(true);
    setMsg({ text: "", type: "" });
    try {
      const r = await fetch(`${API}/auth/forgot-password`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: email.trim() }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed to send OTP");
      setMsg({ text: "OTP sent! Check your email (also check spam).", type: "success" });
      setCountdown(60);
      setTimeout(() => setStep(2), 1000);
    } catch (err) {
      setMsg({ text: err.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  /* ── Step 2: Verify OTP ── */
  const handleVerifyOtp = async (e) => {
    e?.preventDefault();
    if (otpValue.length < 6) return setMsg({ text: "Please enter the 6-digit OTP.", type: "error" });
    setLoading(true);
    setMsg({ text: "", type: "" });
    try {
      const r = await fetch(`${API}/auth/verify-otp`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: email.trim(), otp: otpValue }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "OTP verification failed");
      setResetToken(j.data.resetToken);
      setMsg({ text: "OTP verified! Now set your new password.", type: "success" });
      setTimeout(() => setStep(3), 800);
    } catch (err) {
      setMsg({ text: err.message, type: "error" });
      // Clear OTP boxes on failure so user can retry
      setOtp(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  /* ── Step 3: Reset Password ── */
  const handleResetPassword = async (e) => {
    e?.preventDefault();
    if (newPass.length < 6)
      return setMsg({ text: "Password must be at least 6 characters.", type: "error" });
    if (newPass !== confirmPass)
      return setMsg({ text: "Passwords do not match.", type: "error" });

    setLoading(true);
    setMsg({ text: "", type: "" });
    try {
      const r = await fetch(`${API}/auth/reset-password`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: email.trim(), resetToken, newPassword: newPass }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Password reset failed");
      setMsg({ text: "Password reset successfully! Redirecting to login…", type: "success" });
      setTimeout(() => navigate("/login"), 2000);
    } catch (err) {
      setMsg({ text: err.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  /* ── Shared input style ── */
  const inp = (extra = {}) => ({
    width: "100%", padding: "11px 14px", paddingLeft: "2.75rem",
    border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 15,
    outline: "none", background: "white", color: "#111827",
    fontFamily: "Poppins, sans-serif",
    transition: "border-color 0.2s, box-shadow 0.2s",
    boxSizing: "border-box", ...extra,
  });
  const onFocus = (e) => {
    e.target.style.borderColor = "#2563eb";
    e.target.style.boxShadow   = "0 0 0 3px rgba(37,99,235,0.12)";
  };
  const onBlur  = (e) => {
    e.target.style.borderColor = "#d1d5db";
    e.target.style.boxShadow   = "none";
  };

  return (
    <div style={S.page}>
      <div style={S.container}>

        {/* Logo */}
        <div style={S.logo} onClick={() => navigate("/")} role="button" tabIndex={0}
          onKeyDown={e => e.key === "Enter" && navigate("/")}>
          <div style={S.logoIcon}><Car size={22} color="white"/></div>
          <span style={S.logoText}>RideHub</span>
        </div>

        {/* Step indicator */}
        <div style={S.stepBar}>
          {STEPS.map((s, i) => {
            const active   = step === s.n;
            const complete = step > s.n;
            return (
              <div key={s.n} style={{ display: "flex", alignItems: "center", flex: i < 2 ? 1 : "none" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: "50%",
                    background:  complete ? "#059669" : active ? "#2563eb" : "#e2e8f0",
                    color:       complete || active ? "white" : "#94a3b8",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 13, fontWeight: 700, transition: "all 0.3s",
                  }}>
                    {complete ? <CheckCircle size={16}/> : s.n}
                  </div>
                  <span style={{
                    fontSize: 10, fontWeight: active ? 700 : 400, whiteSpace: "nowrap",
                    color: complete ? "#059669" : active ? "#2563eb" : "#94a3b8",
                  }}>{s.label}</span>
                </div>
                {i < 2 && (
                  <div style={{
                    flex: 1, height: 2, margin: "0 8px", marginBottom: 16,
                    background: step > s.n ? "#059669" : "#e2e8f0", transition: "background 0.3s",
                  }}/>
                )}
              </div>
            );
          })}
        </div>

        {/* ══ STEP 1 — Email ══ */}
        {step === 1 && (
          <div style={S.card}>
            <div style={S.cardIcon}><Mail size={28} color="#2563eb"/></div>
            <h2 style={S.cardTitle}>Forgot your password?</h2>
            <p style={S.cardSub}>
              Enter your registered email and we'll send you a 6-digit one-time code.
            </p>

            <form onSubmit={handleSendOtp} style={S.form}>
              <div>
                <label style={S.label}>Email address</label>
                <div style={{ position: "relative" }}>
                  <Mail size={16} color="#9ca3af" style={S.iconLeft}/>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    onFocus={onFocus}
                    onBlur={onBlur}
                    style={inp()}
                    required
                    autoFocus
                    autoComplete="email"
                  />
                </div>
              </div>

              <MsgBox msg={msg}/>

              <button type="submit" style={S.primaryBtn} disabled={loading}>
                {loading ? <><Spinner/> Sending OTP…</> : <><span>Send OTP</span><ArrowRight size={17}/></>}
              </button>

              <button type="button" style={S.backLink} onClick={() => navigate("/login")}>
                <ArrowLeft size={14}/> Back to Login
              </button>
            </form>
          </div>
        )}

        {/* ══ STEP 2 — OTP ══ */}
        {step === 2 && (
          <div style={S.card}>
            <div style={S.cardIcon}><Shield size={28} color="#7c3aed"/></div>
            <h2 style={S.cardTitle}>Enter verification code</h2>
            <p style={S.cardSub}>
              We sent a 6-digit code to <strong>{email}</strong>.
              Enter it below within 10 minutes.
            </p>

            <form onSubmit={handleVerifyOtp} style={S.form}>
              {/* OTP boxes */}
              <div>
                <label style={S.label}>One-time code</label>
                <div style={{ display: "flex", gap: 10, justifyContent: "center", margin: "4px 0" }}
                  onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={el => otpRefs.current[i] = el}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={e => handleOtpChange(i, e.target.value)}
                      onKeyDown={e => handleOtpKeyDown(i, e)}
                      onFocus={e => { e.target.select(); e.target.style.borderColor = "#7c3aed"; e.target.style.boxShadow = "0 0 0 3px rgba(124,58,237,0.15)"; }}
                      onBlur={e  => { e.target.style.borderColor = digit ? "#7c3aed" : "#d1d5db"; e.target.style.boxShadow = "none"; }}
                      style={{
                        width: 48, height: 56, textAlign: "center",
                        fontSize: 22, fontWeight: 800, fontFamily: "Poppins, sans-serif",
                        border: `2px solid ${digit ? "#7c3aed" : "#d1d5db"}`,
                        borderRadius: 10, outline: "none", background: digit ? "#fdf4ff" : "white",
                        color: "#0f172a", transition: "all 0.15s",
                        boxSizing: "border-box",
                      }}
                      autoFocus={i === 0}
                    />
                  ))}
                </div>
              </div>

              {/* Resend */}
              <div style={{ textAlign: "center" }}>
                {countdown > 0 ? (
                  <p style={{ fontSize: 13, color: "#94a3b8" }}>
                    Resend OTP in <strong style={{ color: "#2563eb" }}>{countdown}s</strong>
                  </p>
                ) : (
                  <button
                    type="button"
                    style={S.resendBtn}
                    onClick={() => { setMsg({ text: "", type: "" }); handleSendOtp(); }}
                    disabled={loading}
                  >
                    <RefreshCw size={13}/> Resend OTP
                  </button>
                )}
              </div>

              <MsgBox msg={msg}/>

              <button
                type="submit"
                style={{ ...S.primaryBtn, background: "linear-gradient(135deg,#7c3aed,#2563eb)" }}
                disabled={loading || otpValue.length < 6}
              >
                {loading ? <><Spinner/> Verifying…</> : <><span>Verify OTP</span><ArrowRight size={17}/></>}
              </button>

              <button type="button" style={S.backLink} onClick={() => { setStep(1); setMsg({ text:"", type:"" }); }}>
                <ArrowLeft size={14}/> Change email
              </button>
            </form>
          </div>
        )}

        {/* ══ STEP 3 — New Password ══ */}
        {step === 3 && (
          <div style={S.card}>
            <div style={{ ...S.cardIcon, background: "#f0fdf4" }}><Lock size={28} color="#059669"/></div>
            <h2 style={S.cardTitle}>Set new password</h2>
            <p style={S.cardSub}>
              Choose a strong password. You'll use it to log in to RideHub.
            </p>

            <form onSubmit={handleResetPassword} style={S.form}>
              {/* New password */}
              <div>
                <label style={S.label}>New password</label>
                <div style={{ position: "relative" }}>
                  <Lock size={16} color="#9ca3af" style={S.iconLeft}/>
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="Min. 6 characters"
                    value={newPass}
                    onChange={e => setNewPass(e.target.value)}
                    onFocus={onFocus}
                    onBlur={onBlur}
                    style={inp({ paddingRight: 46 })}
                    required
                    autoFocus
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    style={S.eyeBtn}
                  >
                    {showPass ? <EyeOff size={17}/> : <Eye size={17}/>}
                  </button>
                </div>
              </div>

              {/* Confirm password */}
              <div>
                <label style={S.label}>Confirm new password</label>
                <div style={{ position: "relative" }}>
                  <Lock size={16} color="#9ca3af" style={S.iconLeft}/>
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="Re-enter your password"
                    value={confirmPass}
                    onChange={e => setConfirmPass(e.target.value)}
                    onFocus={onFocus}
                    onBlur={onBlur}
                    style={inp()}
                    required
                    autoComplete="new-password"
                  />
                </div>
              </div>

              {/* Strength hint */}
              <PasswordStrength password={newPass}/>

              <MsgBox msg={msg}/>

              <button
                type="submit"
                style={{ ...S.primaryBtn, background: "linear-gradient(135deg,#059669,#0d9488)" }}
                disabled={loading}
              >
                {loading ? <><Spinner/> Resetting…</> : <><span>Reset Password</span><ArrowRight size={17}/></>}
              </button>
            </form>
          </div>
        )}

      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Poppins', sans-serif; }
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes fadeUp{ from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:none; } }
      `}</style>
    </div>
  );
}

/* ─── Sub-components ──────────────────────────────────────────── */

function MsgBox({ msg }) {
  if (!msg.text) return null;
  const ok = msg.type === "success";
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 9,
      padding: "11px 14px", borderRadius: 9,
      background: ok ? "#f0fdf4" : "#fef2f2",
      border: `1px solid ${ok ? "#bbf7d0" : "#fecaca"}`,
      color:  ok ? "#166534" : "#991b1b",
      fontSize: 13, fontWeight: 500, lineHeight: 1.5,
    }}>
      {ok
        ? <CheckCircle size={15} style={{ flexShrink: 0 }}/>
        : <AlertCircle size={15} style={{ flexShrink: 0 }}/>}
      <span>{msg.text}</span>
    </div>
  );
}

function PasswordStrength({ password }) {
  const checks = [
    { label: "6+ characters",  ok: password.length >= 6   },
    { label: "Uppercase",      ok: /[A-Z]/.test(password) },
    { label: "Number",         ok: /\d/.test(password)    },
    { label: "Special char",   ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter(c => c.ok).length;
  const colors = ["#ef4444","#f59e0b","#eab308","#22c55e"];
  const labels = ["Weak","Fair","Good","Strong"];

  if (!password) return null;

  return (
    <div style={{ fontSize: 12, color: "#64748b" }}>
      <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
        {[0,1,2,3].map(i => (
          <div key={i} style={{
            flex: 1, height: 4, borderRadius: 4,
            background: i < score ? colors[score - 1] : "#e2e8f0",
            transition: "background 0.3s",
          }}/>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {checks.map(c => (
            <span key={c.label} style={{ color: c.ok ? "#059669" : "#94a3b8", display: "flex", alignItems: "center", gap: 3 }}>
              {c.ok ? "✓" : "○"} {c.label}
            </span>
          ))}
        </div>
        {score > 0 && (
          <span style={{ fontWeight: 700, color: colors[score - 1] }}>{labels[score - 1]}</span>
        )}
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <div style={{
      width: 16, height: 16,
      border: "2px solid rgba(255,255,255,0.5)", borderTopColor: "white",
      borderRadius: "50%", animation: "spin 0.7s linear infinite", flexShrink: 0,
    }}/>
  );
}

/* ─── Styles ──────────────────────────────────────────────────── */
const S = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg,#f0f4ff 0%,#fafafa 50%,#f0f9ff 100%)",
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: "28px 16px", fontFamily: "Poppins, sans-serif",
  },
  container: {
    width: "100%", maxWidth: 460,
    animation: "fadeUp 0.5s ease",
  },
  logo: {
    display: "flex", alignItems: "center", gap: 10, justifyContent: "center",
    marginBottom: 28, cursor: "pointer",
  },
  logoIcon: {
    background: "linear-gradient(135deg,#2563eb,#7c3aed)",
    padding: 10, borderRadius: 12, display: "flex",
  },
  logoText: { fontSize: 22, fontWeight: 800, color: "#111827" },

  stepBar: {
    display: "flex", alignItems: "flex-start", justifyContent: "space-between",
    marginBottom: 24, padding: "0 4px",
  },

  card: {
    background: "white", borderRadius: 20, padding: "36px 32px",
    boxShadow: "0 4px 40px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.05)",
    border: "1px solid rgba(0,0,0,0.06)",
  },
  cardIcon: {
    width: 60, height: 60, borderRadius: 16, background: "#eff6ff",
    display: "flex", alignItems: "center", justifyContent: "center",
    marginBottom: 20,
  },
  cardTitle: { fontSize: 22, fontWeight: 800, color: "#0f172a", marginBottom: 10 },
  cardSub:   { fontSize: 14, color: "#64748b", lineHeight: 1.7, marginBottom: 28 },

  form:  { display: "flex", flexDirection: "column", gap: 18 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.5px" },
  iconLeft: { position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" },
  eyeBtn: { position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#9ca3af", display: "flex", padding: 4 },

  primaryBtn: {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    width: "100%", padding: "12px 16px",
    background: "linear-gradient(135deg,#2563eb,#7c3aed)",
    color: "white", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700,
    cursor: "pointer", fontFamily: "Poppins, sans-serif",
    boxShadow: "0 6px 20px rgba(37,99,235,0.3)", transition: "opacity 0.2s",
  },
  resendBtn: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 14px",
    background: "transparent", border: "1px solid #e2e8f0", borderRadius: 8,
    fontSize: 13, fontWeight: 600, color: "#2563eb", cursor: "pointer",
    fontFamily: "Poppins, sans-serif",
  },
  backLink: {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
    background: "none", border: "none", fontSize: 13, color: "#94a3b8",
    cursor: "pointer", fontFamily: "Poppins, sans-serif", padding: "4px 0",
  },
};