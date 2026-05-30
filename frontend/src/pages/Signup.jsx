import { useState, useRef, useEffect } from "react";
import {
  User, Mail, Lock, Eye, EyeOff, AlertCircle,
  CheckCircle, ArrowRight, Car, Shield, RefreshCw,
} from "lucide-react";

const API = "http://localhost:5000/api";

export default function Signup() {
  const [step,      setStep]      = useState(1); // 1 = form, 2 = OTP
  const [form,      setForm]      = useState({ name: "", email: "", password: "", confirm: "" });
  const [otp,       setOtp]       = useState(["", "", "", "", "", ""]);
  const [showPass,  setShowPass]  = useState(false);
  const [msg,       setMsg]       = useState({ text: "", type: "" });
  const [loading,   setLoading]   = useState(false);
  const [countdown, setCountdown] = useState(0);

  const otpRefs = useRef([]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  /* ── Resend countdown ── */
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  /* ── OTP input handlers ── */
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) otpRefs.current[index - 1]?.focus();
    if (e.key === "ArrowLeft"  && index > 0) otpRefs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || "");
    setOtp(next);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const otpValue = otp.join("");

  /* ── Step 1: validate form then send OTP ── */
  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setMsg({ text: "", type: "" });

    if (form.password !== form.confirm) {
      setMsg({ text: "Passwords do not match", type: "error" });
      return;
    }
    if (form.password.length < 6) {
      setMsg({ text: "Password must be at least 6 characters", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const res  = await fetch(`${API}/auth/send-register-otp`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: form.email.trim(), name: form.name.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to send OTP");

      setMsg({ text: `Verification code sent to ${form.email}`, type: "success" });
      setCountdown(60);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => { setStep(2); setMsg({ text: "", type: "" }); }, 800);
    } catch (err) {
      setMsg({ text: err.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  /* ── Resend OTP ── */
  const handleResend = async () => {
    setMsg({ text: "", type: "" });
    setLoading(true);
    try {
      const res  = await fetch(`${API}/auth/send-register-otp`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: form.email.trim(), name: form.name.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed");
      setMsg({ text: "New code sent!", type: "success" });
      setCountdown(60);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err) {
      setMsg({ text: err.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  /* ── Step 2: verify OTP and create account ── */
  const handleVerifyAndRegister = async (e) => {
    e?.preventDefault();
    if (otpValue.length < 6) {
      setMsg({ text: "Please enter the full 6-digit code", type: "error" });
      return;
    }

    setLoading(true);
    setMsg({ text: "", type: "" });
    try {
      const res  = await fetch(`${API}/auth/register`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          name:     form.name.trim(),
          email:    form.email.trim(),
          password: form.password,
          otp:      otpValue,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Registration failed");

      const { token, user } = json.data;
      localStorage.setItem("token", token);
      localStorage.setItem("role",  user.role || "user");

      setMsg({ text: "Account created! Taking you in…", type: "success" });
      setTimeout(() => { window.location.href = "/license"; }, 1200);
    } catch (err) {
      setMsg({ text: err.message, type: "error" });
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } finally {
      setLoading(false);
    }
  };

  /* ── Shared styles ── */
  const inp = (extra = {}) => ({
    width: "100%", padding: "11px 14px", paddingLeft: "2.75rem",
    border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 15,
    outline: "none", background: "white", color: "#111827",
    fontFamily: "Poppins,sans-serif",
    transition: "border-color 0.2s, box-shadow 0.2s",
    boxSizing: "border-box", ...extra,
  });
  const onFocus = (e) => {
    e.target.style.borderColor = "#2563eb";
    e.target.style.boxShadow   = "0 0 0 3px rgba(37,99,235,0.12)";
  };
  const onBlur = (e) => {
    e.target.style.borderColor = "#d1d5db";
    e.target.style.boxShadow   = "none";
  };

  const STEPS = [
    { n: 1, label: "Your details" },
    { n: 2, label: "Verify email" },
    { n: 3, label: "Start booking" },
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex", fontFamily: "Poppins,sans-serif" }}>

      {/* ── Left decorative panel (desktop only) ── */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden", display: "none" }} className="signup-left">
        <img
          src="/images/ridehub.png"
          alt="RideHub"
          style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }}
          onError={(e) => {
            e.target.style.display = "none";
            e.target.parentElement.style.background = "linear-gradient(135deg,#0b1220,#1e3a8a)";
          }}
        />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg,rgba(0,0,0,0.65) 0%,rgba(0,0,0,0.25) 100%)" }}/>
        <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "3rem", height: "100%", color: "white" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ background: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)", padding: 12, borderRadius: 14 }}>
              <Car size={28} color="white"/>
            </div>
            <span style={{ fontSize: 28, fontWeight: 800 }}>RideHub</span>
          </div>
          <div>
            <h1 style={{ fontSize: "clamp(36px,4.5vw,60px)", fontWeight: 800, lineHeight: 1.08, marginBottom: 14 }}>
              Start Your<br/>Adventure
            </h1>
            <p style={{ fontSize: 18, color: "rgba(255,255,255,0.85)", lineHeight: 1.6 }}>
              Join thousands of riders who trust RideHub every day.
            </p>
          </div>
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.55)" }}>© 2024 RideHub. All rights reserved.</p>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: "#f9fafb", padding: "2rem" }}>
        <div style={{ width: "100%", maxWidth: 420 }}>

          {/* Mobile logo */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 32 }} className="mobile-logo">
            <div style={{ background: "linear-gradient(135deg,#2563eb,#7c3aed)", padding: 10, borderRadius: 12 }}>
              <Car size={22} color="white"/>
            </div>
            <span style={{ fontSize: 22, fontWeight: 800, color: "#111827" }}>RideHub</span>
          </div>

          {/* Step indicator */}
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 28, padding: "0 4px" }}>
            {STEPS.map((s, i) => {
              const active   = step === s.n;
              const complete = step > s.n;
              return (
                <div key={s.n} style={{ display: "flex", alignItems: "center", flex: i < 2 ? 1 : "none" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: "50%",
                      background:  complete ? "#059669" : active ? "#2563eb" : "#e2e8f0",
                      color:       complete || active ? "white" : "#94a3b8",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 12, fontWeight: 700, transition: "all 0.3s",
                    }}>
                      {complete ? <CheckCircle size={15}/> : s.n}
                    </div>
                    <span style={{
                      fontSize: 10, fontWeight: active ? 700 : 400, whiteSpace: "nowrap",
                      color: complete ? "#059669" : active ? "#2563eb" : "#94a3b8",
                    }}>{s.label}</span>
                  </div>
                  {i < 2 && (
                    <div style={{
                      flex: 1, height: 2, margin: "0 6px", marginBottom: 16,
                      background: step > s.n ? "#059669" : "#e2e8f0",
                      transition: "background 0.3s",
                    }}/>
                  )}
                </div>
              );
            })}
          </div>

          {/* ════════════ STEP 1 — Registration form ════════════ */}
          {step === 1 && (
            <>
              <h2 style={{ fontSize: 26, fontWeight: 800, color: "#111827", marginBottom: 4 }}>Create account</h2>
              <p style={{ fontSize: 14, color: "#6b7280", marginBottom: 22 }}>
                We'll send a verification code to your email
              </p>

              <form onSubmit={handleSendOtp} style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                {[
                  { key: "name",     label: "Full Name",        type: "text",                         icon: <User size={16}/>, placeholder: "Your full name",       auto: "name" },
                  { key: "email",    label: "Email address",    type: "email",                        icon: <Mail size={16}/>, placeholder: "you@example.com",      auto: "email" },
                  { key: "password", label: "Password",         type: showPass ? "text" : "password", icon: <Lock size={16}/>, placeholder: "Min. 6 characters",    auto: "new-password" },
                  { key: "confirm",  label: "Confirm password", type: showPass ? "text" : "password", icon: <Lock size={16}/>, placeholder: "Re-enter password",    auto: "new-password" },
                ].map((f) => (
                  <div key={f.key}>
                    <label style={lbl}>{f.label}</label>
                    <div style={{ position: "relative" }}>
                      <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#9ca3af", pointerEvents: "none", display: "flex" }}>
                        {f.icon}
                      </span>
                      <input
                        type={f.type}
                        placeholder={f.placeholder}
                        value={form[f.key]}
                        onChange={set(f.key)}
                        onFocus={onFocus}
                        onBlur={onBlur}
                        style={inp(f.key === "password" ? { paddingRight: 46 } : {})}
                        autoComplete={f.auto}
                        required
                      />
                      {f.key === "password" && (
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#9ca3af", display: "flex", padding: 4 }}
                        >
                          {showPass ? <EyeOff size={17}/> : <Eye size={17}/>}
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <MsgBox msg={msg}/>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    width: "100%", padding: "12px 16px",
                    background: loading ? "#93c5fd" : "linear-gradient(135deg,#2563eb,#7c3aed)",
                    color: "white", border: "none", borderRadius: 10,
                    fontSize: 15, fontWeight: 700,
                    cursor: loading ? "not-allowed" : "pointer",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                    fontFamily: "Poppins,sans-serif",
                    boxShadow: "0 6px 20px rgba(37,99,235,0.3)",
                    transition: "opacity 0.2s",
                  }}
                >
                  {loading
                    ? <><Spin/> Sending code…</>
                    : <><span>Send Verification Code</span><ArrowRight size={18}/></>}
                </button>
              </form>

              <p style={{ textAlign: "center", fontSize: 14, color: "#6b7280", marginTop: 22 }}>
                Already have an account?{" "}
                <a href="/login" style={{ color: "#2563eb", fontWeight: 700, textDecoration: "none" }}>Sign in</a>
              </p>
            </>
          )}

          {/* ════════════ STEP 2 — OTP verification ════════════ */}
          {step === 2 && (
            <>
              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 22 }}>
                <div style={{
                  width: 52, height: 52, borderRadius: 14, background: "#eff6ff", flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <Shield size={26} color="#2563eb"/>
                </div>
                <div>
                  <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111827", margin: 0 }}>Check your email</h2>
                  <p style={{ fontSize: 13, color: "#6b7280", margin: "4px 0 0" }}>
                    Code sent to <strong style={{ color: "#111827" }}>{form.email}</strong>
                  </p>
                </div>
              </div>

              <form onSubmit={handleVerifyAndRegister} style={{ display: "flex", flexDirection: "column", gap: 20 }}>

                {/* OTP boxes */}
                <div>
                  <label style={{ ...lbl, marginBottom: 14 }}>6-digit verification code</label>
                  <div
                    style={{ display: "flex", gap: 10, justifyContent: "center" }}
                    onPaste={handleOtpPaste}
                  >
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        ref={(el) => (otpRefs.current[i] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        onFocus={(e) => {
                          e.target.select();
                          e.target.style.borderColor = "#2563eb";
                          e.target.style.boxShadow   = "0 0 0 3px rgba(37,99,235,0.12)";
                        }}
                        onBlur={(e) => {
                          e.target.style.borderColor = digit ? "#2563eb" : "#d1d5db";
                          e.target.style.boxShadow   = "none";
                        }}
                        style={{
                          width: 50, height: 58, textAlign: "center",
                          fontSize: 24, fontWeight: 800, fontFamily: "Poppins,sans-serif",
                          border: `2px solid ${digit ? "#2563eb" : "#d1d5db"}`,
                          borderRadius: 10, outline: "none",
                          background: digit ? "#eff6ff" : "white",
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
                      Resend in <strong style={{ color: "#2563eb" }}>{countdown}s</strong>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={loading}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: 6,
                        padding: "7px 16px", background: "transparent",
                        border: "1px solid #e2e8f0", borderRadius: 8,
                        fontSize: 13, fontWeight: 600, color: "#2563eb",
                        cursor: "pointer", fontFamily: "Poppins,sans-serif",
                      }}
                    >
                      <RefreshCw size={13}/> Resend code
                    </button>
                  )}
                </div>

                <MsgBox msg={msg}/>

                <button
                  type="submit"
                  disabled={loading || otpValue.length < 6}
                  style={{
                    width: "100%", padding: "12px 16px",
                    background: (loading || otpValue.length < 6)
                      ? "#93c5fd"
                      : "linear-gradient(135deg,#2563eb,#7c3aed)",
                    color: "white", border: "none", borderRadius: 10,
                    fontSize: 15, fontWeight: 700,
                    cursor: (loading || otpValue.length < 6) ? "not-allowed" : "pointer",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                    fontFamily: "Poppins,sans-serif",
                    boxShadow: "0 6px 20px rgba(37,99,235,0.3)",
                    transition: "opacity 0.2s",
                  }}
                >
                  {loading
                    ? <><Spin/> Creating account…</>
                    : <><span>Verify &amp; Create Account</span><ArrowRight size={18}/></>}
                </button>

                <button
                  type="button"
                  onClick={() => { setStep(1); setMsg({ text: "", type: "" }); }}
                  style={{
                    background: "none", border: "none", color: "#94a3b8",
                    fontSize: 13, cursor: "pointer", fontFamily: "Poppins,sans-serif",
                    textAlign: "center", padding: "4px 0",
                  }}
                >
                  ← Change email or details
                </button>
              </form>
            </>
          )}

        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Poppins', sans-serif; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (min-width: 1024px) {
          .signup-left  { display: flex !important; }
          .mobile-logo  { display: none !important; }
        }
      `}</style>
    </div>
  );
}

/* ── Shared sub-components ── */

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

function Spin() {
  return (
    <div style={{
      width: 18, height: 18,
      border: "2px solid white", borderTopColor: "transparent",
      borderRadius: "50%", animation: "spin 0.7s linear infinite",
    }}/>
  );
}

const lbl = {
  display: "block", fontSize: 13, fontWeight: 600,
  color: "#374151", marginBottom: 6,
};