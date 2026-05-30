import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Calendar, Car, CreditCard, LogOut,
  CheckCircle, XCircle, AlertCircle, Search, Plus, Edit2, Trash2,
  X, TrendingUp, Shield, RefreshCw, Eye, Clock, ThumbsUp, ThumbsDown,
  Tag, ShoppingBag, Banknote, MessageCircle, FileText,
} from "lucide-react";

import { InlineChatPanel, chatGlobalStyles } from "../components/ChatPanel";

const API = "http://localhost:5000/api";
const aH  = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });
const uw  = (j) => j?.data ?? j;
const fmt = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" }) : "—";
const PM  = { qr:"📱 QR", cash:"💵 Cash", card:"💳 Card", esewa:"🟢 eSewa", khalti:"🟣 Khalti", bank:"🏦 Bank" };

const pillColor = (s) => ({
  pending:          { bg:"#fef9c3", cl:"#854d0e" },
  awaiting_payment: { bg:"#e0f2fe", cl:"#0369a1" },
  paid:             { bg:"#ede9fe", cl:"#6d28d9" },
  active:           { bg:"#dcfce7", cl:"#166534" },
  completed:        { bg:"#f0fdf4", cl:"#166534" },
  cancelled:        { bg:"#fee2e2", cl:"#991b1b" },
  rejected:         { bg:"#fee2e2", cl:"#991b1b" },
  approved:         { bg:"#dbeafe", cl:"#1d4ed8" },
  proof_submitted:  { bg:"#e0f2fe", cl:"#0369a1" },
  refunded:         { bg:"#fef9c3", cl:"#854d0e" },
  failed:           { bg:"#fee2e2", cl:"#991b1b" },
  inactive:         { bg:"#f1f5f9", cl:"#475569" },
  maintenance:      { bg:"#fef3c7", cl:"#92400e" },
}[s] || { bg:"#f1f5f9", cl:"#64748b" });

const Pill = ({ s, label }) => {
  const c = pillColor(s);
  return <span style={{ display:"inline-block", padding:"3px 10px", borderRadius:20, fontSize:11, fontWeight:700, textTransform:"capitalize", background:c.bg, color:c.cl }}>{label || s}</span>;
};

export default function Admin() {
  const navigate = useNavigate();

  const [admin,    setAdmin]    = useState(null);
  const [users,    setUsers]    = useState([]);
  const [bookings, setBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [payments, setPayments] = useState([]);
  const [listings, setListings] = useState([]);
  const [mOrders,  setMOrders]  = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [tab,      setTab]      = useState("overview");
  const [toast,    setToast]    = useState(null);

  /* filters */
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingFilter, setBookingFilter] = useState("all");
  const [userSearch,    setUserSearch]    = useState("");
  const [vehicleType,   setVehicleType]   = useState("all");
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [listingFilter, setListingFilter] = useState("pending");
  const [listingSearch, setListingSearch] = useState("");
  const [orderFilter,   setOrderFilter]   = useState("pending");
  const [orderSearch,   setOrderSearch]   = useState("");
  const [licenseFilter, setLicenseFilter] = useState("pending");

  /* vehicle modal */
  const [vehicleModal,  setVehicleModal]  = useState(null);
  const [vehicleForm,   setVehicleForm]   = useState({ name:"", type:"car", pricePerDay:"", pricePerHour:"", description:"", image:"", status:"active" });
  const [savingVehicle, setSavingVehicle] = useState(false);

  /* action spinners */
  const [actionLoading, setActionLoading] = useState({});

  /* fleet-booking payment modals */
  const [proofModal,  setProofModal]  = useState(null);
  const [proofTxnId,  setProofTxnId]  = useState("");
  const [proofNote,   setProofNote]   = useState("");
  const [proofSaving, setProofSaving] = useState(false);
  const [rentalModal,  setRentalModal]  = useState(null);
  const [rentalNote,   setRentalNote]   = useState("");
  const [rentalSaving, setRentalSaving] = useState(false);

  /* listing review modal */
  const [listingModal,  setListingModal]  = useState(null);
  const [listingNote,   setListingNote]   = useState("");
  const [listingSaving, setListingSaving] = useState(false);

  /* marketplace order modal */
  const [orderModal,  setOrderModal]  = useState(null);
  const [orderNote,   setOrderNote]   = useState("");
  const [orderSaving, setOrderSaving] = useState(false);

  /* marketplace payment-verify modal */
  const [mPayModal,  setMPayModal]  = useState(null);
  const [mPayNote,   setMPayNote]   = useState("");
  const [mPaySaving, setMPaySaving] = useState(false);

  /* license modal */
  const [licenseModal,  setLicenseModal]  = useState(null);
  const [licenseNote,   setLicenseNote]   = useState("");
  const [licenseSaving, setLicenseSaving] = useState(false);

  /* user detail */
  const [userDetail, setUserDetail] = useState(null);

  /* ── fetch all ── */
  const fetchAll = useCallback(async () => {
    setLoading(true);
    const token = localStorage.getItem("token");
    if (!token) { navigate("/login"); return; }
    try {
      const [meR, uR, bR, vR, pR, lR, oR, licR] = await Promise.all([
        fetch(`${API}/auth/me`,                { headers: aH() }),
        fetch(`${API}/admin/users`,            { headers: aH() }),
        fetch(`${API}/admin/bookings`,         { headers: aH() }),
        fetch(`${API}/vehicles`),
        fetch(`${API}/admin/payments`,         { headers: aH() }),
        fetch(`${API}/listings/all`,           { headers: aH() }),
        fetch(`${API}/marketplace-orders/all`, { headers: aH() }),
        fetch(`${API}/admin/licenses?status=all`, { headers: aH() }),
      ]);
      if (!meR.ok) { navigate("/login"); return; }
      setAdmin(uw(await meR.json()));
      const parse = async (r) => r.ok ? uw(await r.json()) : [];
      const [uD, bD, vD, pD, lD, oD, licD] = await Promise.all([
        parse(uR), parse(bR), parse(vR), parse(pR),
        parse(lR), parse(oR), parse(licR),
      ]);
      setUsers   (Array.isArray(uD)   ? uD   : []);
      setBookings(Array.isArray(bD)   ? bD   : []);
      setVehicles(Array.isArray(vD)   ? vD   : []);
      setPayments(Array.isArray(pD)   ? pD   : []);
      setListings(Array.isArray(lD)   ? lD   : []);
      setMOrders (Array.isArray(oD)   ? oD   : []);
      setLicenses(Array.isArray(licD) ? licD : []);
    } catch { navigate("/login"); }
    finally  { setLoading(false); }
  }, [navigate]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const flash = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  /* ── Fleet booking accept/reject ── */
  const decideBooking = async (id, status) => {
    setActionLoading(s => ({ ...s, [id]: true }));
    try {
      const r = await fetch(`${API}/bookings/${id}`, { method:"PATCH", headers:aH(), body:JSON.stringify({ status }) });
      if (!r.ok) throw new Error();
      setBookings(bs => bs.map(b => b._id===id ? { ...b, status } : b));
      flash(status==="approved" ? "Booking approved!" : "Booking rejected.");
    } catch { flash("Action failed","error"); }
    finally  { setActionLoading(s => ({ ...s, [id]: false })); }
  };

  /* ── Marketplace order: accept / reject ── */
  const decideOrder = async (decision) => {
    if (!orderModal) return;
    setOrderSaving(true);
    const oid = orderModal._id || orderModal.id;
    try {
      const r = await fetch(`${API}/marketplace-orders/${oid}/admin-decision`, {
        method:"PATCH", headers:aH(),
        body:JSON.stringify({ decision, adminNote: orderNote }),
      });
      if (!r.ok) { const j = await r.json(); throw new Error(j.error); }
      const updated = uw(await r.json());
      setMOrders(os => os.map(o => o._id===oid ? updated : o));
      flash(decision==="approved" ? "✅ Order approved!" : "❌ Order rejected.");
      setOrderModal(null); setOrderNote("");
    } catch (err) { flash(err.message || "Failed","error"); }
    finally  { setOrderSaving(false); }
  };

  /* ── Marketplace payment: verify / reject ── */
  const verifyMPayment = async (verified) => {
    if (!mPayModal) return;
    setMPaySaving(true);
    const oid = mPayModal._id || mPayModal.id;
    try {
      const r = await fetch(`${API}/marketplace-orders/${oid}/verify-payment`, {
        method:"PATCH", headers:aH(),
        body:JSON.stringify({ verified, adminNote: mPayNote }),
      });
      if (!r.ok) { const j = await r.json(); throw new Error(j.error); }
      const updated = uw(await r.json());
      setMOrders(os => os.map(o => o._id===oid ? updated : o));
      flash(verified ? "💰 Payment verified!" : "⚠️ Payment rejected.");
      setMPayModal(null); setMPayNote("");
    } catch (err) { flash(err.message || "Failed","error"); }
    finally  { setMPaySaving(false); }
  };

  /* ── Marketplace order: mark completed ── */
  const completeOrder = async (id) => {
    setActionLoading(s => ({ ...s, [id]: true }));
    try {
      const r = await fetch(`${API}/marketplace-orders/${id}/complete`, { method:"PATCH", headers:aH() });
      if (!r.ok) throw new Error();
      setMOrders(os => os.map(o => o._id===id ? { ...o, status:"completed" } : o));
      flash("Order marked as completed!");
    } catch { flash("Failed","error"); }
    finally  { setActionLoading(s => ({ ...s, [id]: false })); }
  };

  /* ── Fleet payment verification ── */
  const verifyFleetProof = async (approved) => {
    if (!proofModal) return; setProofSaving(true);
    const pid = proofModal._id||proofModal.id;
    try {
      const r = await fetch(`${API}/payments/${pid}/verify-qr`, { method:"PATCH", headers:aH(), body:JSON.stringify({ approved, transactionId:proofTxnId, adminNote:proofNote }) });
      if (!r.ok) { const j=await r.json(); throw new Error(j.error); }
      const { payment, booking } = uw(await r.json());
      setPayments(ps => ps.map(p => p._id===pid ? payment : p));
      if (approved && booking) setBookings(bs => bs.map(b => b._id===booking._id ? booking : b));
      flash(approved ? "Payment verified!" : "Proof rejected.");
      setProofModal(null); setProofTxnId(""); setProofNote("");
    } catch (err) { flash(err.message||"Failed","error"); }
    finally  { setProofSaving(false); }
  };

  const submitRentalDecision = async (decision) => {
    if (!rentalModal) return; setRentalSaving(true);
    const pid = rentalModal._id||rentalModal.id;
    try {
      const r = await fetch(`${API}/payments/${pid}/rental-decision`, { method:"PATCH", headers:aH(), body:JSON.stringify({ decision, adminNote:rentalNote }) });
      if (!r.ok) { const j=await r.json(); throw new Error(j.error); }
      const { payment, booking } = uw(await r.json());
      setPayments(ps => ps.map(p => p._id===pid ? payment : p));
      if (booking) setBookings(bs => bs.map(b => b._id===booking._id ? booking : b));
      flash(decision==="approved" ? "Rental activated!" : "Rental declined.");
      setRentalModal(null); setRentalNote("");
    } catch (err) { flash(err.message||"Failed","error"); }
    finally  { setRentalSaving(false); }
  };

  /* ── Listing review ── */
  const reviewListing = async (decision) => {
    if (!listingModal) return; setListingSaving(true);
    const lid = listingModal._id||listingModal.id;
    try {
      const r = await fetch(`${API}/listings/${lid}/review`, { method:"PATCH", headers:aH(), body:JSON.stringify({ decision, adminNote:listingNote }) });
      if (!r.ok) { const j=await r.json(); throw new Error(j.error); }
      const updated = uw(await r.json());
      setListings(ls => ls.map(l => l._id===lid ? updated : l));
      flash(decision==="approved" ? "Listing approved & live!" : "Listing rejected.");
      setListingModal(null); setListingNote("");
    } catch (err) { flash(err.message||"Failed","error"); }
    finally  { setListingSaving(false); }
  };

  /* ── License decision ── */
  const decideLicense = async (decision) => {
    if (!licenseModal) return;
    setLicenseSaving(true);
    const uid = licenseModal._id || licenseModal.id;
    try {
      const r = await fetch(`${API}/admin/licenses/${uid}`, {
        method: "PATCH", headers: aH(),
        body: JSON.stringify({ decision, adminNote: licenseNote }),
      });
      if (!r.ok) { const j = await r.json(); throw new Error(j.error); }
      const updated = uw(await r.json());
      setLicenses(ls => ls.map(l => (l._id||l.id) === uid ? updated : l));
      flash(decision === "approved" ? "✅ License approved!" : "❌ License rejected.");
      setLicenseModal(null); setLicenseNote("");
    } catch (err) { flash(err.message || "Failed", "error"); }
    finally { setLicenseSaving(false); }
  };

  /* ── Vehicle CRUD ── */
  const openAddVehicle  = () => { setVehicleForm({ name:"", type:"car", pricePerDay:"", pricePerHour:"", description:"", image:"", status:"active" }); setVehicleModal("add"); };
  const openEditVehicle = (v) => { setVehicleForm({ name:v.name||"", type:v.type||"car", pricePerDay:v.pricePerDay||"", pricePerHour:v.pricePerHour||"", description:v.description||"", image:v.image||"", status:v.status||"active" }); setVehicleModal(v); };

  const saveVehicle = async (e) => {
    e.preventDefault(); setSavingVehicle(true);
    const isEdit = vehicleModal !== "add";
    const id = isEdit ? (vehicleModal._id||vehicleModal.id) : null;
    try {
      const r = await fetch(isEdit ? `${API}/vehicles/${id}` : `${API}/vehicles`, {
        method: isEdit?"PATCH":"POST", headers:aH(),
        body: JSON.stringify({ ...vehicleForm, pricePerDay:Number(vehicleForm.pricePerDay), pricePerHour:Number(vehicleForm.pricePerHour) }),
      });
      if (!r.ok) throw new Error();
      const saved = uw(await r.json());
      if (isEdit) setVehicles(vs => vs.map(v => v._id===id ? saved : v));
      else setVehicles(vs => [saved, ...vs]);
      flash(isEdit ? "Vehicle updated!" : "Vehicle added!"); setVehicleModal(null);
    } catch { flash("Save failed","error"); }
    finally  { setSavingVehicle(false); }
  };

  const deleteVehicle = async (id) => {
    if (!window.confirm("Delete this vehicle?")) return;
    try {
      await fetch(`${API}/vehicles/${id}`, { method:"DELETE", headers:aH() });
      setVehicles(vs => vs.filter(v => v._id!==id)); flash("Vehicle deleted.");
    } catch { flash("Delete failed","error"); }
  };

  /* ── Derived counts ── */
  const pendingListings  = listings.filter(l => l.status==="pending").length;
  const pendingOrders    = mOrders.filter(o => o.status==="pending").length;
  const pendingMPay      = mOrders.filter(o => o.status==="paid").length;
  const pendingProofs    = payments.filter(p => p.status==="proof_submitted").length;
  const pendingRental    = payments.filter(p => p.status==="paid" && p.rentalApproval==="pending").length;
  const pendingLicenses  = licenses.filter(l => !l.license?.verified && l.license?.status === 'pending' && l.license?.number).length;
  const revenue          = payments.filter(p => p.status==="paid").reduce((s,p) => s+(p.amount||0), 0);
  const urgentCount      = pendingOrders + pendingMPay + pendingListings + bookings.filter(b=>b.status==="pending").length + pendingProofs + pendingRental + pendingLicenses;

  /* ── Filtered lists ── */
  const filteredBookings = bookings.filter(b => {
    const q = bookingSearch.toLowerCase();
    return (bookingFilter==="all"||b.status===bookingFilter) &&
      (!q || (b.vehicleName||"").toLowerCase().includes(q) || (b.user?.name||"").toLowerCase().includes(q));
  });
  const filteredUsers = users.filter(u => {
    if (u.role==="admin") return false;
    const q = userSearch.toLowerCase();
    return !q || (u.name||"").toLowerCase().includes(q) || (u.email||"").toLowerCase().includes(q);
  });
  const filteredVehicles = vehicles.filter(v =>
    (!vehicleSearch || (v.name||"").toLowerCase().includes(vehicleSearch.toLowerCase())) &&
    (vehicleType==="all" || v.type===vehicleType)
  );
  const filteredPayments = payments.filter(p => {
    if (paymentFilter==="proof_submitted") return p.status==="proof_submitted";
    if (paymentFilter==="pending_rental") return p.status==="paid" && p.rentalApproval==="pending";
    if (paymentFilter==="approved") return p.rentalApproval==="approved";
    if (paymentFilter==="declined") return p.rentalApproval==="declined";
    return true;
  });
  const filteredListings = listings.filter(l => {
    const q = listingSearch.toLowerCase();
    return (listingFilter==="all"||l.status===listingFilter) &&
      (!q || (l.name||"").toLowerCase().includes(q) || (l.ownerName||"").toLowerCase().includes(q));
  });
  const filteredOrders = mOrders.filter(o => {
    const q = orderSearch.toLowerCase();
    return (orderFilter==="all"||o.status===orderFilter) &&
      (!q || (o.listingName||"").toLowerCase().includes(q) || (o.buyer?.name||"").toLowerCase().includes(q));
  });
  const filteredLicenses = licenses.filter(l => {
    if (licenseFilter === "pending")  return !l.license?.verified && l.license?.status === "pending";
    if (licenseFilter === "approved") return l.license?.verified;
    if (licenseFilter === "rejected") return !l.license?.verified && l.license?.status === "rejected";
    return true;
  });

  if (loading) return <div style={S.center}><div style={S.spin}/></div>;

  const NAV = [
    { id:"overview",  label:"Overview",           icon:<LayoutDashboard size={18}/> },
    { id:"licenses",  label:"Licenses",            icon:<FileText size={18}/>,       badge: pendingLicenses,    bc:"#dc2626" },
    { id:"morders",   label:"Marketplace Orders",  icon:<ShoppingBag size={18}/>,    badge: pendingOrders+pendingMPay, bc:"#7c3aed" },
    { id:"listings",  label:"Listings",            icon:<Tag size={18}/>,             badge: pendingListings,    bc:"#0ea5e9" },
    { id:"bookings",  label:"Fleet Bookings",      icon:<Calendar size={18}/>,        badge: bookings.filter(b=>b.status==="pending").length, bc:"#ef4444" },
    { id:"payments",  label:"Fleet Payments",      icon:<CreditCard size={18}/>,      badge: pendingProofs+pendingRental, bc:"#f59e0b" },
    { id:"vehicles",  label:"Vehicles",            icon:<Car size={18}/>,             badge: vehicles.length },
    { id:"users",     label:"Users",               icon:<Users size={18}/>,           badge: filteredUsers.length },
    { id:"chat",      label:"Messages",            icon:<MessageCircle size={18}/> },
  ];

  return (
    <div style={S.root}>

      {/* ── SIDEBAR ── */}
      <aside style={S.sidebar}>
        <div style={S.brand}>
          <div style={S.brandIcon}><Shield size={22} color="white"/></div>
          <div><div style={S.brandName}>RideHub</div><div style={S.brandSub}>Admin Panel</div></div>
        </div>
        {admin && (
          <div style={S.adminChip}>
            <div style={S.adminAva}>{admin.name?.[0]?.toUpperCase()}</div>
            <div><div style={S.adminName}>{admin.name}</div><div style={S.adminRole}>Administrator</div></div>
          </div>
        )}
        <div style={S.divider}/>
        <nav style={{ flex:1 }}>
          {NAV.map(n => (
            <button key={n.id} style={{ ...S.navBtn, ...(tab===n.id?S.navActive:{}) }} onClick={()=>setTab(n.id)}>
              <span style={{ opacity:tab===n.id?1:0.55 }}>{n.icon}</span>
              <span style={{ flex:1 }}>{n.label}</span>
              {n.badge>0 && <span style={{ ...S.navBadge, background:n.bc||"#334155" }}>{n.badge}</span>}
            </button>
          ))}
        </nav>
        <div style={S.divider}/>
        <button style={S.logoutBtn} onClick={()=>{ localStorage.removeItem("token"); navigate("/login"); }}><LogOut size={16}/> Sign Out</button>
        <button style={S.refreshBtn} onClick={fetchAll}><RefreshCw size={14}/> Refresh</button>
      </aside>

      {/* ── MAIN ── */}
      <div style={S.mainWrap}>
        <header style={S.topBar}>
          <div>
            <h1 style={S.topTitle}>{NAV.find(n=>n.id===tab)?.label}</h1>
            <p style={S.topSub}>{new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</p>
          </div>
          {tab==="vehicles" && <button style={S.addBtn} onClick={openAddVehicle}><Plus size={16}/> Add Vehicle</button>}
        </header>

        {toast && (
          <div style={{ ...S.toast, background:toast.type==="success"?"#059669":"#dc2626" }}>
            {toast.type==="success"?<CheckCircle size={15}/>:<AlertCircle size={15}/>} {toast.msg}
          </div>
        )}

        {/* urgent banners */}
        {urgentCount>0 && (
          <div style={{ padding:"0 28px", marginTop:16, display:"flex", flexDirection:"column", gap:6 }}>
            {pendingLicenses>0 && (
              <div style={{ ...S.banner, background:"#fef2f2", border:"1px solid #fecaca", color:"#991b1b" }} onClick={()=>{ setTab("licenses"); setLicenseFilter("pending"); }}>
                <FileText size={16}/> <strong>{pendingLicenses}</strong> driving license{pendingLicenses>1?"s":""} awaiting verification <span style={{ marginLeft:"auto" }}>Verify →</span>
              </div>
            )}
            {pendingOrders>0 && (
              <div style={{ ...S.banner, background:"#fdf4ff", border:"1px solid #e9d5ff", color:"#6d28d9" }} onClick={()=>{ setTab("morders"); setOrderFilter("pending"); }}>
                <ShoppingBag size={16}/> <strong>{pendingOrders}</strong> marketplace order{pendingOrders>1?"s":""} waiting for your decision <span style={{ marginLeft:"auto" }}>Review →</span>
              </div>
            )}
            {pendingMPay>0 && (
              <div style={{ ...S.banner, background:"#f0fdf4", border:"1px solid #bbf7d0", color:"#166534" }} onClick={()=>{ setTab("morders"); setOrderFilter("paid"); }}>
                <Banknote size={16}/> <strong>{pendingMPay}</strong> marketplace payment{pendingMPay>1?"s":""} to verify <span style={{ marginLeft:"auto" }}>Verify →</span>
              </div>
            )}
            {pendingListings>0 && (
              <div style={{ ...S.banner, background:"#eff6ff", border:"1px solid #bfdbfe", color:"#1d4ed8" }} onClick={()=>{ setTab("listings"); setListingFilter("pending"); }}>
                <Tag size={16}/> <strong>{pendingListings}</strong> listing{pendingListings>1?"s":""} awaiting review <span style={{ marginLeft:"auto" }}>Review →</span>
              </div>
            )}
            {bookings.filter(b=>b.status==="pending").length>0 && (
              <div style={S.banner} onClick={()=>{ setTab("bookings"); setBookingFilter("pending"); }}>
                <Clock size={16}/> <strong>{bookings.filter(b=>b.status==="pending").length}</strong> fleet booking{bookings.filter(b=>b.status==="pending").length>1?"s":""} awaiting approval <span style={{ marginLeft:"auto" }}>Review →</span>
              </div>
            )}
          </div>
        )}

        <main style={S.main}>

          {/* ══════════════════════════ OVERVIEW ══════════════════════════ */}
          {tab==="overview" && (
            <div style={S.statGrid}>
              {[
                { label:"Users",              value:filteredUsers.length,                                color:"#6366f1", bg:"#eef2ff", icon:<Users size={22}/> },
                { label:"Vehicles",           value:vehicles.length,                                    color:"#0ea5e9", bg:"#e0f2fe", icon:<Car size={22}/> },
                { label:"Pending Licenses",   value:pendingLicenses,                                    color:"#dc2626", bg:"#fef2f2", icon:<FileText size={22}/>, alert:pendingLicenses>0 },
                { label:"Pending Orders",     value:pendingOrders,                                      color:"#7c3aed", bg:"#fdf4ff", icon:<ShoppingBag size={22}/>, alert:pendingOrders>0 },
                { label:"Payments to Verify", value:pendingMPay,                                        color:"#059669", bg:"#f0fdf4", icon:<Banknote size={22}/>,    alert:pendingMPay>0 },
                { label:"Pending Listings",   value:pendingListings,                                    color:"#0ea5e9", bg:"#e0f2fe", icon:<Tag size={22}/>,         alert:pendingListings>0 },
                { label:"Fleet Pending",      value:bookings.filter(b=>b.status==="pending").length,    color:"#f59e0b", bg:"#fef9c3", icon:<Clock size={22}/>,       alert:bookings.filter(b=>b.status==="pending").length>0 },
                { label:"Active Rentals",     value:bookings.filter(b=>b.status==="active").length,     color:"#10b981", bg:"#d1fae5", icon:<CheckCircle size={22}/> },
                { label:"Total Revenue",      value:`₹${revenue.toLocaleString()}`,                    color:"#10b981", bg:"#d1fae5", icon:<TrendingUp size={22}/> },
              ].map(s => (
                <div key={s.label} style={{ ...S.bigStat, ...(s.alert?{ border:`2px solid ${s.color}` }:{}) }}>
                  <div style={{ ...S.bigStatIcon, background:s.bg, color:s.color }}>{s.icon}</div>
                  <div style={S.bigStatVal}>{s.value}</div>
                  <div style={S.bigStatLabel}>{s.label}</div>
                  {s.alert && <div style={{ fontSize:10, color:s.color, fontWeight:700, marginTop:4 }}>Action needed!</div>}
                </div>
              ))}
            </div>
          )}

          {/* ══════════════════════════ LICENSES ══════════════════════════ */}
          {tab==="licenses" && (
            <div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:20 }}>
                {[
                  { label:"Total Submitted", value:licenses.length,                                                                    color:"#6366f1" },
                  { label:"Pending Review",  value:pendingLicenses,                                                                     color:"#f59e0b", alert:pendingLicenses>0 },
                  { label:"Approved",        value:licenses.filter(l=>l.license?.verified).length,                                     color:"#059669" },
                  { label:"Rejected",        value:licenses.filter(l=>!l.license?.verified && l.license?.status==="rejected").length,   color:"#dc2626" },
                ].map(s => (
                  <div key={s.label} style={{ background:"white", borderRadius:12, padding:"16px", textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.05)", ...(s.alert?{ border:`2px solid ${s.color}` }:{}) }}>
                    <div style={{ fontSize:22, fontWeight:900, color:s.color }}>{s.value}</div>
                    <div style={{ fontSize:12, color:"#64748b" }}>{s.label}</div>
                  </div>
                ))}
              </div>

              <div style={{ display:"flex", gap:6, marginBottom:16, flexWrap:"wrap" }}>
                {[
                  { id:"pending",  label:"⏳ Pending",  count:pendingLicenses },
                  { id:"approved", label:"✅ Approved" },
                  { id:"rejected", label:"❌ Rejected" },
                  { id:"all",      label:"All" },
                ].map(f => (
                  <button key={f.id} style={{ ...S.pill2, ...(licenseFilter===f.id?S.pill2Active:{}) }} onClick={()=>setLicenseFilter(f.id)}>
                    {f.label}
                    {f.count>0 && <span style={{ background:"#ef4444",color:"white",fontSize:10,fontWeight:700,padding:"0 5px",borderRadius:10,marginLeft:4 }}>{f.count}</span>}
                  </button>
                ))}
              </div>

              <div style={S.card}>
                {filteredLicenses.length===0 ? (
                  <p style={S.empty}>No licenses in this category.</p>
                ) : filteredLicenses.map(u => {
                  const uid     = u._id || u.id;
                  const lic     = u.license || {};
                  const isPending = !lic.verified && lic.status === "pending";
                  return (
                    <div key={uid} style={{
                      ...S.licRow,
                      ...(isPending ? { background:"#fef2f2", borderLeft:"3px solid #dc2626" } : {}),
                    }}>
                      {/* License image thumbnail */}
                      <div style={{ width:70, height:54, borderRadius:8, background:"#f1f5f9", overflow:"hidden", flexShrink:0 }}>
                        {lic.image
                          ? <img src={lic.image} alt="license" style={{ width:"100%", height:"100%", objectFit:"cover" }} onError={e=>e.target.style.display="none"}/>
                          : <div style={{ width:"100%", height:"100%", display:"flex", alignItems:"center", justifyContent:"center" }}><FileText size={22} color="#94a3b8"/></div>
                        }
                      </div>

                      {/* User + license info */}
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
                          <div style={S.miniAva}>{u.name?.[0]?.toUpperCase()}</div>
                          <div>
                            <div style={{ fontWeight:800, fontSize:14 }}>{u.name}</div>
                            <div style={{ fontSize:12, color:"#64748b" }}>{u.email}</div>
                          </div>
                        </div>
                        <div style={{ display:"flex", gap:16, flexWrap:"wrap", fontSize:12 }}>
                          <span style={{ color:"#374151" }}>🪪 <strong>{lic.number || "—"}</strong></span>
                          <span style={{ color:"#374151" }}>📅 Expiry: <strong>{fmt(lic.expiry)}</strong></span>
                          <span style={{ color:"#374151" }}>📤 Submitted: <strong>{fmt(lic.submittedAt)}</strong></span>
                        </div>
                        {lic.adminNote && (
                          <div style={{ marginTop:4, fontSize:11, color:"#7c3aed", fontStyle:"italic" }}>
                            Admin note: {lic.adminNote}
                          </div>
                        )}
                      </div>

                      {/* Status + actions */}
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8, flexShrink:0 }}>
                        <Pill
                          s={lic.verified ? "approved" : lic.status === "rejected" ? "rejected" : "pending"}
                          label={lic.verified ? "✅ Approved" : lic.status === "rejected" ? "❌ Rejected" : "⏳ Pending"}
                        />
                        {isPending && (
                          <button style={S.verifyBtn} onClick={()=>{ setLicenseModal(u); setLicenseNote(""); }}>
                            🔍 Review
                          </button>
                        )}
                        {!isPending && (
                          <button style={{ ...S.verifyBtn, background:"linear-gradient(135deg,#94a3b8,#64748b)" }} onClick={()=>{ setLicenseModal(u); setLicenseNote(""); }}>
                            👁 View
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════════ MARKETPLACE ORDERS ══════════════════════════ */}
          {tab==="morders" && (
            <div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:12, marginBottom:20 }}>
                {[
                  { label:"All Orders",       value:mOrders.length,                                          color:"#6366f1" },
                  { label:"Pending Review",   value:pendingOrders,                                           color:"#f59e0b", alert:pendingOrders>0 },
                  { label:"Awaiting Payment", value:mOrders.filter(o=>o.status==="awaiting_payment").length, color:"#0ea5e9" },
                  { label:"Payment Verify",   value:pendingMPay,                                             color:"#7c3aed", alert:pendingMPay>0 },
                  { label:"Active",           value:mOrders.filter(o=>o.status==="active").length,           color:"#059669" },
                  { label:"Completed",        value:mOrders.filter(o=>o.status==="completed").length,        color:"#10b981" },
                ].map(s => (
                  <div key={s.label} style={{ background:"white", borderRadius:12, padding:"16px 14px", textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.05)", ...(s.alert?{ border:`2px solid ${s.color}` }:{}) }}>
                    <div style={{ fontSize:22, fontWeight:900, color:s.color }}>{s.value}</div>
                    <div style={{ fontSize:11, color:"#64748b", marginTop:3 }}>{s.label}</div>
                  </div>
                ))}
              </div>
              <div style={S.toolbar}>
                <div style={S.searchBox}>
                  <Search size={14} color="#94a3b8"/>
                  <input placeholder="Search by listing or buyer…" value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} style={S.searchInput}/>
                  {orderSearch && <button style={S.clearX} onClick={()=>setOrderSearch("")}><X size={13}/></button>}
                </div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {["all","pending","awaiting_payment","paid","active","completed","rejected","cancelled"].map(f => (
                    <button key={f} style={{ ...S.pill2, ...(orderFilter===f?S.pill2Active:{}) }} onClick={()=>setOrderFilter(f)}>
                      {f==="all"?"All":f.replace("_"," ").replace(/^\w/,c=>c.toUpperCase())}
                      {f==="pending"&&pendingOrders>0 && <span style={{ background:"#ef4444",color:"white",fontSize:10,fontWeight:700,padding:"0 5px",borderRadius:10,marginLeft:4 }}>{pendingOrders}</span>}
                      {f==="paid"&&pendingMPay>0 && <span style={{ background:"#7c3aed",color:"white",fontSize:10,fontWeight:700,padding:"0 5px",borderRadius:10,marginLeft:4 }}>{pendingMPay}</span>}
                    </button>
                  ))}
                </div>
                <span style={S.count}>{filteredOrders.length} orders</span>
              </div>
              <div style={S.card}>
                {filteredOrders.length===0 ? <p style={S.empty}>No orders match.</p>
                : filteredOrders.map(o => {
                  const oid=o._id||o.id, al=actionLoading[oid];
                  return (
                    <div key={oid} style={{ ...S.orderRow, ...(o.status==="pending"?{ background:"#fdf4ff", borderLeft:"3px solid #7c3aed" }:o.status==="paid"?{ background:"#f0fdf4", borderLeft:"3px solid #059669" }:{}) }}>
                      <div style={{ display:"flex", gap:14, flex:1, minWidth:0 }}>
                        {o.listing?.image && <img src={o.listing.image} alt={o.listingName} style={{ width:60, height:50, borderRadius:8, objectFit:"cover", flexShrink:0 }} onError={e=>e.target.style.display="none"}/>}
                        <div style={{ minWidth:0 }}>
                          <div style={{ fontWeight:800, fontSize:14, color:"#0f172a" }}>{o.listingName}</div>
                          <div style={{ fontSize:12, color:"#64748b", marginTop:2 }}>
                            <span style={{ fontWeight:600, color:o.orderType==="sell"?"#7c3aed":"#2563eb" }}>{o.orderType==="sell"?"💰 Sale":"🔑 Rent"}</span>
                          </div>
                          <div style={{ fontSize:13, fontWeight:800, color:"#059669", marginTop:3 }}>₹{o.totalAmount?.toLocaleString()}</div>
                          <div style={{ fontSize:11, color:"#94a3b8", marginTop:2 }}>Buyer: <strong>{o.buyer?.name||"—"}</strong> · Seller: <strong>{o.seller?.name||"—"}</strong></div>
                        </div>
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8, flexShrink:0, marginLeft:12 }}>
                        <Pill s={o.status}/>
                        {o.status==="pending" && (
                          <div style={{ display:"flex", gap:6 }}>
                            <button style={S.acceptBtn} disabled={al} onClick={()=>{ setOrderModal(o); setOrderNote(""); }}><ThumbsUp size={13}/> Accept</button>
                            <button style={S.rejectBtn} disabled={al} onClick={()=>{ setOrderModal(o); setOrderNote(""); }}><ThumbsDown size={13}/> Reject</button>
                          </div>
                        )}
                        {o.status==="awaiting_payment" && <span style={{ fontSize:11, background:"#e0f2fe", color:"#0369a1", padding:"4px 10px", borderRadius:20, fontWeight:600 }}>⏳ Waiting for payment</span>}
                        {o.status==="paid" && <button style={S.verifyBtn} onClick={()=>{ setMPayModal(o); setMPayNote(""); }}>🔍 Verify Payment</button>}
                        {o.status==="active" && <button style={S.completeBtn} disabled={al} onClick={()=>completeOrder(oid)}>{al?"…":"✅ Mark Completed"}</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════════ LISTINGS ══════════════════════════ */}
          {tab==="listings" && (
            <div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:20 }}>
                {[
                  { label:"Total",    value:listings.length,                                 color:"#6366f1" },
                  { label:"Pending",  value:pendingListings,                                 color:"#f59e0b", alert:pendingListings>0 },
                  { label:"Approved", value:listings.filter(l=>l.status==="approved").length, color:"#059669" },
                  { label:"Rejected", value:listings.filter(l=>l.status==="rejected").length, color:"#ef4444" },
                ].map(s => (
                  <div key={s.label} style={{ background:"white", borderRadius:12, padding:"16px", textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.05)", ...(s.alert?{ border:`2px solid ${s.color}` }:{}) }}>
                    <div style={{ fontSize:22, fontWeight:900, color:s.color }}>{s.value}</div>
                    <div style={{ fontSize:12, color:"#64748b" }}>{s.label}</div>
                  </div>
                ))}
              </div>
              <div style={S.toolbar}>
                <div style={S.searchBox}>
                  <Search size={14} color="#94a3b8"/>
                  <input placeholder="Search listings…" value={listingSearch} onChange={e=>setListingSearch(e.target.value)} style={S.searchInput}/>
                  {listingSearch && <button style={S.clearX} onClick={()=>setListingSearch("")}><X size={13}/></button>}
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  {["all","pending","approved","rejected"].map(f=>(
                    <button key={f} style={{ ...S.pill2, ...(listingFilter===f?S.pill2Active:{}) }} onClick={()=>setListingFilter(f)}>
                      {f==="all"?"All":f.charAt(0).toUpperCase()+f.slice(1)}
                      {f==="pending"&&pendingListings>0&&<span style={{ background:"#7c3aed",color:"white",fontSize:10,padding:"0 5px",borderRadius:10,marginLeft:4 }}>{pendingListings}</span>}
                    </button>
                  ))}
                </div>
              </div>
              <div style={S.card}>
                <table style={S.table}>
                  <thead><tr style={S.thead}>{["Vehicle","Owner","Type","Pricing","Status","Action"].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {filteredListings.map(l => {
                      const lid=l._id||l.id;
                      return (
                        <tr key={lid} style={{ ...S.tr, ...(l.status==="pending"?{ background:"#fdf4ff" }:{}) }}>
                          <td style={S.td}>
                            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                              {l.image && <img src={l.image} alt={l.name} style={{ width:46, height:36, borderRadius:6, objectFit:"cover" }} onError={e=>e.target.style.display="none"}/>}
                              <div><div style={{ fontWeight:700, fontSize:13 }}>{l.name}</div><div style={{ fontSize:11, color:"#94a3b8" }}>{l.brand||""} {l.year?`· ${l.year}`:""}</div></div>
                            </div>
                          </td>
                          <td style={S.td}><div style={{ fontSize:13, fontWeight:600 }}>{l.owner?.name||l.ownerName}</div><div style={{ fontSize:11, color:"#94a3b8" }}>{l.owner?.email||""}</div></td>
                          <td style={S.td}><Pill s={l.type}/><div style={{ fontSize:10, color:"#94a3b8", marginTop:3 }}>{l.listingType}</div></td>
                          <td style={S.td}>
                            {(l.listingType==="rent"||l.listingType==="both") && <div style={{ fontSize:12, fontWeight:700, color:"#2563eb" }}>₹{l.pricePerDay}/day</div>}
                            {(l.listingType==="sell"||l.listingType==="both") && <div style={{ fontSize:12, fontWeight:700, color:"#7c3aed" }}>₹{l.salePrice?.toLocaleString()}</div>}
                          </td>
                          <td style={S.td}><Pill s={l.status}/></td>
                          <td style={S.td}>{l.status==="pending" && <button style={S.verifyBtn} onClick={()=>{ setListingModal(l); setListingNote(""); }}>👁 Review</button>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredListings.length===0 && <p style={S.empty}>No listings match.</p>}
              </div>
            </div>
          )}

          {/* ══════════════════════════ FLEET BOOKINGS ══════════════════════════ */}
          {tab==="bookings" && (
            <div>
              <div style={S.toolbar}>
                <div style={S.searchBox}>
                  <Search size={14} color="#94a3b8"/>
                  <input placeholder="Search by vehicle or user…" value={bookingSearch} onChange={e=>setBookingSearch(e.target.value)} style={S.searchInput}/>
                  {bookingSearch && <button style={S.clearX} onClick={()=>setBookingSearch("")}><X size={13}/></button>}
                </div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {["all","pending","approved","paid","active","completed","cancelled"].map(f=>(
                    <button key={f} style={{ ...S.pill2, ...(bookingFilter===f?S.pill2Active:{}) }} onClick={()=>setBookingFilter(f)}>
                      {f==="all"?"All":f.charAt(0).toUpperCase()+f.slice(1)}
                    </button>
                  ))}
                </div>
                <span style={S.count}>{filteredBookings.length}</span>
              </div>
              <div style={S.card}>
                <table style={S.table}>
                  <thead><tr style={S.thead}>{["Vehicle","User","Dates","Amount","Status","Action"].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {filteredBookings.map(b => {
                      const bid=b._id||b.id, al=actionLoading[bid];
                      return (
                        <tr key={bid} style={S.tr}>
                          <td style={S.td}><div style={{ fontWeight:700 }}>{b.vehicleName||"—"}</div></td>
                          <td style={S.td}>
                            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                              <div style={S.miniAva}>{(b.user?.name||"U")[0].toUpperCase()}</div>
                              <div><div style={{ fontSize:13, fontWeight:600 }}>{b.user?.name}</div><div style={{ fontSize:11, color:"#94a3b8" }}>{b.user?.email}</div></div>
                            </div>
                          </td>
                          <td style={S.td}><div style={{ fontSize:12 }}>{fmt(b.startDate)}</div><div style={{ fontSize:12, color:"#94a3b8" }}>→ {fmt(b.endDate)}</div></td>
                          <td style={S.td}><strong>₹{b.totalAmount||0}</strong></td>
                          <td style={S.td}><Pill s={b.status}/></td>
                          <td style={S.td}>
                            {b.status==="pending" && (
                              <div style={{ display:"flex", gap:6 }}>
                                <button style={S.acceptBtn} disabled={al} onClick={()=>decideBooking(bid,"approved")}><ThumbsUp size={13}/> Approve</button>
                                <button style={S.rejectBtn} disabled={al} onClick={()=>decideBooking(bid,"cancelled")}><ThumbsDown size={13}/> Reject</button>
                              </div>
                            )}
                            {b.status==="approved" && <span style={S.waitTag}>User paying…</span>}
                            {b.status==="paid" && <span style={{ ...S.waitTag, background:"#fef3c7", color:"#92400e" }}>Rental decision</span>}
                            {b.status==="active" && <button style={S.completeBtn} disabled={al} onClick={()=>decideBooking(bid,"completed")}>Mark Completed</button>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredBookings.length===0 && <p style={S.empty}>No bookings.</p>}
              </div>
            </div>
          )}

          {/* ══════════════════════════ CHAT ══════════════════════════ */}
          {tab==="chat" && (
            <div style={{ padding: 16 }}>
              {chatGlobalStyles}
              <div style={{ height: "calc(100vh - 180px)", maxWidth: 480 }}>
                <InlineChatPanel currentUser={admin} />
              </div>
            </div>
          )}

          {/* ══════════════════════════ FLEET PAYMENTS ══════════════════════════ */}
          {tab==="payments" && (
            <div>
              <div style={{ display:"flex", gap:6, marginBottom:16, flexWrap:"wrap" }}>
                {[
                  { id:"all",            label:"All" },
                  { id:"proof_submitted",label:"🔍 Verify QR",       count:pendingProofs },
                  { id:"pending_rental", label:"🔑 Rental Decision", count:pendingRental },
                  { id:"approved",       label:"✅ Approved" },
                  { id:"declined",       label:"❌ Declined" },
                ].map(f=>(
                  <button key={f.id} style={{ ...S.pill2, ...(paymentFilter===f.id?S.pill2Active:{}) }} onClick={()=>setPaymentFilter(f.id)}>
                    {f.label}
                    {f.count>0 && <span style={{ background:"#ef4444",color:"white",fontSize:10,fontWeight:700,padding:"0 5px",borderRadius:10,marginLeft:4 }}>{f.count}</span>}
                  </button>
                ))}
              </div>
              <div style={S.card}>
                <table style={S.table}>
                  <thead><tr style={S.thead}>{["Description","User","Method","Amount","Status","Rental","Action"].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {filteredPayments.map(p => {
                      const pid=p._id||p.id, np=p.status==="proof_submitted", nr=p.status==="paid"&&p.rentalApproval==="pending";
                      return (
                        <tr key={pid} style={{ ...S.tr, ...(np?{ background:"#eff6ff" }:nr?{ background:"#fffbeb" }:{}) }}>
                          <td style={S.td}><div style={{ fontWeight:600 }}>{p.description||"Payment"}</div></td>
                          <td style={S.td}><div>{p.user?.name}</div><div style={{ fontSize:11, color:"#94a3b8" }}>{p.user?.email}</div></td>
                          <td style={S.td}>{PM[p.paymentMethod]||p.paymentMethod||"—"}</td>
                          <td style={S.td}><strong>₹{p.amount||0}</strong></td>
                          <td style={S.td}><Pill s={p.status}/></td>
                          <td style={S.td}><Pill s={p.rentalApproval}/></td>
                          <td style={S.td}>
                            {np && <button style={S.verifyBtn} onClick={()=>{ setProofModal(p); setProofTxnId(""); setProofNote(""); }}>🔍 Verify</button>}
                            {nr && <button style={S.decideBtn} onClick={()=>{ setRentalModal(p); setRentalNote(""); }}>🔑 Decide</button>}
                            {!np && !nr && <span style={{ color:"#94a3b8" }}>—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredPayments.length===0 && <p style={S.empty}>No payments.</p>}
              </div>
            </div>
          )}

          {/* ══════════════════════════ VEHICLES ══════════════════════════ */}
          {tab==="vehicles" && (
            <div>
              <div style={S.toolbar}>
                <div style={S.searchBox}>
                  <Search size={14} color="#94a3b8"/>
                  <input placeholder="Search vehicles…" value={vehicleSearch} onChange={e=>setVehicleSearch(e.target.value)} style={S.searchInput}/>
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  {["all","car","bike","scooter"].map(t=>(
                    <button key={t} style={{ ...S.pill2, ...(vehicleType===t?S.pill2Active:{}) }} onClick={()=>setVehicleType(t)}>{t==="all"?"All":t.charAt(0).toUpperCase()+t.slice(1)}</button>
                  ))}
                </div>
              </div>
              <div style={S.card}>
                <table style={S.table}>
                  <thead><tr style={S.thead}>{["Vehicle","Type","₹/Day","₹/Hr","Status","Actions"].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {filteredVehicles.map(v => {
                      const vid=v._id||v.id;
                      return (
                        <tr key={vid} style={S.tr}>
                          <td style={S.td}>
                            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                              <div style={{ width:44, height:36, borderRadius:6, background:"#f1f5f9", overflow:"hidden" }}>
                                <img src={v.image||""} alt={v.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} onError={e=>e.target.style.display="none"}/>
                              </div>
                              <div style={{ fontWeight:700 }}>{v.name}</div>
                            </div>
                          </td>
                          <td style={S.td}><Pill s={v.type}/></td>
                          <td style={S.td}><strong>₹{v.pricePerDay||0}</strong></td>
                          <td style={S.td}>{v.pricePerHour?`₹${v.pricePerHour}`:"—"}</td>
                          <td style={S.td}><Pill s={v.status||"active"}/></td>
                          <td style={S.td}>
                            <div style={{ display:"flex", gap:6 }}>
                              <button style={S.iconBtn} onClick={()=>openEditVehicle(v)}><Edit2 size={14}/></button>
                              <button style={{ ...S.iconBtn, color:"#ef4444", borderColor:"#fecaca" }} onClick={()=>deleteVehicle(vid)}><Trash2 size={14}/></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredVehicles.length===0 && <p style={S.empty}>No vehicles.</p>}
              </div>
            </div>
          )}

          {/* ══════════════════════════ USERS ══════════════════════════ */}
          {tab==="users" && (
            <div>
              <div style={S.toolbar}>
                <div style={S.searchBox}>
                  <Search size={14} color="#94a3b8"/>
                  <input placeholder="Search users…" value={userSearch} onChange={e=>setUserSearch(e.target.value)} style={S.searchInput}/>
                </div>
                <span style={S.count}>{filteredUsers.length} users</span>
              </div>
              <div style={S.card}>
                <table style={S.table}>
                  <thead><tr style={S.thead}>{["User","Email","Joined","Bookings","Orders","Listings","License","Detail"].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {filteredUsers.map(u => {
                      const uid=String(u._id||u.id);
                      const ub=bookings.filter(b=>String(b.user?._id||b.user)===uid);
                      const uo=mOrders.filter(o=>String(o.buyer?._id||o.buyer)===uid);
                      const ul=listings.filter(l=>String(l.owner?._id||l.owner)===uid);
                      const lic=u.license;
                      const licStatus = lic?.verified ? "approved" : lic?.status === "rejected" ? "rejected" : lic?.number ? "pending" : null;
                      return (
                        <tr key={uid} style={S.tr}>
                          <td style={S.td}><div style={{ display:"flex", alignItems:"center", gap:10 }}><div style={S.miniAva}>{u.name?.[0]?.toUpperCase()}</div><div style={{ fontWeight:700 }}>{u.name}</div></div></td>
                          <td style={S.td}>{u.email}</td>
                          <td style={S.td}>{fmt(u.createdAt)}</td>
                          <td style={S.td}><span style={S.countBadge}>{ub.length}</span></td>
                          <td style={S.td}><span style={{ ...S.countBadge, background:"#fdf4ff", color:"#7c3aed" }}>{uo.length}</span></td>
                          <td style={S.td}><span style={{ ...S.countBadge, background:"#f0fdf4", color:"#059669" }}>{ul.length}</span></td>
                          <td style={S.td}>
                            {licStatus ? <Pill s={licStatus} label={licStatus==="approved"?"✅ Verified":licStatus==="rejected"?"❌ Rejected":"⏳ Pending"}/> : <span style={{ fontSize:11, color:"#94a3b8" }}>None</span>}
                          </td>
                          <td style={S.td}><button style={S.iconBtn} onClick={()=>setUserDetail({ user:u, bookings:ub })}><Eye size={15}/></button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredUsers.length===0 && <p style={S.empty}>No users.</p>}
              </div>
            </div>
          )}

        </main>
      </div>

      {/* ══ MODAL: License Review ══ */}
      {licenseModal && (
        <div style={S.overlay} onClick={()=>setLicenseModal(null)}>
          <div style={{ ...S.modal, maxWidth:540 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>🪪 Review Driving License</h3>
              <button style={S.closeBtn} onClick={()=>setLicenseModal(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:20 }}>
              {/* User info */}
              <div style={{ display:"flex", alignItems:"center", gap:12, background:"#f8fafc", borderRadius:10, padding:14, marginBottom:16 }}>
                <div style={{ ...S.miniAva, width:44, height:44, fontSize:16 }}>{licenseModal.name?.[0]?.toUpperCase()}</div>
                <div>
                  <div style={{ fontWeight:800, fontSize:15 }}>{licenseModal.name}</div>
                  <div style={{ fontSize:12, color:"#64748b" }}>{licenseModal.email}</div>
                  {licenseModal.phone && <div style={{ fontSize:12, color:"#64748b" }}>📞 {licenseModal.phone}</div>}
                </div>
              </div>

              {/* License details */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:16 }}>
                <div style={{ background:"#eff6ff", borderRadius:10, padding:"10px 14px" }}>
                  <div style={{ fontSize:11, color:"#94a3b8", fontWeight:700, textTransform:"uppercase", marginBottom:4 }}>License Number</div>
                  <div style={{ fontWeight:800, fontSize:16 }}>{licenseModal.license?.number || "—"}</div>
                </div>
                <div style={{ background:"#f0fdf4", borderRadius:10, padding:"10px 14px" }}>
                  <div style={{ fontSize:11, color:"#94a3b8", fontWeight:700, textTransform:"uppercase", marginBottom:4 }}>Expiry Date</div>
                  <div style={{ fontWeight:700, color: new Date(licenseModal.license?.expiry) <= new Date() ? "#dc2626" : "#166534" }}>
                    {fmt(licenseModal.license?.expiry)}
                    {new Date(licenseModal.license?.expiry) <= new Date() && <span style={{ fontSize:11, color:"#dc2626", marginLeft:6 }}>⚠️ EXPIRED</span>}
                  </div>
                </div>
                <div style={{ background:"#f8fafc", borderRadius:10, padding:"10px 14px" }}>
                  <div style={{ fontSize:11, color:"#94a3b8", fontWeight:700, textTransform:"uppercase", marginBottom:4 }}>Submitted</div>
                  <div style={{ fontWeight:600 }}>{fmt(licenseModal.license?.submittedAt)}</div>
                </div>
                <div style={{ background:"#f8fafc", borderRadius:10, padding:"10px 14px" }}>
                  <div style={{ fontSize:11, color:"#94a3b8", fontWeight:700, textTransform:"uppercase", marginBottom:4 }}>Current Status</div>
                  <Pill
                    s={licenseModal.license?.verified ? "approved" : licenseModal.license?.status === "rejected" ? "rejected" : "pending"}
                    label={licenseModal.license?.verified ? "✅ Approved" : licenseModal.license?.status === "rejected" ? "❌ Rejected" : "⏳ Pending"}
                  />
                </div>
              </div>

              {/* License image */}
              {licenseModal.license?.image ? (
                <div style={{ marginBottom:16 }}>
                  <div style={{ fontSize:12, fontWeight:700, color:"#374151", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>License Photo</div>
                  <div style={{ border:"1px solid #e2e8f0", borderRadius:10, overflow:"hidden", maxHeight:280 }}>
                    <img src={licenseModal.license.image} alt="License" style={{ width:"100%", objectFit:"contain", display:"block", maxHeight:280, background:"#f8fafc" }}/>
                  </div>
                </div>
              ) : (
                <div style={{ background:"#f8fafc", borderRadius:10, padding:20, textAlign:"center", border:"1px solid #e2e8f0", marginBottom:16 }}>
                  <FileText size={32} color="#cbd5e1" style={{ marginBottom:8 }}/>
                  <p style={{ color:"#94a3b8", fontSize:13 }}>No license photo uploaded.</p>
                </div>
              )}

              {/* Previous rejection note */}
              {licenseModal.license?.adminNote && (
                <div style={{ background:"#fef9c3", border:"1px solid #fde68a", borderRadius:8, padding:"10px 14px", marginBottom:16, fontSize:13, color:"#92400e" }}>
                  📝 Previous note: {licenseModal.license.adminNote}
                </div>
              )}

              {/* Admin note input */}
              <div style={{ marginBottom:20 }}>
                <label style={S.lbl}>Note to User (optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. License approved! or Image is blurry, please re-upload a clearer photo."
                  value={licenseNote}
                  onChange={e=>setLicenseNote(e.target.value)}
                  style={{ ...S.inp, resize:"vertical" }}
                />
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <button
                  style={{ ...S.approveBtn, opacity:licenseSaving?0.6:1 }}
                  disabled={licenseSaving}
                  onClick={()=>decideLicense("approved")}
                >
                  <CheckCircle size={16}/> {licenseSaving?"Processing…":"Approve License"}
                </button>
                <button
                  style={{ ...S.declineBtn, opacity:licenseSaving?0.6:1 }}
                  disabled={licenseSaving}
                  onClick={()=>decideLicense("rejected")}
                >
                  <XCircle size={16}/> {licenseSaving?"Processing…":"Reject License"}
                </button>
              </div>
              <p style={{ fontSize:11, color:"#94a3b8", textAlign:"center", marginTop:10 }}>
                Approving allows this user to book vehicles. Rejecting notifies them to re-submit.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Marketplace Order ══ */}
      {orderModal && (
        <div style={S.overlay} onClick={()=>setOrderModal(null)}>
          <div style={{ ...S.modal, maxWidth:520 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>📋 Review Marketplace Order</h3>
              <button style={S.closeBtn} onClick={()=>setOrderModal(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:20 }}>
              <div style={{ background:"#f8fafc", borderRadius:12, padding:14, marginBottom:16 }}>
                <div style={{ fontWeight:800, fontSize:15 }}>{orderModal.listingName}</div>
                <div style={{ fontSize:12, color:"#64748b", marginTop:3 }}>
                  {orderModal.orderType==="sell" ? "💰 Purchase" : `🔑 Rent · ${orderModal.rentalDays} day${orderModal.rentalDays>1?"s":""}`}
                </div>
                <div style={{ fontSize:22, fontWeight:900, color:"#059669", marginTop:6 }}>₹{orderModal.totalAmount?.toLocaleString()}</div>
              </div>
              <div style={{ marginBottom:20 }}>
                <label style={S.lbl}>Note to Buyer (optional)</label>
                <textarea rows={2} value={orderNote} onChange={e=>setOrderNote(e.target.value)} style={{ ...S.inp, resize:"vertical" }}/>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <button style={{ ...S.approveBtn, opacity:orderSaving?0.6:1 }} disabled={orderSaving} onClick={()=>decideOrder("approved")}><ThumbsUp size={16}/> {orderSaving?"…":"Accept Order"}</button>
                <button style={{ ...S.declineBtn, opacity:orderSaving?0.6:1 }} disabled={orderSaving} onClick={()=>decideOrder("rejected")}><ThumbsDown size={16}/> {orderSaving?"…":"Reject Order"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Verify Marketplace Payment ══ */}
      {mPayModal && (
        <div style={S.overlay} onClick={()=>setMPayModal(null)}>
          <div style={{ ...S.modal, maxWidth:480 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>🔍 Verify Marketplace Payment</h3>
              <button style={S.closeBtn} onClick={()=>setMPayModal(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:20 }}>
              <div style={{ background:"#f8fafc", borderRadius:10, padding:14, marginBottom:16 }}>
                <div style={{ fontWeight:800 }}>{mPayModal.listingName}</div>
                <div style={{ fontSize:24, fontWeight:900, color:"#059669", marginTop:6 }}>₹{mPayModal.totalAmount?.toLocaleString()}</div>
              </div>
              <div style={{ marginBottom:20 }}>
                <label style={S.lbl}>Note (optional)</label>
                <textarea rows={2} value={mPayNote} onChange={e=>setMPayNote(e.target.value)} style={{ ...S.inp, resize:"vertical" }}/>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <button style={{ ...S.approveBtn, opacity:mPaySaving?0.6:1 }} disabled={mPaySaving} onClick={()=>verifyMPayment(true)}><CheckCircle size={16}/> {mPaySaving?"…":"Confirm Payment"}</button>
                <button style={{ ...S.declineBtn, opacity:mPaySaving?0.6:1 }} disabled={mPaySaving} onClick={()=>verifyMPayment(false)}><XCircle size={16}/> {mPaySaving?"…":"Reject"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Listing Review ══ */}
      {listingModal && (
        <div style={S.overlay} onClick={()=>setListingModal(null)}>
          <div style={{ ...S.modal, maxWidth:520 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>👁 Review Listing</h3>
              <button style={S.closeBtn} onClick={()=>setListingModal(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:20 }}>
              <div style={{ display:"flex", gap:14, marginBottom:14 }}>
                {listingModal.image && <img src={listingModal.image} alt="" style={{ width:90, height:72, borderRadius:10, objectFit:"cover" }} onError={e=>e.target.style.display="none"}/>}
                <div>
                  <div style={{ fontSize:16, fontWeight:800 }}>{listingModal.name}</div>
                  <div style={{ fontSize:13, color:"#64748b" }}>{listingModal.brand||""} {listingModal.year?`· ${listingModal.year}`:""}</div>
                </div>
              </div>
              <div style={{ marginBottom:20 }}>
                <label style={S.lbl}>Note to Owner (optional)</label>
                <textarea rows={2} value={listingNote} onChange={e=>setListingNote(e.target.value)} style={{ ...S.inp, resize:"vertical" }}/>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <button style={{ ...S.approveBtn, opacity:listingSaving?0.6:1 }} disabled={listingSaving} onClick={()=>reviewListing("approved")}><CheckCircle size={16}/> {listingSaving?"…":"Approve"}</button>
                <button style={{ ...S.declineBtn, opacity:listingSaving?0.6:1 }} disabled={listingSaving} onClick={()=>reviewListing("rejected")}><XCircle size={16}/> {listingSaving?"…":"Reject"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Fleet QR Proof ══ */}
      {proofModal && (
        <div style={S.overlay} onClick={()=>setProofModal(null)}>
          <div style={{ ...S.modal, maxWidth:480 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>🔍 Verify Fleet QR Payment</h3>
              <button style={S.closeBtn} onClick={()=>setProofModal(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:20 }}>
              <div style={{ background:"#f8fafc", borderRadius:10, padding:14, marginBottom:14 }}>
                <div style={{ fontWeight:700 }}>{proofModal.description}</div>
                <div style={{ fontSize:22, fontWeight:900, color:"#059669", marginTop:6 }}>₹{proofModal.amount}</div>
              </div>
              <div style={{ marginBottom:12 }}>
                <label style={S.lbl}>Transaction ID (optional)</label>
                <input value={proofTxnId} onChange={e=>setProofTxnId(e.target.value)} placeholder="e.g. TXN12345" style={S.inp}/>
              </div>
              <div style={{ marginBottom:20 }}>
                <label style={S.lbl}>Admin Note</label>
                <textarea rows={2} value={proofNote} onChange={e=>setProofNote(e.target.value)} style={{ ...S.inp, resize:"vertical" }}/>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <button style={{ ...S.approveBtn, opacity:proofSaving?0.6:1 }} disabled={proofSaving} onClick={()=>verifyFleetProof(true)}><CheckCircle size={16}/> {proofSaving?"…":"Approve"}</button>
                <button style={{ ...S.declineBtn, opacity:proofSaving?0.6:1 }} disabled={proofSaving} onClick={()=>verifyFleetProof(false)}><XCircle size={16}/> {proofSaving?"…":"Reject"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Fleet Rental Decision ══ */}
      {rentalModal && (
        <div style={S.overlay} onClick={()=>setRentalModal(null)}>
          <div style={{ ...S.modal, maxWidth:460 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>🔑 Fleet Rental Decision</h3>
              <button style={S.closeBtn} onClick={()=>setRentalModal(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:20 }}>
              <div style={{ background:"#f8fafc", borderRadius:10, padding:14, marginBottom:16 }}>
                <div style={{ fontWeight:700 }}>{rentalModal.description}</div>
                <div style={{ fontSize:12, color:"#64748b" }}>{rentalModal.user?.name} · ₹{rentalModal.amount}</div>
              </div>
              <div style={{ marginBottom:20 }}>
                <label style={S.lbl}>Note</label>
                <textarea rows={3} value={rentalNote} onChange={e=>setRentalNote(e.target.value)} style={{ ...S.inp, resize:"vertical" }}/>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <button style={{ ...S.approveBtn, opacity:rentalSaving?0.6:1 }} disabled={rentalSaving} onClick={()=>submitRentalDecision("approved")}><ThumbsUp size={16}/> {rentalSaving?"…":"Approve"}</button>
                <button style={{ ...S.declineBtn, opacity:rentalSaving?0.6:1 }} disabled={rentalSaving} onClick={()=>submitRentalDecision("declined")}><ThumbsDown size={16}/> {rentalSaving?"…":"Decline"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Vehicle Add/Edit ══ */}
      {vehicleModal && (
        <div style={S.overlay} onClick={()=>setVehicleModal(null)}>
          <div style={S.modal} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>{vehicleModal==="add"?"Add Vehicle":"Edit Vehicle"}</h3>
              <button style={S.closeBtn} onClick={()=>setVehicleModal(null)}><X size={18}/></button>
            </div>
            <form onSubmit={saveVehicle} style={{ padding:20 }}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:16 }}>
                {[
                  { k:"name",        label:"Vehicle Name",  placeholder:"e.g. Honda City", type:"text",   required:true },
                  { k:"pricePerDay", label:"Price/Day (₹)", placeholder:"e.g. 1200",       type:"number", required:true },
                  { k:"pricePerHour",label:"Price/Hour (₹)",placeholder:"e.g. 150",        type:"number" },
                  { k:"image",       label:"Image URL",     placeholder:"https://…",        type:"text" },
                ].map(f=>(
                  <div key={f.k}>
                    <label style={S.lbl}>{f.label}</label>
                    <input required={f.required} type={f.type} placeholder={f.placeholder} value={vehicleForm[f.k]} onChange={e=>setVehicleForm(p=>({ ...p,[f.k]:e.target.value }))} style={S.inp}/>
                  </div>
                ))}
                <div>
                  <label style={S.lbl}>Type</label>
                  <select value={vehicleForm.type} onChange={e=>setVehicleForm(f=>({ ...f,type:e.target.value }))} style={S.inp}>
                    {["car","bike","scooter"].map(t=><option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label style={S.lbl}>Status</label>
                  <select value={vehicleForm.status} onChange={e=>setVehicleForm(f=>({ ...f,status:e.target.value }))} style={S.inp}>
                    {["active","inactive","maintenance"].map(s=><option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
                  </select>
                </div>
                <div style={{ gridColumn:"1/-1" }}>
                  <label style={S.lbl}>Description</label>
                  <textarea rows={3} value={vehicleForm.description} onChange={e=>setVehicleForm(f=>({ ...f,description:e.target.value }))} style={{ ...S.inp, resize:"vertical" }}/>
                </div>
              </div>
              {vehicleForm.image && <img src={vehicleForm.image} alt="preview" style={{ width:"100%", height:130, objectFit:"cover", borderRadius:8, marginBottom:14 }} onError={e=>e.target.style.display="none"}/>}
              <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
                <button type="button" style={S.cancelBtn} onClick={()=>setVehicleModal(null)}>Cancel</button>
                <button type="submit" style={S.addBtn} disabled={savingVehicle}>{savingVehicle?"Saving…":vehicleModal==="add"?"Add Vehicle":"Save Changes"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ MODAL: User Detail ══ */}
      {userDetail && (
        <div style={S.overlay} onClick={()=>setUserDetail(null)}>
          <div style={{ ...S.modal, maxWidth:500 }} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHead}>
              <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                <div style={{ ...S.miniAva, width:42, height:42, fontSize:16 }}>{userDetail.user.name?.[0]?.toUpperCase()}</div>
                <div><div style={{ fontWeight:800, fontSize:16 }}>{userDetail.user.name}</div><div style={{ fontSize:13, color:"#64748b" }}>{userDetail.user.email}</div></div>
              </div>
              <button style={S.closeBtn} onClick={()=>setUserDetail(null)}><X size={18}/></button>
            </div>
            <div style={{ padding:16 }}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
                {[
                  { label:"Member since", value:fmt(userDetail.user.createdAt) },
                  { label:"Bookings",     value:userDetail.bookings.length },
                  { label:"Active",       value:userDetail.bookings.filter(b=>b.status==="active").length },
                  { label:"Completed",    value:userDetail.bookings.filter(b=>b.status==="completed").length },
                ].map(i=>(
                  <div key={i.label} style={{ background:"#f8fafc", borderRadius:8, padding:"10px 14px" }}>
                    <div style={{ fontSize:11, color:"#94a3b8", fontWeight:600, textTransform:"uppercase" }}>{i.label}</div>
                    <div style={{ fontSize:18, fontWeight:800, marginTop:2 }}>{i.value}</div>
                  </div>
                ))}
              </div>
              <div style={{ maxHeight:240, overflowY:"auto" }}>
                {userDetail.bookings.map(b=>(
                  <div key={b._id||b.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"9px 0", borderBottom:"1px solid #f8fafc" }}>
                    <div><div style={{ fontSize:13, fontWeight:700 }}>{b.vehicleName}</div><div style={{ fontSize:11, color:"#94a3b8" }}>{fmt(b.startDate)} → {fmt(b.endDate)} · ₹{b.totalAmount||0}</div></div>
                    <Pill s={b.status}/>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        body { font-family:'Poppins',sans-serif; }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-thumb { background:#cbd5e1; border-radius:3px; }
        @keyframes spin { to { transform:rotate(360deg); } }
        tr:hover td { background:#f8fafc; }
      `}</style>
    </div>
  );
}

const S = {
  root:        { display:"flex", minHeight:"100vh", background:"#f1f5f9", fontFamily:"'Poppins',sans-serif" },
  center:      { display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh" },
  spin:        { width:36, height:36, border:"3px solid #e2e8f0", borderTopColor:"#6366f1", borderRadius:"50%", animation:"spin 0.8s linear infinite" },
  sidebar:     { width:240, flexShrink:0, background:"#0f172a", display:"flex", flexDirection:"column", position:"fixed", inset:"0 auto 0 0", zIndex:40, overflowY:"auto" },
  brand:       { display:"flex", alignItems:"center", gap:10, padding:"22px 18px 14px" },
  brandIcon:   { background:"linear-gradient(135deg,#6366f1,#8b5cf6)", padding:9, borderRadius:10, display:"flex" },
  brandName:   { fontSize:17, fontWeight:800, color:"white" },
  brandSub:    { fontSize:10, color:"rgba(255,255,255,0.4)", textTransform:"uppercase", letterSpacing:1 },
  adminChip:   { display:"flex", alignItems:"center", gap:10, padding:"8px 14px", margin:"0 10px 4px", background:"rgba(255,255,255,0.05)", borderRadius:10 },
  adminAva:    { width:34, height:34, borderRadius:"50%", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:800, fontSize:14, flexShrink:0 },
  adminName:   { fontSize:12, fontWeight:700, color:"white" },
  adminRole:   { fontSize:10, color:"rgba(255,255,255,0.4)", textTransform:"uppercase" },
  divider:     { height:1, background:"rgba(255,255,255,0.07)", margin:"10px 14px" },
  navBtn:      { display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 18px", border:"none", background:"transparent", color:"rgba(255,255,255,0.7)", fontSize:13, fontWeight:500, cursor:"pointer", textAlign:"left", borderLeft:"3px solid transparent", fontFamily:"'Poppins',sans-serif" },
  navActive:   { background:"rgba(99,102,241,0.15)", borderLeft:"3px solid #6366f1", color:"white", fontWeight:700 },
  navBadge:    { marginLeft:"auto", fontSize:11, fontWeight:700, padding:"2px 7px", borderRadius:20, color:"white" },
  logoutBtn:   { display:"flex", alignItems:"center", gap:8, padding:"12px 18px", border:"none", background:"transparent", color:"rgba(255,255,255,0.4)", fontSize:13, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  refreshBtn:  { display:"flex", alignItems:"center", gap:6, padding:"8px 18px 16px", border:"none", background:"transparent", color:"rgba(255,255,255,0.3)", fontSize:12, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  mainWrap:    { marginLeft:240, flex:1, display:"flex", flexDirection:"column" },
  topBar:      { background:"white", borderBottom:"1px solid #e2e8f0", padding:"16px 28px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:30 },
  topTitle:    { fontSize:20, fontWeight:800, color:"#0f172a" },
  topSub:      { fontSize:12, color:"#94a3b8", marginTop:2 },
  addBtn:      { display:"flex", alignItems:"center", gap:7, padding:"10px 18px", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", color:"white", border:"none", borderRadius:9, fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  toast:       { position:"fixed", top:20, right:20, zIndex:100, display:"flex", alignItems:"center", gap:8, padding:"11px 18px", borderRadius:10, color:"white", fontWeight:600, fontSize:13, boxShadow:"0 8px 24px rgba(0,0,0,0.2)" },
  banner:      { display:"flex", alignItems:"center", gap:10, padding:"10px 16px", background:"#fef9c3", border:"1px solid #fde68a", borderRadius:10, fontSize:13, fontWeight:600, color:"#92400e", cursor:"pointer" },
  main:        { padding:"24px 28px", flex:1 },
  statGrid:    { display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))", gap:14 },
  bigStat:     { background:"white", borderRadius:14, padding:"18px 16px", boxShadow:"0 2px 10px rgba(0,0,0,0.05)", textAlign:"center" },
  bigStatIcon: { width:48, height:48, borderRadius:12, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 10px" },
  bigStatVal:  { fontSize:24, fontWeight:900, color:"#0f172a" },
  bigStatLabel:{ fontSize:11, color:"#64748b", marginTop:4 },
  toolbar:     { display:"flex", gap:10, marginBottom:16, alignItems:"center", flexWrap:"wrap" },
  searchBox:   { display:"flex", alignItems:"center", gap:8, background:"white", border:"1px solid #e2e8f0", borderRadius:9, padding:"9px 14px", flex:1, minWidth:200 },
  searchInput: { flex:1, border:"none", outline:"none", fontSize:13, color:"#0f172a", background:"transparent", fontFamily:"'Poppins',sans-serif" },
  clearX:      { background:"none", border:"none", cursor:"pointer", color:"#94a3b8", display:"flex" },
  count:       { fontSize:13, color:"#94a3b8", whiteSpace:"nowrap" },
  pill2:       { padding:"7px 14px", border:"1px solid #e2e8f0", borderRadius:20, background:"white", fontSize:12, fontWeight:600, cursor:"pointer", color:"#475569", fontFamily:"'Poppins',sans-serif", display:"flex", alignItems:"center" },
  pill2Active: { background:"#6366f1", color:"white", borderColor:"#6366f1" },
  card:        { background:"white", borderRadius:14, padding:"20px", boxShadow:"0 2px 10px rgba(0,0,0,0.05)" },
  licRow:      { display:"flex", alignItems:"flex-start", gap:14, padding:"16px 0", borderBottom:"1px solid #f1f5f9" },
  orderRow:    { display:"flex", justifyContent:"space-between", alignItems:"flex-start", padding:"16px 0", borderBottom:"1px solid #f1f5f9", gap:10 },
  table:       { width:"100%", borderCollapse:"collapse" },
  thead:       { background:"#f8fafc" },
  th:          { padding:"10px 14px", textAlign:"left", fontSize:11, fontWeight:700, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.5px", whiteSpace:"nowrap" },
  tr:          { borderBottom:"1px solid #f1f5f9" },
  td:          { padding:"12px 14px", fontSize:13, color:"#334155", verticalAlign:"middle" },
  miniAva:     { width:28, height:28, borderRadius:"50%", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:700, fontSize:12, flexShrink:0 },
  countBadge:  { display:"inline-block", background:"#eef2ff", color:"#4f46e5", fontSize:12, fontWeight:700, padding:"2px 10px", borderRadius:20 },
  iconBtn:     { display:"flex", alignItems:"center", justifyContent:"center", width:30, height:30, border:"1px solid #e2e8f0", borderRadius:7, background:"white", cursor:"pointer", color:"#475569" },
  acceptBtn:   { display:"flex", alignItems:"center", gap:5, padding:"6px 12px", background:"#dcfce7", color:"#166534", border:"none", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  rejectBtn:   { display:"flex", alignItems:"center", gap:5, padding:"6px 12px", background:"#fee2e2", color:"#991b1b", border:"none", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  completeBtn: { padding:"6px 12px", background:"#dbeafe", color:"#1d4ed8", border:"none", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  verifyBtn:   { padding:"6px 12px", background:"linear-gradient(135deg,#7c3aed,#6366f1)", color:"white", border:"none", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  decideBtn:   { padding:"6px 12px", background:"linear-gradient(135deg,#f59e0b,#ef4444)", color:"white", border:"none", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  waitTag:     { fontSize:11, background:"#dbeafe", color:"#1d4ed8", padding:"4px 10px", borderRadius:20 },
  approveBtn:  { display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"12px", background:"linear-gradient(135deg,#10b981,#059669)", color:"white", border:"none", borderRadius:10, fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  declineBtn:  { display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"12px", background:"linear-gradient(135deg,#ef4444,#dc2626)", color:"white", border:"none", borderRadius:10, fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  empty:       { textAlign:"center", padding:"32px", color:"#94a3b8", fontSize:13 },
  overlay:     { position:"fixed", inset:0, background:"rgba(2,6,23,0.55)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:60, padding:16 },
  modal:       { width:"100%", maxWidth:620, background:"white", borderRadius:16, boxShadow:"0 24px 64px rgba(0,0,0,0.2)", maxHeight:"90vh", overflowY:"auto" },
  modalHead:   { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"18px 20px", borderBottom:"1px solid #f1f5f9" },
  closeBtn:    { background:"#f1f5f9", border:"none", borderRadius:8, width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#475569" },
  lbl:         { display:"block", fontSize:11, fontWeight:700, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.5px", marginBottom:6 },
  inp:         { width:"100%", padding:"10px 12px", border:"1px solid #e2e8f0", borderRadius:8, fontSize:13, outline:"none", color:"#0f172a", fontFamily:"'Poppins',sans-serif", background:"#fafafa" },
  cancelBtn:   { padding:"10px 18px", background:"white", border:"1px solid #e2e8f0", borderRadius:9, fontSize:14, cursor:"pointer", color:"#64748b", fontFamily:"'Poppins',sans-serif" },
};