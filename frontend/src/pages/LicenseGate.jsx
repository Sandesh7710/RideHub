import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Car, Upload, CheckCircle, AlertCircle, FileText, ArrowRight, Shield } from "lucide-react";

const API = "http://localhost:5000/api";
const authH = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
  "Content-Type": "application/json",
});

export default function LicenseGate() {
  const navigate = useNavigate();

  const [step, setStep]             = useState(1); // 1 = intro, 2 = form, 3 = done
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseImage, setLicenseImage]   = useState("");
  const [expiryDate, setExpiryDate]       = useState("");
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState("");
  const [previewUrl, setPreviewUrl]       = useState("");

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setLicenseImage(ev.target.result);
      setPreviewUrl(ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!licenseNumber.trim()) { setError("License number is required"); return; }
    if (!expiryDate)           { setError("Expiry date is required"); return; }
    if (!licenseImage)         { setError("Please upload a photo of your license"); return; }

    // Check expiry is in the future
    if (new Date(expiryDate) <= new Date()) {
      setError("Your license has expired. Please renew it before booking.");
      return;
    }

    setLoading(true);
    try {
      const r = await fetch(`${API}/auth/license`, {
        method:  "POST",
        headers: authH(),
        body: JSON.stringify({
          licenseNumber: licenseNumber.trim(),
          licenseImage,
          licenseExpiry: expiryDate,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed to submit license");

      setStep(3);
      setTimeout(() => navigate("/dashboard"), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const skip = () => navigate("/dashboard");

  return (
    <div style={s.page}>
      {/* Background pattern */}
      <div style={s.bgPattern} />

      <div style={s.container}>
        {/* Logo */}
        <div style={s.logo}>
          <div style={s.logoIcon}><Car size={24} color="white" /></div>
          <span style={s.logoText}>RideHub</span>
        </div>

        {/* Step indicators */}
        <div style={s.steps}>
          {[1, 2, 3].map((n) => (
            <div key={n} style={s.stepWrap}>
              <div style={{
                ...s.stepDot,
                background: step >= n ? "#2563eb" : "#e2e8f0",
                color:      step >= n ? "white"    : "#94a3b8",
              }}>
                {step > n ? <CheckCircle size={14} /> : n}
              </div>
              {n < 3 && <div style={{ ...s.stepLine, background: step > n ? "#2563eb" : "#e2e8f0" }} />}
            </div>
          ))}
        </div>

        {/* ── STEP 1: Intro ── */}
        {step === 1 && (
          <div style={s.card}>
            <div style={s.iconWrap}>
              <FileText size={32} color="#2563eb" />
            </div>
            <h1 style={s.title}>Driving License Required</h1>
            <p style={s.subtitle}>
              To book vehicles on RideHub, you need a valid driving license.
              This is a one-time verification to keep our platform safe.
            </p>

            <div style={s.bullets}>
              {[
                "Upload a clear photo of your license",
                "Must be valid and not expired",
                "Your data is kept secure and private",
                "Only takes 30 seconds",
              ].map((b, i) => (
                <div key={i} style={s.bullet}>
                  <CheckCircle size={15} color="#2563eb" style={{ flexShrink: 0 }} />
                  <span style={s.bulletText}>{b}</span>
                </div>
              ))}
            </div>

            <button style={s.primaryBtn} onClick={() => setStep(2)}>
              Add My License <ArrowRight size={16} />
            </button>
            <button style={s.skipBtn} onClick={skip}>
              Skip for now (limited access)
            </button>
          </div>
        )}

        {/* ── STEP 2: Form ── */}
        {step === 2 && (
          <div style={s.card}>
            <div style={s.iconWrap}>
              <Shield size={32} color="#2563eb" />
            </div>
            <h1 style={s.title}>Upload Your License</h1>
            <p style={s.subtitle}>Fill in your driving license details below.</p>

            <form onSubmit={handleSubmit} style={s.form}>
              {/* License Number */}
              <div style={s.field}>
                <label style={s.label}>License Number *</label>
                <input
                  type="text"
                  placeholder="e.g. BA-12-012345678"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  style={s.input}
                  required
                />
              </div>

              {/* Expiry Date */}
              <div style={s.field}>
                <label style={s.label}>Expiry Date *</label>
                <input
                  type="date"
                  value={expiryDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  style={s.input}
                  required
                />
              </div>

              {/* Image Upload */}
              <div style={s.field}>
                <label style={s.label}>License Photo *</label>
                <label style={s.uploadBox}>
                  {previewUrl ? (
                    <div style={s.previewWrap}>
                      <img src={previewUrl} alt="License" style={s.preview} />
                      <div style={s.previewOverlay}>
                        <Upload size={18} color="white" />
                        <span style={{ color: "white", fontSize: 12 }}>Change photo</span>
                      </div>
                    </div>
                  ) : (
                    <div style={s.uploadInner}>
                      <Upload size={28} color="#94a3b8" />
                      <span style={s.uploadText}>Click to upload license photo</span>
                      <span style={s.uploadHint}>JPG, PNG up to 5MB</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: "none" }}
                  />
                </label>
              </div>

              {/* Error */}
              {error && (
                <div style={s.errorBox}>
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              {/* Buttons */}
              <button
                type="submit"
                disabled={loading}
                style={{ ...s.primaryBtn, opacity: loading ? 0.7 : 1 }}
              >
                {loading ? "Submitting…" : <><span>Submit License</span><ArrowRight size={16} /></>}
              </button>
              <button type="button" style={s.backBtn} onClick={() => setStep(1)}>
                ← Back
              </button>
            </form>
          </div>
        )}

        {/* ── STEP 3: Success ── */}
        {step === 3 && (
          <div style={{ ...s.card, textAlign: "center" }}>
            <div style={{ ...s.iconWrap, background: "#dcfce7", marginBottom: 20 }}>
              <CheckCircle size={40} color="#16a34a" />
            </div>
            <h1 style={{ ...s.title, color: "#16a34a" }}>License Submitted!</h1>
            <p style={s.subtitle}>
              Your driving license has been submitted successfully.
              You can now book vehicles on RideHub.
            </p>
            <div style={s.redirectNote}>Redirecting to dashboard…</div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Poppins', sans-serif; }
        input:focus { outline: none; border-color: #2563eb !important; box-shadow: 0 0 0 3px rgba(37,99,235,0.12); }
        @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
      `}</style>
    </div>
  );
}

const s = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #f0f4ff 0%, #fafafa 50%, #f0f9ff 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    fontFamily: "'Poppins', sans-serif",
    position: "relative",
    overflow: "hidden",
  },
  bgPattern: {
    position: "fixed",
    inset: 0,
    backgroundImage: `radial-gradient(circle at 20% 20%, rgba(37,99,235,0.06) 0%, transparent 50%),
                      radial-gradient(circle at 80% 80%, rgba(124,58,237,0.06) 0%, transparent 50%)`,
    pointerEvents: "none",
  },
  container: {
    width: "100%",
    maxWidth: 480,
    position: "relative",
    zIndex: 1,
    animation: "fadeUp 0.5s ease",
  },
  logo: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    justifyContent: "center",
    marginBottom: 28,
  },
  logoIcon: {
    background: "linear-gradient(135deg, #2563eb, #7c3aed)",
    padding: 10,
    borderRadius: 12,
    display: "flex",
  },
  logoText: {
    fontSize: 22,
    fontWeight: 800,
    color: "#0f172a",
  },
  steps: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    gap: 0,
  },
  stepWrap: {
    display: "flex",
    alignItems: "center",
  },
  stepDot: {
    width: 32,
    height: 32,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    fontWeight: 700,
    transition: "all 0.3s",
  },
  stepLine: {
    width: 48,
    height: 2,
    transition: "background 0.3s",
  },
  card: {
    background: "white",
    borderRadius: 20,
    padding: "36px 32px",
    boxShadow: "0 4px 40px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.05)",
    border: "1px solid rgba(0,0,0,0.06)",
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 16,
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 800,
    color: "#0f172a",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 1.7,
    marginBottom: 24,
  },
  bullets: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    marginBottom: 28,
  },
  bullet: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  bulletText: {
    fontSize: 14,
    color: "#334155",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 18,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: "#374151",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  input: {
    padding: "11px 14px",
    border: "1.5px solid #e2e8f0",
    borderRadius: 10,
    fontSize: 14,
    color: "#0f172a",
    fontFamily: "'Poppins', sans-serif",
    transition: "border-color 0.2s, box-shadow 0.2s",
    background: "white",
  },
  uploadBox: {
    display: "block",
    border: "2px dashed #e2e8f0",
    borderRadius: 12,
    cursor: "pointer",
    overflow: "hidden",
    transition: "border-color 0.2s",
  },
  uploadInner: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    padding: "28px 20px",
  },
  uploadText: {
    fontSize: 13,
    fontWeight: 600,
    color: "#64748b",
  },
  uploadHint: {
    fontSize: 12,
    color: "#94a3b8",
  },
  previewWrap: {
    position: "relative",
    height: 160,
  },
  preview: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },
  previewOverlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(0,0,0,0.45)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    opacity: 0,
    transition: "opacity 0.2s",
  },
  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "11px 14px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: 9,
    fontSize: 13,
    color: "#991b1b",
  },
  primaryBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    padding: "13px",
    background: "linear-gradient(135deg, #2563eb, #7c3aed)",
    color: "white",
    border: "none",
    borderRadius: 10,
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "'Poppins', sans-serif",
    boxShadow: "0 6px 20px rgba(37,99,235,0.3)",
    transition: "transform 0.15s, box-shadow 0.15s",
  },
  skipBtn: {
    display: "block",
    width: "100%",
    padding: "10px",
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    fontSize: 13,
    cursor: "pointer",
    fontFamily: "'Poppins', sans-serif",
    marginTop: 8,
    textAlign: "center",
  },
  backBtn: {
    display: "block",
    width: "100%",
    padding: "10px",
    background: "transparent",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    color: "#64748b",
    fontSize: 13,
    cursor: "pointer",
    fontFamily: "'Poppins', sans-serif",
    textAlign: "center",
  },
  redirectNote: {
    marginTop: 16,
    fontSize: 13,
    color: "#94a3b8",
  },
};