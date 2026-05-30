import { useState, useRef } from "react";
import {
  User, Mail, Phone, MapPin, Edit3, Save, X,
  Shield, CheckCircle, AlertCircle, Clock, Upload,
  Camera, FileText, Calendar, Star, Car, Package,
  ShoppingBag, Award, ChevronRight,
} from "lucide-react";

const API   = "http://localhost:5000/api";
const authH = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
  "Content-Type": "application/json",
});

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const isExpired = (d) => d && new Date(d) <= new Date();
const daysUntil = (d) => {
  if (!d) return null;
  const diff = new Date(d) - new Date();
  return Math.ceil(diff / 86400000);
};

export default function ProfileSection({ user, bookings = [], myOrders = [], myListings = [], onUserUpdate, showToast }) {
  /* ── Profile edit ── */
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm,    setProfileForm]    = useState({
    name:    user.name    || "",
    email:   user.email   || "",
    phone:   user.phone   || "",
    address: user.address || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  /* ── License edit ── */
  const [editingLicense, setEditingLicense] = useState(false);
  const [licenseForm,    setLicenseForm]    = useState({
    licenseNumber: user.license?.number  || "",
    licenseExpiry: user.license?.expiry
      ? new Date(user.license.expiry).toISOString().split("T")[0]
      : "",
    licenseImage:  user.license?.image   || "",
  });
  const [licensePreview, setLicensePreview] = useState(user.license?.image || "");
  const [savingLicense,  setSavingLicense]  = useState(false);
  const licenseFileRef = useRef(null);

  /* ── Avatar ── */
  const [avatarColor] = useState(() => {
    const colors = ["#2563eb", "#7c3aed", "#059669", "#dc2626", "#d97706", "#0891b2"];
    return colors[user.name?.charCodeAt(0) % colors.length] || "#2563eb";
  });

  /* ── Save profile ── */
  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const r = await fetch(`${API}/auth/me`, {
        method:  "PATCH",
        headers: authH(),
        body:    JSON.stringify(profileForm),
      });
      if (!r.ok) throw new Error();
      const updated = (await r.json())?.data ?? (await r.json());
      onUserUpdate?.(updated);
      showToast?.("Profile updated!");
      setEditingProfile(false);
    } catch {
      showToast?.("Update failed", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  /* ── Handle license image ── */
  const handleLicenseImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast?.("Max 5MB", "error"); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setLicensePreview(ev.target.result);
      setLicenseForm((f) => ({ ...f, licenseImage: ev.target.result }));
    };
    reader.readAsDataURL(file);
  };

  /* ── Save license ── */
  const saveLicense = async (e) => {
    e.preventDefault();
    if (!licenseForm.licenseNumber.trim()) { showToast?.("License number required", "error"); return; }
    if (!licenseForm.licenseExpiry)        { showToast?.("Expiry date required", "error"); return; }
    if (!licenseForm.licenseImage)         { showToast?.("Please upload license photo", "error"); return; }
    if (new Date(licenseForm.licenseExpiry) <= new Date()) {
      showToast?.("License is expired", "error"); return;
    }
    setSavingLicense(true);
    try {
      const r = await fetch(`${API}/auth/license`, {
        method:  "POST",
        headers: authH(),
        body:    JSON.stringify(licenseForm),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      onUserUpdate?.(j.data);
      showToast?.("License updated!");
      setEditingLicense(false);
    } catch (err) {
      showToast?.(err.message || "Failed", "error");
    } finally {
      setSavingLicense(false);
    }
  };

  /* ── Derived stats ── */
  const stats = [
    { icon: <Car size={18}/>,       label: "Bookings",      value: bookings.length,                                 color: "#2563eb", bg: "#eff6ff" },
    { icon: <ShoppingBag size={18}/>, label: "Orders",       value: myOrders.length,                                color: "#7c3aed", bg: "#fdf4ff" },
    { icon: <Package size={18}/>,   label: "Listings",      value: myListings.length,                               color: "#059669", bg: "#f0fdf4" },
    { icon: <CheckCircle size={18}/>, label: "Completed",   value: bookings.filter(b => b.status === "completed").length, color: "#0891b2", bg: "#f0f9ff" },
  ];

  const license      = user.license;
  const hasLicense   = license?.number && license.number.trim() !== "";
  const expired      = isExpired(license?.expiry);
  const days         = daysUntil(license?.expiry);
  const licenseColor = !hasLicense ? "#94a3b8" : expired ? "#dc2626" : days < 30 ? "#d97706" : "#059669";
  const licenseBg    = !hasLicense ? "#f8fafc"  : expired ? "#fef2f2" : days < 30 ? "#fffbeb"  : "#f0fdf4";
  const licenseLabel = !hasLicense ? "Not uploaded" : expired ? "Expired" : days < 30 ? `Expires in ${days} days` : "Valid";

  return (
    <div style={S.page}>

      {/* ── HERO HEADER ── */}
      <div style={S.hero}>
        <div style={S.heroInner}>
          {/* Avatar */}
          <div style={S.avatarWrap}>
            <div style={{ ...S.avatar, background: `linear-gradient(135deg, ${avatarColor}, ${avatarColor}cc)` }}>
              {user.name?.[0]?.toUpperCase() || "U"}
            </div>
            <div style={S.avatarBadge}>
              <User size={10} color="white"/>
            </div>
          </div>

          {/* Name + meta */}
          <div style={S.heroInfo}>
            <h1 style={S.heroName}>{user.name}</h1>
            <p style={S.heroEmail}>{user.email}</p>
            <div style={S.heroBadges}>
              <span style={S.roleBadge}>
                <Shield size={11}/> User
              </span>
              <span style={S.joinBadge}>
                <Calendar size={11}/> Joined {fmtDate(user.createdAt)}
              </span>
            </div>
          </div>

          {/* Edit button */}
          {!editingProfile && (
            <button style={S.editHeroBtn} onClick={() => {
              setProfileForm({ name: user.name || "", email: user.email || "", phone: user.phone || "", address: user.address || "" });
              setEditingProfile(true);
            }}>
              <Edit3 size={14}/> Edit Profile
            </button>
          )}
        </div>
      </div>

      {/* ── STATS ROW ── */}
      <div style={S.statsRow}>
        {stats.map((s, i) => (
          <div key={i} style={S.statCard}>
            <div style={{ ...S.statIcon, background: s.bg, color: s.color }}>{s.icon}</div>
            <div style={S.statVal}>{s.value}</div>
            <div style={S.statLabel}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={S.twoCol}>

        {/* ── LEFT COLUMN ── */}
        <div style={S.col}>

          {/* Personal Info Card */}
          <div style={S.card}>
            <div style={S.cardHead}>
              <div style={S.cardTitle}><User size={16} color="#2563eb"/> Personal Info</div>
              {!editingProfile && (
                <button style={S.smallEditBtn} onClick={() => {
                  setProfileForm({ name: user.name || "", email: user.email || "", phone: user.phone || "", address: user.address || "" });
                  setEditingProfile(true);
                }}>
                  <Edit3 size={13}/> Edit
                </button>
              )}
            </div>

            {!editingProfile ? (
              <div style={S.infoList}>
                {[
                  { icon: <User size={14}/>,    label: "Full Name", value: user.name     || "—" },
                  { icon: <Mail size={14}/>,    label: "Email",     value: user.email    || "—" },
                  { icon: <Phone size={14}/>,   label: "Phone",     value: user.phone    || "Not set" },
                  { icon: <MapPin size={14}/>,  label: "Address",   value: user.address  || "Not set" },
                  { icon: <Calendar size={14}/>,label: "Member since", value: fmtDate(user.createdAt) },
                ].map((f, i) => (
                  <div key={i} style={S.infoRow}>
                    <div style={S.infoIcon}>{f.icon}</div>
                    <div>
                      <div style={S.infoLabel}>{f.label}</div>
                      <div style={S.infoVal}>{f.value}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <form onSubmit={saveProfile} style={S.form}>
                {[
                  { k: "name",    label: "Full Name", type: "text",  placeholder: "Your full name" },
                  { k: "email",   label: "Email",     type: "email", placeholder: "your@email.com" },
                  { k: "phone",   label: "Phone",     type: "tel",   placeholder: "+977 98XXXXXXXX" },
                  { k: "address", label: "Address",   type: "text",  placeholder: "Your address",  full: true },
                ].map((f) => (
                  <div key={f.k} style={{ gridColumn: f.full ? "1 / -1" : "auto" }}>
                    <label style={S.formLabel}>{f.label}</label>
                    <input
                      type={f.type}
                      value={profileForm[f.k]}
                      onChange={(e) => setProfileForm((p) => ({ ...p, [f.k]: e.target.value }))}
                      placeholder={f.placeholder}
                      style={S.formInput}
                    />
                  </div>
                ))}
                <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, marginTop: 4 }}>
                  <button type="submit" style={S.saveBtn} disabled={savingProfile}>
                    <Save size={14}/> {savingProfile ? "Saving…" : "Save Changes"}
                  </button>
                  <button type="button" style={S.cancelBtn} onClick={() => setEditingProfile(false)}>
                    <X size={14}/> Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Activity Summary Card */}
          <div style={S.card}>
            <div style={S.cardHead}>
              <div style={S.cardTitle}><Award size={16} color="#7c3aed"/> Activity</div>
            </div>
            <div style={S.activityList}>
              {[
                { label: "Active Rentals",    value: bookings.filter(b => b.status === "active").length,    color: "#059669" },
                { label: "Pending Bookings",  value: bookings.filter(b => b.status === "pending").length,   color: "#d97706" },
                { label: "Cancelled",         value: bookings.filter(b => b.status === "cancelled").length, color: "#dc2626" },
                { label: "Active Orders",     value: myOrders.filter(o => o.status === "active").length,    color: "#2563eb" },
                { label: "Live Listings",     value: myListings.filter(l => l.status === "approved").length, color: "#7c3aed" },
                { label: "Pending Listings",  value: myListings.filter(l => l.status === "pending").length, color: "#d97706" },
              ].map((a, i) => (
                <div key={i} style={S.activityRow}>
                  <span style={S.activityLabel}>{a.label}</span>
                  <span style={{ ...S.activityVal, color: a.color }}>{a.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN ── */}
        <div style={S.col}>

          {/* Driving License Card */}
          <div style={{ ...S.card, borderTop: `3px solid ${licenseColor}` }}>
            <div style={S.cardHead}>
              <div style={S.cardTitle}><FileText size={16} color={licenseColor}/> Driving License</div>
              {!editingLicense && (
                <button style={{ ...S.smallEditBtn, color: licenseColor, borderColor: licenseColor + "40" }}
                  onClick={() => {
                    setLicenseForm({
                      licenseNumber: license?.number || "",
                      licenseExpiry: license?.expiry ? new Date(license.expiry).toISOString().split("T")[0] : "",
                      licenseImage:  license?.image  || "",
                    });
                    setLicensePreview(license?.image || "");
                    setEditingLicense(true);
                  }}>
                  <Edit3 size={13}/> {hasLicense ? "Update" : "Upload"}
                </button>
              )}
            </div>

            {!editingLicense ? (
              <div>
                {/* Status badge */}
                <div style={{ ...S.licenseBadge, background: licenseBg, color: licenseColor }}>
                  {!hasLicense
                    ? <><AlertCircle size={14}/> No license uploaded</>
                    : expired
                      ? <><AlertCircle size={14}/> License expired</>
                      : days < 30
                        ? <><Clock size={14}/> Expiring soon — {days} days left</>
                        : <><CheckCircle size={14}/> Valid license</>}
                </div>

                {hasLicense && (
                  <div style={S.licenseDetails}>
                    {/* License image */}
                    {license.image && (
                      <div style={S.licenseImgWrap}>
                        <img src={license.image} alt="License" style={S.licenseImg}/>
                        <div style={S.licenseImgOverlay}>
                          <FileText size={16} color="white"/>
                          <span style={{ color: "white", fontSize: 11, marginTop: 4 }}>License Photo</span>
                        </div>
                      </div>
                    )}

                    <div style={S.infoList}>
                      {[
                        { icon: <FileText size={14}/>,  label: "License Number", value: license.number },
                        { icon: <Calendar size={14}/>,  label: "Expiry Date",    value: fmtDate(license.expiry) },
                        { icon: <Clock size={14}/>,     label: "Submitted",      value: fmtDate(license.submittedAt) },
                        {
                          icon: license.verified
                            ? <CheckCircle size={14} color="#059669"/>
                            : <Clock size={14} color="#d97706"/>,
                          label: "Verification",
                          value: license.verified ? "Verified by admin" : "Pending verification",
                          valueColor: license.verified ? "#059669" : "#d97706",
                        },
                      ].map((f, i) => (
                        <div key={i} style={S.infoRow}>
                          <div style={S.infoIcon}>{f.icon}</div>
                          <div>
                            <div style={S.infoLabel}>{f.label}</div>
                            <div style={{ ...S.infoVal, color: f.valueColor || "#0f172a" }}>{f.value}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!hasLicense && (
                  <div style={S.noLicenseBox}>
                    <FileText size={36} color="#cbd5e1"/>
                    <p style={{ fontSize: 13, color: "#64748b", marginTop: 10, textAlign: "center", lineHeight: 1.6 }}>
                      Upload your driving license to unlock vehicle bookings on RideHub.
                    </p>
                    <button style={S.uploadLicenseBtn} onClick={() => setEditingLicense(true)}>
                      <Upload size={15}/> Upload License
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={saveLicense} style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                {/* License Number */}
                <div>
                  <label style={S.formLabel}>License Number *</label>
                  <input
                    type="text"
                    value={licenseForm.licenseNumber}
                    onChange={(e) => setLicenseForm((f) => ({ ...f, licenseNumber: e.target.value }))}
                    placeholder="e.g. BA-12-012345678"
                    style={S.formInput}
                    required
                  />
                </div>

                {/* Expiry Date */}
                <div>
                  <label style={S.formLabel}>Expiry Date *</label>
                  <input
                    type="date"
                    value={licenseForm.licenseExpiry}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setLicenseForm((f) => ({ ...f, licenseExpiry: e.target.value }))}
                    style={S.formInput}
                    required
                  />
                </div>

                {/* Photo upload */}
                <div>
                  <label style={S.formLabel}>License Photo *</label>
                  <label style={S.uploadBox} onClick={() => licenseFileRef.current?.click()}>
                    {licensePreview ? (
                      <div style={{ position: "relative" }}>
                        <img src={licensePreview} alt="preview" style={{ width: "100%", height: 140, objectFit: "cover", borderRadius: 8, display: "block" }}/>
                        <div style={S.changePhotoOverlay}>
                          <Camera size={18} color="white"/>
                          <span style={{ color: "white", fontSize: 11, marginTop: 4 }}>Change photo</span>
                        </div>
                      </div>
                    ) : (
                      <div style={S.uploadInner}>
                        <Upload size={28} color="#94a3b8"/>
                        <span style={{ fontSize: 13, fontWeight: 600, color: "#64748b", marginTop: 8 }}>Click to upload</span>
                        <span style={{ fontSize: 11, color: "#94a3b8" }}>JPG, PNG up to 5MB</span>
                      </div>
                    )}
                  </label>
                  <input
                    ref={licenseFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLicenseImage}
                    style={{ display: "none" }}
                  />
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button type="submit" style={S.saveBtn} disabled={savingLicense}>
                    <Save size={14}/> {savingLicense ? "Saving…" : "Save License"}
                  </button>
                  <button type="button" style={S.cancelBtn} onClick={() => setEditingLicense(false)}>
                    <X size={14}/> Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Recent Bookings Card */}
          {bookings.length > 0 && (
            <div style={S.card}>
              <div style={S.cardHead}>
                <div style={S.cardTitle}><Car size={16} color="#0891b2"/> Recent Bookings</div>
              </div>
              <div>
                {bookings.slice(0, 4).map((b, i) => {
                  const statusColors = {
                    pending:   { bg: "#fef9c3", color: "#854d0e" },
                    approved:  { bg: "#dbeafe", color: "#1d4ed8" },
                    paid:      { bg: "#ede9fe", color: "#6d28d9" },
                    active:    { bg: "#dcfce7", color: "#166534" },
                    completed: { bg: "#f0fdf4", color: "#166534" },
                    cancelled: { bg: "#fee2e2", color: "#991b1b" },
                  };
                  const sc = statusColors[b.status] || { bg: "#f1f5f9", color: "#475569" };
                  return (
                    <div key={b._id || i} style={{ ...S.recentRow, borderBottom: i < Math.min(bookings.length, 4) - 1 ? "1px solid #f1f5f9" : "none" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{b.vehicleName}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
                          {b.startDate ? new Date(b.startDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : ""}
                          {b.endDate   ? ` → ${new Date(b.endDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}` : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: sc.bg, color: sc.color }}>
                          {b.status}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#2563eb" }}>₹{b.totalAmount || 0}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

const S = {
  page: { fontFamily: "'Poppins', sans-serif" },

  /* Hero */
  hero: {
    background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #1e1b4b 100%)",
    borderRadius: 16,
    padding: "28px 28px 32px",
    marginBottom: 20,
    position: "relative",
    overflow: "hidden",
  },
  heroInner: { display: "flex", alignItems: "flex-start", gap: 20, position: "relative", zIndex: 1 },
  avatarWrap: { position: "relative", flexShrink: 0 },
  avatar: {
    width: 72, height: 72, borderRadius: "50%",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "white", fontSize: 28, fontWeight: 800,
    border: "3px solid rgba(255,255,255,0.25)",
    boxShadow: "0 0 0 4px rgba(255,255,255,0.08)",
  },
  avatarBadge: {
    position: "absolute", bottom: 2, right: 2,
    width: 20, height: 20, borderRadius: "50%",
    background: "#2563eb", border: "2px solid white",
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  heroInfo: { flex: 1, paddingTop: 4 },
  heroName:  { fontSize: 22, fontWeight: 800, color: "white", margin: 0 },
  heroEmail: { fontSize: 13, color: "rgba(255,255,255,0.6)", margin: "4px 0 10px" },
  heroBadges: { display: "flex", gap: 8, flexWrap: "wrap" },
  roleBadge: {
    display: "inline-flex", alignItems: "center", gap: 5,
    fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20,
    background: "rgba(37,99,235,0.4)", color: "#93c5fd",
    border: "1px solid rgba(147,197,253,0.3)",
  },
  joinBadge: {
    display: "inline-flex", alignItems: "center", gap: 5,
    fontSize: 11, fontWeight: 500, padding: "3px 10px", borderRadius: 20,
    background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)",
  },
  editHeroBtn: {
    display: "flex", alignItems: "center", gap: 6, flexShrink: 0,
    padding: "8px 16px", background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)", borderRadius: 8,
    color: "white", fontSize: 13, fontWeight: 600, cursor: "pointer",
    fontFamily: "'Poppins', sans-serif", backdropFilter: "blur(8px)",
  },

  /* Stats */
  statsRow: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 },
  statCard: {
    background: "white", borderRadius: 12, padding: "16px 14px", textAlign: "center",
    boxShadow: "0 2px 10px rgba(0,0,0,0.05)", border: "1px solid #f1f5f9",
  },
  statIcon: { width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 8px" },
  statVal:  { fontSize: 22, fontWeight: 800, color: "#0f172a" },
  statLabel:{ fontSize: 11, color: "#64748b", marginTop: 2 },

  /* Two column layout */
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" },
  col:    { display: "flex", flexDirection: "column", gap: 16 },

  /* Card */
  card: {
    background: "white", borderRadius: 14, padding: "20px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.05)", border: "1px solid #f1f5f9",
  },
  cardHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  cardTitle:{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, color: "#0f172a" },
  smallEditBtn: {
    display: "flex", alignItems: "center", gap: 5,
    padding: "5px 12px", background: "#eff6ff",
    border: "1px solid #bfdbfe", borderRadius: 7,
    color: "#2563eb", fontSize: 12, fontWeight: 600,
    cursor: "pointer", fontFamily: "'Poppins', sans-serif",
  },

  /* Info rows */
  infoList: { display: "flex", flexDirection: "column", gap: 14 },
  infoRow:  { display: "flex", alignItems: "flex-start", gap: 12 },
  infoIcon: {
    width: 30, height: 30, borderRadius: 8, background: "#f8fafc",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "#64748b", flexShrink: 0, marginTop: 2,
  },
  infoLabel:{ fontSize: 11, color: "#94a3b8", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" },
  infoVal:  { fontSize: 13, fontWeight: 600, color: "#0f172a", marginTop: 2 },

  /* Form */
  form: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 },
  formLabel: { display: "block", fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 },
  formInput: {
    width: "100%", padding: "9px 12px",
    border: "1.5px solid #e2e8f0", borderRadius: 8,
    fontSize: 13, color: "#0f172a", outline: "none",
    fontFamily: "'Poppins', sans-serif", background: "#fafafa",
    boxSizing: "border-box",
  },
  saveBtn: {
    display: "flex", alignItems: "center", gap: 6,
    padding: "10px 18px", background: "linear-gradient(135deg,#2563eb,#7c3aed)",
    color: "white", border: "none", borderRadius: 8,
    fontSize: 13, fontWeight: 700, cursor: "pointer",
    fontFamily: "'Poppins', sans-serif",
  },
  cancelBtn: {
    display: "flex", alignItems: "center", gap: 6,
    padding: "10px 16px", background: "white",
    border: "1px solid #e2e8f0", borderRadius: 8,
    fontSize: 13, color: "#64748b", cursor: "pointer",
    fontFamily: "'Poppins', sans-serif",
  },

  /* License */
  licenseBadge: {
    display: "flex", alignItems: "center", gap: 8,
    padding: "10px 14px", borderRadius: 10,
    fontSize: 13, fontWeight: 600, marginBottom: 16,
  },
  licenseDetails: { display: "flex", flexDirection: "column", gap: 16 },
  licenseImgWrap: { borderRadius: 10, overflow: "hidden", position: "relative", height: 140 },
  licenseImg:     { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  licenseImgOverlay: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    background: "linear-gradient(to top, rgba(0,0,0,0.6), transparent)",
    padding: "20px 12px 10px",
    display: "flex", flexDirection: "column", alignItems: "flex-start",
  },
  noLicenseBox: {
    display: "flex", flexDirection: "column", alignItems: "center",
    padding: "24px 16px", background: "#f8fafc", borderRadius: 10,
    border: "2px dashed #e2e8f0",
  },
  uploadLicenseBtn: {
    marginTop: 14, display: "flex", alignItems: "center", gap: 6,
    padding: "10px 20px", background: "linear-gradient(135deg,#2563eb,#7c3aed)",
    color: "white", border: "none", borderRadius: 8,
    fontSize: 13, fontWeight: 700, cursor: "pointer",
    fontFamily: "'Poppins', sans-serif",
  },
  uploadBox: {
    display: "block", border: "2px dashed #e2e8f0", borderRadius: 10,
    cursor: "pointer", overflow: "hidden", transition: "border-color 0.2s",
  },
  uploadInner: {
    display: "flex", flexDirection: "column", alignItems: "center",
    padding: "24px 20px",
  },
  changePhotoOverlay: {
    position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)",
    display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", opacity: 0, transition: "opacity 0.2s",
  },

  /* Activity */
  activityList: { display: "flex", flexDirection: "column", gap: 0 },
  activityRow: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "10px 0", borderBottom: "1px solid #f8fafc",
  },
  activityLabel: { fontSize: 13, color: "#475569" },
  activityVal:   { fontSize: 14, fontWeight: 800 },

  /* Recent bookings */
  recentRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0" },
};