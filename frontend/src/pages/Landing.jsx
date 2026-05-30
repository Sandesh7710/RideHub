import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const API = "http://localhost:5000/api";

export default function Landing() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    fetch(`${API}/vehicles`)
      .then(r => r.json())
      .then(j => setVehicles(Array.isArray(j?.data) ? j.data.slice(0, 3) : []))
      .catch(() => {});
  }, []);

  const features = [
    { icon: "💲", title: "Affordable Pricing",  desc: "Competitive rates with no hidden charges. Get the best value for your money." },
    { icon: "🔒", title: "Secure Payment",       desc: "Your transactions are protected with advanced encryption and secure gateways." },
    { icon: "🎧", title: "24/7 Support",         desc: "Our dedicated support team is always available to assist you anytime." },
    { icon: "⚙️", title: "Verified Vehicles",    desc: "All vehicles are thoroughly inspected and maintained for your safety." },
  ];

  const steps = [
    { n: "1", icon: "🚗", title: "Select Vehicle", desc: "Browse our wide range of vehicles and choose the perfect one for your needs." },
    { n: "2", icon: "💳", title: "Make Payment",   desc: "Complete your booking with our secure payment gateway and instant confirmation." },
    { n: "3", icon: "🎯", title: "Enjoy Ride",     desc: "Pick up your vehicle and enjoy a smooth, comfortable journey to your destination." },
  ];

  const typeBadgeColor = (type) => ({
    car:     { bg: "#e8f5e9", color: "#2e7d32", label: "Popular" },
    bike:    { bg: "#e3f2fd", color: "#1565c0", label: "Fast" },
    scooter: { bg: "#e8f5e9", color: "#2e7d32", label: "Green" },
  }[type] || { bg: "#f3e5f5", color: "#6a1b9a", label: "New" });

  return (
    <div style={s.page}>
      {/* ── NAVBAR ── */}
      <nav style={{ ...s.nav, ...(scrolled ? s.navScrolled : {}) }}>
        <div style={s.navInner}>
          <div style={s.logo}>
            <span style={s.logoIcon}>🚗</span>
            <span style={s.logoText}>RideHub</span>
          </div>
          <div style={s.navLinks}>
            {["Home", "About", "Services", "Contact"].map(l => (
              <a key={l} href="#" style={s.navLink}>{l}</a>
            ))}
          </div>
          <div style={s.navActions}>
            <button style={s.loginBtn} onClick={() => navigate("/login")}>Login</button>
            <button style={s.signupBtn} onClick={() => navigate("/signup")}>Sign Up</button>
          </div>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section style={s.hero}>
        <div style={s.heroOverlay} />
        <div style={s.heroBg} />
        <div style={s.heroContent}>
          <h1 style={s.heroH1}>Your Trusted Partner<br />for Seamless Rides</h1>
          <p style={s.heroSub}>Book premium vehicles with ease. No hidden charges, no hassle.</p>
          <div style={s.heroBtns}>
            <button style={s.heroPrimary} onClick={() => navigate("/signup")}>Get Started Now</button>
            <button style={s.heroSecondary} onClick={() => navigate("/login")}>Learn More</button>
          </div>
        </div>
        <div style={s.heroScroll}>
          <div style={s.scrollDot} />
        </div>
      </section>

      {/* ── FEATURED VEHICLES ── */}
      <section style={s.section}>
        <div style={s.sectionInner}>
          <div style={s.sectionHead}>
            <h2 style={s.sectionH2}>Featured Vehicles</h2>
            <p style={s.sectionSub}>Choose from our premium selection of vehicles for your next journey</p>
          </div>
          <div style={s.vehicleGrid}>
            {(vehicles.length > 0 ? vehicles : DEMO_VEHICLES).map((v, i) => {
              const badge = typeBadgeColor(v.type);
              return (
                <div key={v._id || i} style={s.vehicleCard}>
                  <div style={s.vehicleImgWrap}>
                    <img
                      src={v.image || DEMO_VEHICLES[i % 3]?.image}
                      alt={v.name}
                      style={s.vehicleImg}
                      onError={e => { e.target.src = "https://via.placeholder.com/280x160?text=Vehicle"; }}
                    />
                    <span style={{ ...s.vehicleBadge, background: badge.bg, color: badge.color }}>{badge.label}</span>
                  </div>
                  <div style={s.vehicleBody}>
                    <div style={s.vehicleName}>{v.name || DEMO_VEHICLES[i % 3]?.name}</div>
                    <div style={s.vehicleMeta}>
                      <span style={s.metaItem}><span style={s.metaIcon}>👥</span>{v.seats || 4} Seats</span>
                      <span style={s.metaItem}><span style={s.metaIcon}>⚡</span>{v.fuel || "Auto"}</span>
                    </div>
                    <div style={s.vehicleFooter}>
                      <div>
                        <span style={s.price}>${Math.round((v.pricePerHour || 25))}</span>
                        <span style={s.priceUnit}>/hour</span>
                      </div>
                      <button style={s.bookBtn} onClick={() => navigate("/signup")}>Book Now</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section style={s.howSection}>
        <div style={s.sectionInner}>
          <div style={s.sectionHead}>
            <h2 style={s.sectionH2}>How It Works</h2>
            <p style={s.sectionSub}>Book your ride in three simple steps</p>
          </div>

          {/* Step icons row */}
          <div style={s.stepsIconRow}>
            {steps.map((step, i) => (
              <div key={i} style={s.stepIconCol}>
                <div style={s.stepIconCircle}>
                  <span style={{ fontSize: 28 }}>{step.icon}</span>
                </div>
                {i < 2 && <div style={s.stepConnector} />}
              </div>
            ))}
          </div>

          {/* Step cards */}
          <div style={s.stepsGrid}>
            {steps.map((step, i) => (
              <div key={i} style={s.stepCard}>
                <div style={s.stepNum}>{step.n}</div>
                <div style={s.stepTitle}>{step.title}</div>
                <div style={s.stepDesc}>{step.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── WHY CHOOSE ── */}
      <section style={s.section}>
        <div style={s.sectionInner}>
          <div style={s.sectionHead}>
            <h2 style={s.sectionH2}>Why Choose RideHub</h2>
            <p style={s.sectionSub}>Experience the best vehicle booking service with unmatched benefits</p>
          </div>
          <div style={s.featureGrid}>
            {features.map((f, i) => (
              <div key={i} style={s.featureCard}>
                <div style={s.featureIconWrap}>
                  <span style={{ fontSize: 26 }}>{f.icon}</span>
                </div>
                <div style={s.featureTitle}>{f.title}</div>
                <div style={s.featureDesc}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={s.ctaSection}>
        <div style={s.ctaInner}>
          <h2 style={s.ctaH2}>Ready to Start Your Journey?</h2>
          <p style={s.ctaSub}>Join thousands of satisfied customers who trust RideHub for their transportation needs</p>
          <div style={s.ctaBtns}>
            <button style={s.ctaPrimary} onClick={() => navigate("/signup")}>Get Started Now</button>
            <button style={s.ctaSecondary} onClick={() => navigate("/login")}>Learn More</button>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={s.footer}>
        <div style={s.footerInner}>
          <div style={s.footerCol}>
            <div style={s.footerLogo}>
              <span style={s.logoIcon}>🚗</span>
              <span style={{ ...s.logoText, color: "white" }}>RideHub</span>
            </div>
            <p style={s.footerAbout}>Your trusted partner for seamless vehicle booking and transportation solutions.</p>
            <div style={s.socials}>
              {["f", "t", "ig", "in"].map(sc => (
                <div key={sc} style={s.socialIcon}>{sc === "f" ? "f" : sc === "t" ? "𝕏" : sc === "ig" ? "📷" : "in"}</div>
              ))}
            </div>
          </div>
          <div style={s.footerCol}>
            <div style={s.footerTitle}>Quick Links</div>
            {["Home", "About Us", "Our Services", "Pricing", "Contact"].map(l => (
              <a key={l} href="#" style={s.footerLink}>{l}</a>
            ))}
          </div>
          <div style={s.footerCol}>
            <div style={s.footerTitle}>Services</div>
            {["Car Rental", "Bike Rental", "EV Rental", "Corporate Plans", "Long Term Rental"].map(l => (
              <a key={l} href="#" style={s.footerLink}>{l}</a>
            ))}
          </div>
          <div style={s.footerCol}>
            <div style={s.footerTitle}>Contact Info</div>
            <div style={s.contactItem}>📍 123 Business Street, Suite 105<br />New York, NY 10001</div>
            <div style={s.contactItem}>📞 +1 (555) 123-4567</div>
            <div style={s.contactItem}>✉️ support@ridehub.com</div>
          </div>
        </div>
        <div style={s.footerBottom}>
          <span>© 2024 RideHub. All rights reserved. | <a href="#" style={s.footerBottomLink}>Privacy Policy</a></span>
        </div>
        <div style={s.footerTos}>
          <a href="#" style={s.footerBottomLink}>Terms of Service</a>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
        body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(30px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pulse { 0%,100% { transform:scale(1); } 50% { transform:scale(1.15); } }
        @keyframes scrollBounce { 0%,100% { transform:translateY(0); } 50% { transform:translateY(6px); } }
      `}</style>
    </div>
  );
}

const DEMO_VEHICLES = [
  { name: "Luxury Sedan", type: "car",     seats: 4, fuel: "Auto",    pricePerHour: 25, image: "https://images.unsplash.com/photo-1550355291-bbee04a2027a?w=400&h=220&fit=crop" },
  { name: "Sport Bike",   type: "bike",    seats: 2, fuel: "Sport",   pricePerHour: 15, image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=220&fit=crop" },
  { name: "Electric EV",  type: "scooter", seats: 5, fuel: "Electric", pricePerHour: 30, image: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=400&h=220&fit=crop" },
];

const BLUE = "#1a56db";
const DARK_BLUE = "#1e429f";

const s = {
  page: { fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", color: "#111827", background: "#fff" },

  /* NAV */
  nav: { position: "fixed", top: 0, left: 0, right: 0, zIndex: 100, padding: "14px 0", transition: "all 0.3s" },
  navScrolled: { background: "white", boxShadow: "0 1px 12px rgba(0,0,0,0.08)" },
  navInner: { maxWidth: 1200, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", gap: 32 },
  logo: { display: "flex", alignItems: "center", gap: 8, textDecoration: "none", marginRight: 8 },
  logoIcon: { fontSize: 22 },
  logoText: { fontSize: 20, fontWeight: 800, color: "#111827", letterSpacing: "-0.3px" },
  navLinks: { display: "flex", gap: 28, flex: 1 },
  navLink: { fontSize: 14, fontWeight: 500, color: "#374151", textDecoration: "none", transition: "color 0.15s" },
  navActions: { display: "flex", gap: 10, marginLeft: "auto" },
  loginBtn: { padding: "8px 20px", background: "transparent", border: "1.5px solid #d1d5db", borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer", color: "#374151", fontFamily: "inherit" },
  signupBtn: { padding: "8px 20px", background: BLUE, border: "none", borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer", color: "white", fontFamily: "inherit" },

  /* HERO */
  hero: { position: "relative", height: "72vh", minHeight: 500, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  heroBg: { position: "absolute", inset: 0, backgroundImage: "url('https://images.unsplash.com/photo-1486325212027-8081e485255e?w=1400&h=800&fit=crop')", backgroundSize: "cover", backgroundPosition: "center 40%" },
  heroOverlay: { position: "absolute", inset: 0, background: "linear-gradient(135deg, rgba(15,23,60,0.82) 0%, rgba(26,86,219,0.55) 100%)" },
  heroContent: { position: "relative", zIndex: 2, textAlign: "center", padding: "0 24px", animation: "fadeUp 0.8s ease both" },
  heroH1: { fontSize: "clamp(32px,5vw,58px)", fontWeight: 800, color: "white", lineHeight: 1.12, marginBottom: 18, letterSpacing: "-1px" },
  heroSub: { fontSize: 18, color: "rgba(255,255,255,0.82)", marginBottom: 36, fontWeight: 400 },
  heroBtns: { display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" },
  heroPrimary: { padding: "13px 32px", background: BLUE, border: "none", borderRadius: 7, fontSize: 15, fontWeight: 700, color: "white", cursor: "pointer", fontFamily: "inherit", transition: "transform 0.15s,box-shadow 0.15s", boxShadow: "0 4px 16px rgba(26,86,219,0.4)" },
  heroSecondary: { padding: "13px 32px", background: "rgba(255,255,255,0.12)", border: "1.5px solid rgba(255,255,255,0.45)", borderRadius: 7, fontSize: 15, fontWeight: 600, color: "white", cursor: "pointer", fontFamily: "inherit", backdropFilter: "blur(6px)" },
  heroScroll: { position: "absolute", bottom: 24, left: "50%", transform: "translateX(-50%)", zIndex: 2 },
  scrollDot: { width: 24, height: 24, borderRadius: "50%", background: "rgba(255,255,255,0.4)", animation: "scrollBounce 1.8s infinite" },

  /* SECTIONS */
  section: { padding: "80px 0", background: "white" },
  howSection: { padding: "80px 0", background: "#eef2ff" },
  sectionInner: { maxWidth: 1200, margin: "0 auto", padding: "0 24px" },
  sectionHead: { textAlign: "center", marginBottom: 52 },
  sectionH2: { fontSize: "clamp(26px,3vw,36px)", fontWeight: 800, color: "#111827", marginBottom: 10, letterSpacing: "-0.5px" },
  sectionSub: { fontSize: 15, color: "#6b7280", fontWeight: 400 },

  /* VEHICLE CARDS */
  vehicleGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 24 },
  vehicleCard: { border: "1px solid #e5e7eb", borderRadius: 14, overflow: "hidden", background: "white", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", transition: "transform 0.2s,box-shadow 0.2s" },
  vehicleImgWrap: { position: "relative", height: 180, background: "#f3f4f6", overflow: "hidden" },
  vehicleImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  vehicleBadge: { position: "absolute", top: 12, right: 12, fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20 },
  vehicleBody: { padding: "18px 20px" },
  vehicleName: { fontSize: 17, fontWeight: 700, color: "#111827", marginBottom: 10 },
  vehicleMeta: { display: "flex", gap: 16, marginBottom: 16 },
  metaItem: { display: "flex", alignItems: "center", gap: 5, fontSize: 13, color: "#6b7280" },
  metaIcon: { fontSize: 14 },
  vehicleFooter: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  price: { fontSize: 24, fontWeight: 800, color: BLUE },
  priceUnit: { fontSize: 13, color: "#9ca3af", fontWeight: 400 },
  bookBtn: { padding: "9px 20px", background: BLUE, border: "none", borderRadius: 7, fontSize: 13, fontWeight: 700, color: "white", cursor: "pointer", fontFamily: "inherit" },

  /* HOW IT WORKS */
  stepsIconRow: { display: "flex", alignItems: "center", justifyContent: "center", gap: 0, marginBottom: 32 },
  stepIconCol: { display: "flex", alignItems: "center" },
  stepIconCircle: { width: 72, height: 72, borderRadius: "50%", background: "white", boxShadow: "0 4px 20px rgba(26,86,219,0.15)", display: "flex", alignItems: "center", justifyContent: "center", border: `3px solid ${BLUE}` },
  stepConnector: { width: 120, height: 2, background: `linear-gradient(90deg, ${BLUE}, #93c5fd)`, margin: "0 -1px" },
  stepsGrid: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20 },
  stepCard: { background: "white", borderRadius: 14, padding: "28px 24px", boxShadow: "0 2px 16px rgba(0,0,0,0.07)", textAlign: "center", border: "1px solid #e5e7eb" },
  stepNum: { width: 32, height: 32, borderRadius: "50%", background: BLUE, color: "white", fontWeight: 800, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  stepTitle: { fontSize: 16, fontWeight: 700, color: "#111827", marginBottom: 10 },
  stepDesc: { fontSize: 13, color: "#6b7280", lineHeight: 1.65 },

  /* WHY CHOOSE */
  featureGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 20 },
  featureCard: { padding: "32px 24px", borderRadius: 14, border: "1px solid #e5e7eb", textAlign: "center", background: "#fafafa" },
  featureIconWrap: { width: 60, height: 60, borderRadius: "50%", background: BLUE, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 18px" },
  featureTitle: { fontSize: 15, fontWeight: 700, color: "#111827", marginBottom: 10 },
  featureDesc: { fontSize: 13, color: "#6b7280", lineHeight: 1.65 },

  /* CTA */
  ctaSection: { background: `linear-gradient(135deg, ${BLUE} 0%, ${DARK_BLUE} 100%)`, padding: "80px 24px", textAlign: "center" },
  ctaInner: { maxWidth: 640, margin: "0 auto" },
  ctaH2: { fontSize: "clamp(26px,3.5vw,38px)", fontWeight: 800, color: "white", marginBottom: 14, letterSpacing: "-0.5px" },
  ctaSub: { fontSize: 16, color: "rgba(255,255,255,0.8)", marginBottom: 36 },
  ctaBtns: { display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" },
  ctaPrimary: { padding: "13px 32px", background: "white", border: "none", borderRadius: 7, fontSize: 15, fontWeight: 700, color: BLUE, cursor: "pointer", fontFamily: "inherit" },
  ctaSecondary: { padding: "13px 32px", background: "transparent", border: "2px solid rgba(255,255,255,0.6)", borderRadius: 7, fontSize: 15, fontWeight: 600, color: "white", cursor: "pointer", fontFamily: "inherit" },

  /* FOOTER */
  footer: { background: "#111827", padding: "60px 0 0" },
  footerInner: { maxWidth: 1200, margin: "0 auto", padding: "0 24px 48px", display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1.5fr", gap: 40 },
  footerCol: { display: "flex", flexDirection: "column", gap: 8 },
  footerLogo: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8 },
  footerAbout: { fontSize: 13, color: "#9ca3af", lineHeight: 1.65, marginBottom: 8 },
  socials: { display: "flex", gap: 10, marginTop: 4 },
  socialIcon: { width: 32, height: 32, borderRadius: "50%", border: "1px solid #374151", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#9ca3af", cursor: "pointer" },
  footerTitle: { fontSize: 14, fontWeight: 700, color: "white", marginBottom: 8 },
  footerLink: { fontSize: 13, color: "#9ca3af", textDecoration: "none", lineHeight: 1.8 },
  contactItem: { fontSize: 13, color: "#9ca3af", lineHeight: 1.8 },
  footerBottom: { borderTop: "1px solid #1f2937", padding: "20px 24px", textAlign: "center", fontSize: 13, color: "#6b7280" },
  footerTos: { textAlign: "center", padding: "4px 24px 24px", fontSize: 13 },
  footerBottomLink: { color: "#9ca3af", textDecoration: "none" },
};