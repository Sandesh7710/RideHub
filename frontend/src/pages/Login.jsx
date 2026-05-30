import { useState } from "react";
import { Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle, ArrowRight, Car, Shield } from "lucide-react";

const API = "http://localhost:5000/api";

export default function Login() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [msg,      setMsg]      = useState({ text: "", type: "" });
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg({ text: "", type: "" });

    try {
      const res  = await fetch(`${API}/auth/login`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email, password }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setMsg({ text: json.error || json.message || "Login failed", type: "error" });
        return;
      }

      const { token, user } = json.data;
      localStorage.setItem("token", token);
      localStorage.setItem("role",  user.role || "user");

      setMsg({ text: `Welcome back, ${user.name}! Redirecting…`, type: "success" });

      setTimeout(async () => {
        if (user.role === "admin") {
          window.location.href = "/admin";
          return;
        }
        try {
          const lr = await fetch(`${API}/auth/license`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const lj = await lr.json();
          const hasLicense = lj?.data?.number && lj.data.number.trim() !== "";
          window.location.href = hasLicense ? "/dashboard" : "/license";
        } catch {
          window.location.href = "/dashboard";
        }
      }, 900);

    } catch {
      setMsg({ text: "Cannot reach server. Is the backend running on port 5000?", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const inp = (extraPadding = {}) => ({
    width: "100%", padding: "11px 14px", paddingLeft: "2.75rem",
    border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 15,
    outline: "none", background: "white", color: "#111827",
    fontFamily: "Poppins,sans-serif", transition: "border-color 0.2s, box-shadow 0.2s",
    boxSizing: "border-box", ...extraPadding,
  });
  const onFocus = (e) => {
    e.target.style.borderColor = "#2563eb";
    e.target.style.boxShadow   = "0 0 0 3px rgba(37,99,235,0.12)";
  };
  const onBlur = (e) => {
    e.target.style.borderColor = "#d1d5db";
    e.target.style.boxShadow   = "none";
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", fontFamily: "Poppins,sans-serif" }}>

      {/* ── Left panel (hidden on mobile) ── */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden", display: "none" }} className="login-left">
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
            <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.5px" }}>RideHub</span>
          </div>
          <div>
            <h1 style={{ fontSize: "clamp(36px,4.5vw,60px)", fontWeight: 800, lineHeight: 1.08, marginBottom: 14 }}>
              Your Journey<br/>Starts Here
            </h1>
            <p style={{ fontSize: 18, color: "rgba(255,255,255,0.85)", lineHeight: 1.6 }}>
              Rent premium vehicles with ease and explore endless possibilities.
            </p>
          </div>
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.55)" }}>© 2024 RideHub. All rights reserved.</p>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: "#f9fafb", padding: "2rem" }}>
        <div style={{ width: "100%", maxWidth: 420 }}>

          {/* Logo (mobile only) */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 36 }} className="mobile-logo">
            <div style={{ background: "linear-gradient(135deg,#2563eb,#7c3aed)", padding: 10, borderRadius: 12 }}>
              <Car size={22} color="white"/>
            </div>
            <span style={{ fontSize: 22, fontWeight: 800, color: "#111827" }}>RideHub</span>
          </div>

          <h2 style={{ fontSize: 28, fontWeight: 800, color: "#111827", marginBottom: 6 }}>Welcome back</h2>
          <p style={{ fontSize: 14, color: "#6b7280", marginBottom: 28 }}>Sign in to access your account</p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>

            {/* Email */}
            <div>
              <label style={lbl}>Email address</label>
              <div style={{ position: "relative" }}>
                <Mail size={16} color="#9ca3af" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}/>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={onFocus}
                  onBlur={onBlur}
                  style={inp()}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              {/* ── Label row with inline "Forgot password?" link ── */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label style={{ ...lbl, margin: 0 }}>Password</label>
                <a
                  href="/forgot-password"
                  style={{ fontSize: 12, color: "#2563eb", fontWeight: 600, textDecoration: "none" }}
                >
                  Forgot password?
                </a>
              </div>
              <div style={{ position: "relative" }}>
                <Lock size={16} color="#9ca3af" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}/>
                <input
                  type={showPass ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={onFocus}
                  onBlur={onBlur}
                  style={inp({ paddingRight: 46 })}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#9ca3af", display: "flex", padding: 4 }}
                >
                  {showPass ? <EyeOff size={17}/> : <Eye size={17}/>}
                </button>
              </div>
            </div>

            {/* Message */}
            {msg.text && (
              <div style={{
                display: "flex", alignItems: "center", gap: 9,
                padding: "11px 14px", borderRadius: 9,
                background: msg.type === "success" ? "#f0fdf4" : "#fef2f2",
                border:     `1px solid ${msg.type === "success" ? "#bbf7d0" : "#fecaca"}`,
                color:      msg.type === "success" ? "#166534" : "#991b1b",
              }}>
                {msg.type === "success"
                  ? <CheckCircle size={16} style={{ flexShrink: 0 }}/>
                  : <AlertCircle size={16} style={{ flexShrink: 0 }}/>}
                <span style={{ fontSize: 13, fontWeight: 500 }}>{msg.text}</span>
              </div>
            )}

            {/* Submit */}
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
                transition: "transform 0.15s, box-shadow 0.15s",
                boxShadow: "0 6px 20px rgba(37,99,235,0.3)",
              }}
            >
              {loading
                ? <><Spin/> Signing in…</>
                : <><span>Sign In</span><ArrowRight size={18}/></>}
            </button>
          </form>

          {/* Info note */}
          <div style={{ marginTop: 20, padding: "12px 16px", background: "#eff6ff", borderRadius: 10, border: "1px solid #bfdbfe", display: "flex", gap: 8, alignItems: "flex-start" }}>
            <Shield size={15} color="#2563eb" style={{ flexShrink: 0, marginTop: 1 }}/>
            <p style={{ fontSize: 12, color: "#1d4ed8", margin: 0, lineHeight: 1.5 }}>
              A valid driving license is required to book vehicles. First-time users will be asked to upload one after login.
            </p>
          </div>

          {/* ── Bottom links ── */}
          <p style={{ textAlign: "center", fontSize: 14, color: "#6b7280", marginTop: 24 }}>
            Don't have an account?{" "}
            <a href="/signup" style={{ color: "#2563eb", fontWeight: 700, textDecoration: "none" }}>Sign up</a>
          </p>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Poppins', sans-serif; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (min-width: 1024px) {
          .login-left  { display: flex !important; }
          .mobile-logo { display: none !important; }
        }
      `}</style>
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