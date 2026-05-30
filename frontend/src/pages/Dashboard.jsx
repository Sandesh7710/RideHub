import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Car, User, CreditCard, Calendar, CheckCircle, AlertCircle,
  Search, X, ChevronDown, LogOut, LayoutDashboard,
  Filter, Edit3, XCircle,
  Tag, PlusCircle, Package, ChevronRight, Trash2, ShoppingBag,
  MessageCircle, Plus, Shield, ChevronLeft, Send, CheckCheck, Clock, Users,
} from "lucide-react";

import { NotificationBell, ReviewModal, useReviews } from "../components/RideHubExtras";
import EsewaPayButton, { EsewaPaymentCard, PaymentResultBanner, esewaGlobalStyles } from "../components/EsewaPayButton";
import ProfileSection from "../components/ProfileSection";

const API   = "http://localhost:5000/api";
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });
const unwrap  = (j) => j?.data ?? j;
const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" }) : "—";

const TYPE_CLR = { car:"#0ea5e9", bike:"#f59e0b", scooter:"#8b5cf6" };
const LISTING_BADGE = {
  pending:  { bg:"#fef9c3", color:"#854d0e",  label:"⏳ Under Review" },
  approved: { bg:"#dcfce7", color:"#166534",  label:"✅ Live" },
  rejected: { bg:"#fee2e2", color:"#991b1b",  label:"❌ Rejected" },
};
const ORDER_BADGE = {
  pending:          { bg:"#fef9c3", color:"#854d0e",  label:"⏳ Pending Review" },
  awaiting_payment: { bg:"#e0f2fe", color:"#0369a1",  label:"💳 Pay Now" },
  paid:             { bg:"#dcfce7", color:"#166534",  label:"✅ Payment Verified" },
  active:           { bg:"#dcfce7", color:"#166634",  label:"🚗 Active" },
  completed:        { bg:"#f0fdf4", color:"#166534",  label:"✅ Completed" },
  cancelled:        { bg:"#f1f5f9", color:"#64748b",  label:"🚫 Cancelled" },
  rejected:         { bg:"#fee2e2", color:"#991b1b",  label:"❌ Rejected" },
};

/* ─── Chat helpers ──────────────────────────────────────────────────────────── */
const fmtChatTime = (d) => {
  if (!d) return "";
  const date = new Date(d), now = new Date(), diff = now - date;
  if (diff < 60000)    return "Just now";
  if (diff < 3600000)  return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return date.toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" });
  return date.toLocaleDateString("en-IN", { day:"2-digit", month:"short" });
};
const fmtMsgTime = (d) => d ? new Date(d).toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" }) : "";

/* ─── Inline Chat Panel ─────────────────────────────────────────────────────── */
function ChatPanel({ currentUser, onUnreadChange }) {
  const [chats,        setChats]       = useState([]);
  const [users,        setUsers]       = useState([]);
  const [activeChat,   setActiveChat]  = useState(null);
  const [messages,     setMessages]    = useState([]);
  const [inputText,    setInputText]   = useState("");
  const [sending,      setSending]     = useState(false);
  const [loadingChats, setLoadingChats]= useState(true);
  const [loadingMsgs,  setLoadingMsgs] = useState(false);
  const [view,         setView]        = useState("chats");
  const [userSearch,   setUserSearch]  = useState("");
  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);
  const pollRef        = useRef(null);

  const scrollBottom = useCallback(() => messagesEndRef.current?.scrollIntoView({ behavior:"smooth" }), []);

  const loadChats = useCallback(async () => {
    try {
      const r = await fetch(`${API}/chats`, { headers: authH() });
      if (!r.ok) return;
      const data = unwrap(await r.json());
      const list = Array.isArray(data) ? data : [];
      setChats(list);
      onUnreadChange?.(list.reduce((s, c) => s + (c.unread || 0), 0));
    } catch {} finally { setLoadingChats(false); }
  }, [onUnreadChange]);

  const loadUsers = useCallback(async () => {
    try {
      const r = await fetch(`${API}/chats/users`, { headers: authH() });
      if (!r.ok) return;
      setUsers(unwrap(await r.json()) || []);
    } catch {}
  }, []);

  const loadMessages = useCallback(async (chatId) => {
    if (!chatId) return;
    setLoadingMsgs(true);
    try {
      const r = await fetch(`${API}/chats/${chatId}/messages`, { headers: authH() });
      if (!r.ok) return;
      const data = unwrap(await r.json());
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      fetch(`${API}/chats/${chatId}/read`, { method:"PATCH", headers: authH() }).catch(() => {});
      setChats(prev => {
        const updated = prev.map(c => c._id === chatId ? { ...c, unread: 0 } : c);
        onUnreadChange?.(updated.reduce((s, c) => s + (c.unread || 0), 0));
        return updated;
      });
    } catch {} finally { setLoadingMsgs(false); }
  }, [onUnreadChange]);

  useEffect(() => { loadChats(); loadUsers(); }, [loadChats, loadUsers]);

  useEffect(() => {
    clearInterval(pollRef.current);
    if (activeChat) {
      pollRef.current = setInterval(() => { loadMessages(activeChat._id); loadChats(); }, 4000);
    } else {
      pollRef.current = setInterval(loadChats, 8000);
    }
    return () => clearInterval(pollRef.current);
  }, [activeChat, loadMessages, loadChats]);

  useEffect(() => { scrollBottom(); }, [messages, scrollBottom]);
  useEffect(() => { if (view === "messages") inputRef.current?.focus(); }, [view]);

  const openChat = async (chat) => {
    setActiveChat(chat); setView("messages");
    await loadMessages(chat._id);
  };

  const startNewChat = async (userId) => {
    try {
      const r = await fetch(`${API}/chats/start`, { method:"POST", headers: authH(), body: JSON.stringify({ userId }) });
      if (!r.ok) return;
      const chat = unwrap(await r.json());
      await loadChats();
      setActiveChat({ _id: chat._id, other: chat.participants.find(p => String(p._id) !== String(currentUser._id)) });
      setMessages([]); setView("messages");
    } catch {}
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !activeChat || sending) return;
    setSending(true);
    const text = inputText.trim(); setInputText("");
    const opt = { _id:`opt-${Date.now()}`, sender:{ _id:currentUser._id, name:currentUser.name, role:currentUser.role }, content:text, createdAt:new Date().toISOString(), optimistic:true };
    setMessages(prev => [...prev, opt]);
    try {
      const r = await fetch(`${API}/chats/${activeChat._id}/messages`, { method:"POST", headers: authH(), body: JSON.stringify({ content:text }) });
      if (!r.ok) throw new Error();
      const msg = unwrap(await r.json());
      setMessages(prev => prev.map(m => m._id === opt._id ? msg : m));
      setChats(prev => prev.map(c => c._id === activeChat._id ? { ...c, lastMessage:text, lastMessageAt:new Date() } : c));
    } catch { setMessages(prev => prev.filter(m => m._id !== opt._id)); setInputText(text); }
    finally { setSending(false); }
  };

  const filteredUsers = users.filter(u =>
    !userSearch || u.name.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase())
  );
  const otherUser = activeChat?.other;

  return (
    <div style={CS.panel}>
      <div style={CS.header}>
        {view !== "chats" && (
          <button style={CS.iconBtn} onClick={() => setView("chats")}><ChevronLeft size={18}/></button>
        )}
        <div style={{ flex:1 }}>
          {view === "chats" && (
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <MessageCircle size={16} color="#a78bfa"/>
              <span style={CS.headerTitle}>Messages</span>
            </div>
          )}
          {view === "new" && <span style={CS.headerTitle}>New Conversation</span>}
          {view === "messages" && otherUser && (
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={CS.ava(otherUser.role === "admin" ? "#7c3aed" : "#2563eb")}>
                {otherUser.role === "admin" ? <Shield size={13} color="white"/> : otherUser.name?.[0]?.toUpperCase()}
              </div>
              <div>
                <div style={CS.headerTitle}>{otherUser.name}</div>
                <div style={{ fontSize:11, color:"#a78bfa" }}>{otherUser.role === "admin" ? "Admin Support" : "User"}</div>
              </div>
            </div>
          )}
        </div>
        {view === "chats" && (
          <button style={{ ...CS.iconBtn, background:"linear-gradient(135deg,#7c3aed,#4f46e5)", color:"white" }}
            onClick={() => { setView("new"); loadUsers(); }}>
            <Plus size={16}/>
          </button>
        )}
      </div>

      {view === "chats" && (
        <div style={CS.body}>
          {loadingChats ? <div style={CS.center}><div style={CS.spin}/></div>
          : chats.length === 0 ? (
            <div style={CS.empty}>
              <MessageCircle size={36} color="#4c1d95" style={{ opacity:0.4 }}/>
              <p style={{ color:"#a78bfa", fontSize:14, margin:"10px 0 0" }}>No conversations yet</p>
              <button style={CS.startBtn} onClick={() => { setView("new"); loadUsers(); }}>
                <Plus size={14}/> Start a conversation
              </button>
            </div>
          ) : chats.map(chat => (
            <button key={chat._id} style={CS.chatRow(chat.unread > 0)} onClick={() => openChat(chat)}>
              <div style={CS.ava(chat.other?.role === "admin" ? "#7c3aed" : "#2563eb")}>
                {chat.other?.role === "admin" ? <Shield size={13} color="white"/> : chat.other?.name?.[0]?.toUpperCase() || "?"}
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <span style={CS.chatName(chat.unread > 0)}>{chat.other?.name || "Unknown"}</span>
                  <span style={CS.chatTime}>{fmtChatTime(chat.lastMessageAt)}</span>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:2 }}>
                  <span style={CS.chatPreview}>{chat.lastMessage || "No messages yet"}</span>
                  {chat.unread > 0 && <span style={CS.unreadDot}>{chat.unread}</span>}
                </div>
                <span style={CS.roleTag(chat.other?.role === "admin")}>
                  {chat.other?.role === "admin" ? "Admin" : "User"}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {view === "new" && (
        <div style={CS.body}>
          <div style={CS.searchWrap}>
            <Search size={13} color="#7c3aed"/>
            <input placeholder="Search…" value={userSearch} onChange={e => setUserSearch(e.target.value)} style={CS.searchInput} autoFocus/>
          </div>
          {filteredUsers.length === 0 ? (
            <div style={CS.empty}><Users size={28} color="#4c1d95" style={{ opacity:0.4 }}/><p style={{ color:"#a78bfa", fontSize:13, marginTop:8 }}>No users found</p></div>
          ) : filteredUsers.map(u => {
            const existing = chats.some(c => String(c.other?._id) === String(u._id));
            return (
              <button key={u._id} style={CS.userRow} onClick={() => startNewChat(u._id)}>
                <div style={CS.ava(u.role === "admin" ? "#7c3aed" : "#2563eb")}>
                  {u.role === "admin" ? <Shield size={13} color="white"/> : u.name?.[0]?.toUpperCase()}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={CS.chatName(false)}>{u.name}</div>
                  <div style={{ fontSize:11, color:"#6d28d9", opacity:0.8 }}>{u.email}</div>
                </div>
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:3 }}>
                  <span style={CS.roleTag(u.role === "admin")}>{u.role === "admin" ? "Admin" : "User"}</span>
                  {existing && <span style={{ fontSize:10, color:"#7c3aed" }}>Existing</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {view === "messages" && (
        <>
          <div style={CS.msgsArea}>
            {loadingMsgs ? <div style={CS.center}><div style={CS.spin}/></div>
            : messages.length === 0 ? (
              <div style={CS.empty}>
                <MessageCircle size={28} color="#4c1d95" style={{ opacity:0.3 }}/>
                <p style={{ color:"#7c3aed", fontSize:13, marginTop:8 }}>Say hello to {otherUser?.name}!</p>
              </div>
            ) : (
              <div style={{ padding:"12px 14px", display:"flex", flexDirection:"column", gap:4 }}>
                {messages.map((msg, i) => {
                  const isMe = String(msg.sender?._id || msg.sender) === String(currentUser._id);
                  const prev = messages[i - 1];
                  const showDate = !prev || new Date(prev.createdAt).toDateString() !== new Date(msg.createdAt).toDateString();
                  return (
                    <div key={msg._id || i}>
                      {showDate && (
                        <div style={CS.dateDivider}>
                          {new Date(msg.createdAt).toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short" })}
                        </div>
                      )}
                      <div style={{ display:"flex", justifyContent: isMe ? "flex-end" : "flex-start", alignItems:"flex-end", gap:7, marginBottom:2 }}>
                        {!isMe && (
                          <div style={{ ...CS.ava(msg.sender?.role === "admin" ? "#7c3aed" : "#2563eb"), width:26, height:26, fontSize:11, flexShrink:0 }}>
                            {msg.sender?.role === "admin" ? <Shield size={11} color="white"/> : msg.sender?.name?.[0]?.toUpperCase()}
                          </div>
                        )}
                        <div style={{
                          maxWidth:"72%", padding:"9px 13px",
                          borderRadius: isMe ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                          background: isMe ? "linear-gradient(135deg,#7c3aed,#4f46e5)" : "rgba(109,40,217,0.2)",
                          color: isMe ? "white" : "#e9d5ff",
                          border: isMe ? "none" : "1px solid rgba(139,92,246,0.2)",
                          opacity: msg.optimistic ? 0.7 : 1,
                        }}>
                          <div style={{ fontSize:13, lineHeight:1.5, wordBreak:"break-word" }}>{msg.content}</div>
                          <div style={{ display:"flex", alignItems:"center", gap:4, marginTop:4, fontSize:10, opacity:0.6, justifyContent:"flex-end" }}>
                            <span>{fmtMsgTime(msg.createdAt)}</span>
                            {isMe && (msg.optimistic ? <Clock size={11}/> : <CheckCheck size={11}/>)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef}/>
              </div>
            )}
          </div>
          <div style={CS.inputArea}>
            <textarea ref={inputRef} value={inputText} onChange={e => setInputText(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={`Message ${otherUser?.name || ""}…`} rows={1} style={CS.textInput}/>
            <button style={{
              width:38, height:38, borderRadius:10, border:"none", flexShrink:0,
              background: (inputText.trim() && !sending) ? "linear-gradient(135deg,#7c3aed,#4f46e5)" : "rgba(109,40,217,0.15)",
              color: (inputText.trim() && !sending) ? "white" : "#4c1d95",
              cursor: (inputText.trim() && !sending) ? "pointer" : "not-allowed",
              display:"flex", alignItems:"center", justifyContent:"center",
            }} disabled={!inputText.trim() || sending} onClick={sendMessage}>
              <Send size={16}/>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Main Dashboard ─────────────────────────────────────────────────────────── */
export default function Dashboard() {
  const navigate = useNavigate();

  const [user,        setUser]        = useState(null);
  const [bookings,    setBookings]    = useState([]);
  const [vehicles,    setVehicles]    = useState([]);
  const [payments,    setPayments]    = useState([]);
  const [myListings,  setMyListings]  = useState([]);
  const [marketplace, setMarketplace] = useState([]);
  const [myOrders,    setMyOrders]    = useState([]);
  const [chatUnread,  setChatUnread]  = useState(0);

  const [activeTab,   setActiveTab]   = useState("dashboard");
  const [toast,       setToast]       = useState(null);
  const [pageError,   setPageError]   = useState("");
  const [loading,     setLoading]     = useState(true);

  const [search,         setSearch]         = useState("");
  const [filterType,     setFilterType]     = useState("all");
  const [filterPrice,    setFilterPrice]    = useState("all");
  const [showFilter,     setShowFilter]     = useState(false);
  const [marketSearch,   setMarketSearch]   = useState("");
  const [marketType,     setMarketType]     = useState("all");
  const [marketListType, setMarketListType] = useState("all");

  const [detailVehicle,  setDetailVehicle]  = useState(null);
  const [bookRange,      setBookRange]       = useState({ start:"", end:"" });
  const [avail,          setAvail]           = useState(null);
  const [checkingAvail,  setCheckingAvail]   = useState(false);
  const [bookingLoading, setBookingLoading]  = useState(false);

  const [orderModal,   setOrderModal]   = useState(null);
  const [orderForm,    setOrderForm]    = useState({ orderType:"rent", startDate:"", endDate:"", buyerNote:"" });
  const [placingOrder, setPlacingOrder] = useState(false);

  const [showListingForm, setShowListingForm] = useState(false);
  const [editingListing,  setEditingListing]  = useState(null);
  const [savingListing,   setSavingListing]   = useState(false);
  const [lf, setLfState] = useState({ name:"", type:"car", brand:"", year:new Date().getFullYear(), fuel:"Petrol", seats:4, mileage:"", description:"", image:"", listingType:"rent", pricePerDay:"", pricePerHour:"", salePrice:"" });
  const setLf = (k, v) => setLfState(f => ({ ...f, [k]:v }));

  const [marketDetail, setMarketDetail] = useState(null);

  const { hasReviewed, addReview } = useReviews();
  const [reviewModal, setReviewModal] = useState(null);

  /* ── Load all data ── */
  const loadAll = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) { navigate("/login"); return; }
    try {
      const [uR, bR, vR, pR, lmR, lR, oR] = await Promise.all([
        fetch(`${API}/auth/me`,            { headers: authH() }),
        fetch(`${API}/bookings`,           { headers: authH() }),
        fetch(`${API}/vehicles`),
        fetch(`${API}/payments`,           { headers: authH() }),
        fetch(`${API}/listings/my`,        { headers: authH() }),
        fetch(`${API}/listings`),
        fetch(`${API}/marketplace-orders`, { headers: authH() }),
      ]);
      if (!uR.ok) throw new Error("Unauthorized");
      const [uJ,bJ,vJ,pJ,lmJ,lJ,oJ] = await Promise.all([
        uR.json(), bR.json().catch(()=>({})), vR.json().catch(()=>({})),
        pR.json().catch(()=>({})),
        lmR.json().catch(()=>({})), lR.json().catch(()=>({})),
        oR.json().catch(()=>({})),
      ]);
      const u = unwrap(uJ);
      setUser(u);
      setBookings  (Array.isArray(unwrap(bJ))  ? unwrap(bJ)  : []);
      setVehicles  (Array.isArray(unwrap(vJ))  ? unwrap(vJ)  : []);
      setPayments  (Array.isArray(unwrap(pJ))  ? unwrap(pJ)  : []);
      setMyListings(Array.isArray(unwrap(lmJ)) ? unwrap(lmJ) : []);
      setMarketplace(Array.isArray(unwrap(lJ)) ? unwrap(lJ)  : []);
      setMyOrders  (Array.isArray(unwrap(oJ))  ? unwrap(oJ)  : []);
    } catch {
      setPageError("Session expired.");
      localStorage.removeItem("token");
      setTimeout(() => navigate("/login"), 1200);
    } finally { setLoading(false); }
  }, [navigate]);

  useEffect(() => { loadAll(); }, [loadAll]);

  /* Handle eSewa return */
  useEffect(() => {
    const params  = new URLSearchParams(window.location.search);
    const tab     = params.get("tab");
    const payment = params.get("payment");
    if (tab) setActiveTab(tab);
    if (payment) loadAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  /* ── Fleet booking ── */
  const filteredVehicles = vehicles.filter(v => {
    const q  = search.toLowerCase();
    const ms = !q || (v.name||"").toLowerCase().includes(q) || (v.type||"").toLowerCase().includes(q);
    const mt = filterType === "all" || v.type === filterType;
    const p  = v.pricePerDay || 0;
    const mp = filterPrice === "all"
      || (filterPrice === "low"  && p <= 500)
      || (filterPrice === "mid"  && p > 500 && p <= 1000)
      || (filterPrice === "high" && p > 1000);
    return ms && mt && mp;
  });

  const checkAvailability = async () => {
    if (!detailVehicle || !bookRange.start || !bookRange.end) return;
    setCheckingAvail(true); setAvail(null);
    try {
      const r = await fetch(`${API}/vehicles/${detailVehicle._id}/availability?start=${encodeURIComponent(bookRange.start)}&end=${encodeURIComponent(bookRange.end)}`);
      setAvail(unwrap(await r.json())?.available ?? true);
    } catch { setAvail(false); }
    finally  { setCheckingAvail(false); }
  };

  const createBooking = async () => {
    if (!detailVehicle || !bookRange.start || !bookRange.end) return;
    setBookingLoading(true);
    try {
      const r = await fetch(`${API}/bookings`, {
        method:"POST", headers: authH(),
        body: JSON.stringify({ vehicleId: detailVehicle._id, startDate: bookRange.start, endDate: bookRange.end }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Booking failed");
      setBookings(s => [unwrap(j), ...s]);
      showToast("Booking submitted! Awaiting admin approval.");
      setDetailVehicle(null); setActiveTab("bookings");
    } catch (err) { showToast(err.message || "Booking failed", "error"); }
    finally { setBookingLoading(false); }
  };

  const cancelBooking = async (id) => {
    try {
      const r = await fetch(`${API}/bookings/${id}`, { method:"PATCH", headers: authH(), body: JSON.stringify({ status:"cancelled" }) });
      if (!r.ok) { const j = await r.json(); throw new Error(j.error); }
      setBookings(s => s.map(b => (b._id||b.id) === id ? { ...b, status:"cancelled" } : b));
      showToast("Booking cancelled");
    } catch (err) { showToast(err.message || "Failed", "error"); }
  };

  /* ── Marketplace ── */
  const filteredMarket = marketplace.filter(l => {
    const q  = marketSearch.toLowerCase();
    const ms = !q || (l.name||"").toLowerCase().includes(q) || (l.brand||"").toLowerCase().includes(q);
    const mt = marketType === "all" || l.type === marketType;
    const ml = marketListType === "all" || l.listingType === marketListType || l.listingType === "both";
    return ms && mt && ml;
  });

  const openOrderModal = (listing) => {
    setOrderModal(listing);
    setOrderForm({ orderType: listing.listingType === "sell" ? "sell" : "rent", startDate:"", endDate:"", buyerNote:"" });
  };

  const placeOrder = async (e) => {
    e.preventDefault(); setPlacingOrder(true);
    try {
      const r = await fetch(`${API}/marketplace-orders`, {
        method:"POST", headers: authH(),
        body: JSON.stringify({ listingId: orderModal._id || orderModal.id, ...orderForm }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      setMyOrders(s => [unwrap(j), ...s]);
      showToast("Order placed! Admin will review shortly.");
      setOrderModal(null); setActiveTab("my-orders");
    } catch (err) { showToast(err.message || "Failed", "error"); }
    finally { setPlacingOrder(false); }
  };

  const cancelOrder = async (id) => {
    try {
      const r = await fetch(`${API}/marketplace-orders/${id}/cancel`, { method:"PATCH", headers: authH() });
      if (!r.ok) { const j = await r.json(); throw new Error(j.error); }
      setMyOrders(s => s.map(o => (o._id||o.id) === id ? { ...o, status:"cancelled" } : o));
      showToast("Order cancelled");
    } catch (err) { showToast(err.message || "Failed", "error"); }
  };

  /* ── My Listings ── */
  const openNewListing  = () => {
    setLfState({ name:"", type:"car", brand:"", year:new Date().getFullYear(), fuel:"Petrol", seats:4, mileage:"", description:"", image:"", listingType:"rent", pricePerDay:"", pricePerHour:"", salePrice:"" });
    setEditingListing(null); setShowListingForm(true);
  };
  const openEditListing = (l) => {
    setLfState({ name:l.name||"", type:l.type||"car", brand:l.brand||"", year:l.year||new Date().getFullYear(), fuel:l.fuel||"Petrol", seats:l.seats||4, mileage:l.mileage||"", description:l.description||"", image:l.image||"", listingType:l.listingType||"rent", pricePerDay:l.pricePerDay||"", pricePerHour:l.pricePerHour||"", salePrice:l.salePrice||"" });
    setEditingListing(l); setShowListingForm(true);
  };

  const submitListing = async (e) => {
    e.preventDefault(); setSavingListing(true);
    try {
      const payload = { ...lf, pricePerDay:Number(lf.pricePerDay)||0, pricePerHour:Number(lf.pricePerHour)||0, salePrice:Number(lf.salePrice)||0, seats:Number(lf.seats)||4, year:Number(lf.year)||new Date().getFullYear() };
      const isEdit  = !!editingListing;
      const url     = isEdit ? `${API}/listings/${editingListing._id||editingListing.id}` : `${API}/listings`;
      const r = await fetch(url, { method:isEdit?"PATCH":"POST", headers: authH(), body: JSON.stringify(payload) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      const saved = unwrap(j);
      if (isEdit) setMyListings(ls => ls.map(l => (l._id||l.id) === (saved._id||saved.id) ? saved : l));
      else        setMyListings(ls => [saved, ...ls]);
      showToast(isEdit ? "Listing updated!" : "Listing submitted for review!");
      setShowListingForm(false);
    } catch (err) { showToast(err.message || "Failed", "error"); }
    finally { setSavingListing(false); }
  };

  const deleteListing = async (id) => {
    if (!window.confirm("Delete this listing?")) return;
    try {
      await fetch(`${API}/listings/${id}`, { method:"DELETE", headers: authH() });
      setMyListings(ls => ls.filter(l => (l._id||l.id) !== id));
      showToast("Listing deleted");
    } catch { showToast("Delete failed", "error"); }
  };

  const logout = () => { localStorage.removeItem("token"); navigate("/login"); };

  const stats = {
    total:    bookings.length,
    approved: bookings.filter(b => b.status === "approved").length,
    active:   bookings.filter(b => b.status === "active").length,
    pendingOrders: myOrders.filter(o =>
      o.status === "awaiting_payment" && String(o.buyer?._id || o.buyer) === String(user?._id)
    ).length,
  };

  if (pageError) return <div style={S.centerMsg}>{pageError}</div>;
  if (loading || !user) return (
    <div style={S.centerMsg}>
      <div style={S.spinner}/>
      <p style={{ marginTop:16, color:"#64748b" }}>Loading…</p>
    </div>
  );

  const NAV = [
    { id:"dashboard",   label:"Dashboard",      icon:<LayoutDashboard size={18}/> },
    { id:"bookings",    label:"My Bookings",    icon:<Calendar size={18}/>,      badge: stats.approved },
    { id:"vehicles",    label:"Rent a Vehicle", icon:<Car size={18}/> },
    { id:"marketplace", label:"Marketplace",    icon:<Tag size={18}/> },
    { id:"my-orders",   label:"My Orders",      icon:<ShoppingBag size={18}/>,   badge: stats.pendingOrders },
    { id:"my-listings", label:"My Listings",    icon:<Package size={18}/>,       badge: myListings.filter(l => l.status === "pending").length },
    { id:"payments",    label:"Payments",       icon:<CreditCard size={18}/> },
    { id:"messages",    label:"Messages",       icon:<MessageCircle size={18}/>, badge: chatUnread },
    { id:"profile",     label:"Profile",        icon:<User size={18}/> },
  ];

  const myBuyerOrders  = myOrders.filter(o => String(o.buyer?._id || o.buyer) === String(user._id));
  const mySellerOrders = myOrders.filter(o => String(o.seller?._id || o.seller) === String(user._id));

  return (
    <div style={S.root}>
      <style>{esewaGlobalStyles}</style>

      {/* ── SIDEBAR ── */}
      <aside style={S.sidebar}>
        <div style={S.sidebarLogo}>
          <div style={S.sidebarLogoIcon}><Car size={24} color="white"/></div>
          <span style={S.sidebarLogoText}>RideHub</span>
        </div>

        <div style={S.userChip}>
          <div style={S.userAvatar}>{user.name?.[0]?.toUpperCase() || "U"}</div>
          <div style={{ minWidth:0 }}>
            <div style={S.userName}>{user.name}</div>
            <div style={S.userEmail}>{user.email}</div>
          </div>
        </div>

        <div style={S.sidebarDivider}/>

        <nav style={{ flex:1 }}>
          {NAV.map(item => (
            <button key={item.id}
              style={{ ...S.navItem, ...(activeTab === item.id ? S.navItemActive : {}) }}
              onClick={() => setActiveTab(item.id)}>
              <span style={{ opacity: activeTab === item.id ? 1 : 0.65 }}>{item.icon}</span>
              <span style={{ flex:1 }}>{item.label}</span>
              {item.badge > 0 && (
                <span style={{ ...S.badge, ...(item.id === "messages" ? { background:"#7c3aed" } : {}) }}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div style={S.sidebarDivider}/>

        <button style={S.logoutBtn} onClick={logout}>
          <LogOut size={17}/> Sign Out
        </button>
      </aside>

      {/* ── MAIN ── */}
      <div style={S.mainWrap}>
        <header style={S.topBar}>
          <div>
            <h1 style={S.topBarTitle}>{NAV.find(n => n.id === activeTab)?.label || "Dashboard"}</h1>
            <p style={S.topBarSub}>Welcome back, {user.name?.split(" ")[0]}</p>
          </div>
          <div style={{ display:"flex", gap:10, alignItems:"center" }}>
            {activeTab === "my-listings" && (
              <button style={S.addListingBtn} onClick={openNewListing}>
                <PlusCircle size={16}/> List My Vehicle
              </button>
            )}
            <NotificationBell onNavigate={(link) => setActiveTab(link)} />
            <div style={S.topBarAvatar}>{user.name?.[0]?.toUpperCase()}</div>
          </div>
        </header>

        <PaymentResultBanner onNavigate={setActiveTab} />

        {toast && (
          <div style={{ ...S.toast, background: toast.type === "success" ? "#059669" : "#dc2626" }}>
            {toast.type === "success" ? <CheckCircle size={16}/> : <AlertCircle size={16}/>} {toast.msg}
          </div>
        )}

        <main style={S.main}>

          {/* ══ DASHBOARD ══ */}
          {activeTab === "dashboard" && (
            <div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:14, marginBottom:24 }}>
                {[
                  { icon:"🚗", label:"Rent a Vehicle",  sub:"Browse admin fleet",       tab:"vehicles",    color:"#2563eb" },
                  { icon:"🏪", label:"Marketplace",      sub:"Buy or rent from users",   tab:"marketplace", color:"#7c3aed" },
                  { icon:"📦", label:"List My Vehicle",  sub:"Earn by renting/selling",  tab:"my-listings", color:"#059669" },
                  { icon:"💬", label:"Messages",         sub:"Chat with admin or users", tab:"messages",    color:"#8b5cf6" },
                ].map(q => (
                  <button key={q.tab} onClick={() => setActiveTab(q.tab)}
                    style={{ ...S.quickCard, borderTop:`3px solid ${q.color}` }}>
                    <div style={{ fontSize:26, marginBottom:6 }}>{q.icon}</div>
                    <div style={{ fontWeight:700, fontSize:14, color:"#0f172a" }}>{q.label}</div>
                    <div style={{ fontSize:12, color:"#64748b", marginTop:2 }}>{q.sub}</div>
                    <div style={{ marginTop:10, fontSize:12, color:q.color, fontWeight:700, display:"flex", alignItems:"center", gap:4 }}>
                      Go <ChevronRight size={13}/>
                    </div>
                  </button>
                ))}
              </div>
              <div style={S.statsGrid}>
                {[
                  { label:"Total Bookings", value:stats.total,           icon:<Calendar size={20}/>,      color:"#6366f1" },
                  { label:"Ready to Pay",   value:stats.approved,        icon:<CreditCard size={20}/>,    color:"#0ea5e9", highlight:stats.approved > 0 },
                  { label:"Active Rentals", value:stats.active,          icon:<Car size={20}/>,           color:"#10b981" },
                  { label:"Orders to Pay",  value:stats.pendingOrders,   icon:<ShoppingBag size={20}/>,   color:"#f59e0b", highlight:stats.pendingOrders > 0 },
                  { label:"My Listings",    value:myListings.length,     icon:<Package size={20}/>,       color:"#8b5cf6" },
                  { label:"Messages",       value:chatUnread,            icon:<MessageCircle size={20}/>, color:"#7c3aed", highlight:chatUnread > 0 },
                ].map(s => (
                  <div key={s.label} style={{ ...S.statCard, ...(s.highlight ? { border:"2px solid "+s.color, background:s.color+"0d" } : {}) }}>
                    <div style={{ ...S.statIconWrap, background:s.color+"18", color:s.color }}>{s.icon}</div>
                    <div style={S.statVal}>{s.value}</div>
                    <div style={S.statLabel}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══ BOOKINGS ══ */}
          {activeTab === "bookings" && (
            <div>
              {stats.approved > 0 && (
                <div style={{ ...S.infoBanner, background:"#f0f9ff", border:"1px solid #bae6fd", marginBottom:20 }}>
                  <CreditCard size={16} color="#0369a1"/>
                  <span style={{ fontSize:13, color:"#0369a1" }}>
                    You have <strong>{stats.approved}</strong> approved booking{stats.approved > 1 ? "s" : ""} — pay now with eSewa!
                  </span>
                </div>
              )}
              {bookings.length === 0 ? (
                <div style={S.emptyState}><Calendar size={40} color="#cbd5e1"/><p>No bookings yet.</p></div>
              ) : (
                <div style={S.card}>
                  {bookings.map(b => {
                    const bid       = b._id || b.id;
                    const ep        = payments.find(p => (p.booking?._id || p.booking) === bid);
                    const proofDone = ep?.status === "paid" || ep?.status === "proof_submitted";
                    const vehicleId = b.vehicle?._id || b.vehicle;
                    return (
                      <div key={bid} style={S.bookingRow}>
                        <div style={S.bookingLeft}>
                          <div style={S.bookingVehicle}>{b.vehicleName || "Vehicle"}</div>
                          <div style={S.bookingDates}>{fmtDate(b.startDate)} → {fmtDate(b.endDate)}</div>
                          <div style={S.bookingAmount}>₹{b.totalAmount || 0}</div>
                          <div style={{ display:"flex", gap:4, marginTop:8, flexWrap:"wrap" }}>
                            {["pending","approved","paid","active","completed"].map((step, i) => {
                              const order = ["pending","approved","paid","active","completed"];
                              const ci = order.indexOf(b.status), si = order.indexOf(step);
                              const cancelled = b.status === "cancelled";
                              return (
                                <div key={step} style={{ display:"flex", alignItems:"center", gap:2 }}>
                                  <div style={{ fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:10,
                                    background: cancelled?"#f1f5f9":si===ci?"#2563eb":si<ci?"#dcfce7":"#f1f5f9",
                                    color:      cancelled?"#94a3b8":si===ci?"white":si<ci?"#166534":"#94a3b8",
                                  }}>{step.charAt(0).toUpperCase()+step.slice(1)}</div>
                                  {i < 4 && <span style={{ fontSize:9, color:"#cbd5e1" }}>›</span>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div style={S.bookingRight}>
                          <span style={{ ...S.statusBadge, ...statusColor(b.status) }}>{b.status}</span>
                          {b.status === "approved" && !proofDone && (
                            <div style={{ width:"100%", maxWidth:240 }}>
                              <EsewaPayButton
                                bookingId={bid}
                                amount={b.totalAmount}
                                label={`Pay ₹${(b.totalAmount||0).toLocaleString()} via eSewa`}
                                onError={(msg) => showToast(msg, "error")}
                              />
                            </div>
                          )}
                          {proofDone && b.status === "paid" && (
                            <span style={{ fontSize:11, color:"#166534", background:"#dcfce7", padding:"4px 8px", borderRadius:6 }}>✅ Payment Verified</span>
                          )}
                          {b.status === "pending" && <span style={{ fontSize:11, color:"#92400e", background:"#fef3c7", padding:"4px 8px", borderRadius:6 }}>⏳ Awaiting approval</span>}
                          {b.status === "active"  && <span style={{ fontSize:11, color:"#166534", background:"#dcfce7", padding:"4px 8px", borderRadius:6 }}>🚗 Active!</span>}
                          {(b.status === "pending" || b.status === "approved") && (
                            <button style={S.cancelBtn} onClick={() => cancelBooking(bid)}><XCircle size={13}/> Cancel</button>
                          )}
                          {b.status === "completed" && (
                            hasReviewed("vehicle", vehicleId)
                              ? <span style={{ fontSize:11, color:"#059669", fontWeight:600 }}>⭐ Reviewed</span>
                              : <button style={S.reviewBtn} onClick={() => setReviewModal({ type:"vehicle", targetId:vehicleId, targetName:b.vehicleName, bookingId:bid })}>
                                  ⭐ Leave a Review
                                </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ══ RENT A VEHICLE ══ */}
          {activeTab === "vehicles" && (
            <div>
              <div style={{ ...S.infoBanner, marginBottom:16 }}>
                <Car size={16} color="#1d4ed8"/>
                <span style={{ fontSize:13, color:"#1e40af" }}>Admin-managed fleet. Book and pay securely via eSewa.</span>
              </div>
              <div style={S.searchBar}>
                <div style={S.searchInputWrap}>
                  <Search size={16} color="#94a3b8"/>
                  <input placeholder="Search vehicles…" value={search} onChange={e => setSearch(e.target.value)} style={S.searchInput}/>
                  {search && <button style={S.clearBtn} onClick={() => setSearch("")}><X size={14}/></button>}
                </div>
                <div style={{ position:"relative" }}>
                  <button style={S.filterBtn} onClick={() => setShowFilter(f => !f)}>
                    <Filter size={15}/> Filters {(filterType!=="all"||filterPrice!=="all") && <span style={S.filterDot}/>} <ChevronDown size={14}/>
                  </button>
                  {showFilter && (
                    <div style={S.filterDropdown}>
                      <div style={S.filterSection}>
                        <div style={S.filterLabel}>Type</div>
                        {["all","car","bike","scooter"].map(t => (
                          <button key={t} style={{ ...S.filterOption, ...(filterType===t?S.filterOptionActive:{}) }} onClick={() => setFilterType(t)}>
                            {t==="all"?"All Types":t.charAt(0).toUpperCase()+t.slice(1)}
                          </button>
                        ))}
                      </div>
                      <div style={S.filterSection}>
                        <div style={S.filterLabel}>Price/day</div>
                        {[["all","Any"],["low","Under ₹500"],["mid","₹500–1000"],["high","₹1000+"]].map(([v,l]) => (
                          <button key={v} style={{ ...S.filterOption, ...(filterPrice===v?S.filterOptionActive:{}) }} onClick={() => setFilterPrice(v)}>{l}</button>
                        ))}
                      </div>
                      <button style={S.filterReset} onClick={() => { setFilterType("all"); setFilterPrice("all"); setShowFilter(false); }}>Reset</button>
                    </div>
                  )}
                </div>
              </div>
              <div style={S.vehicleGrid}>
                {filteredVehicles.length === 0
                  ? <div style={S.emptyState}><Car size={40} color="#cbd5e1"/><p>No vehicles.</p></div>
                  : filteredVehicles.map(v => (
                    <div key={v._id||v.id} style={S.vehicleCard}
                      onClick={() => { setDetailVehicle(v); setBookRange({start:"",end:""}); setAvail(null); }}>
                      <div style={S.vehicleCardImg}>
                        <img src={v.image||""} alt={v.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} onError={e => e.target.style.display="none"}/>
                        <div style={{ ...S.vehicleTypeBadge, background:TYPE_CLR[v.type]||"#64748b" }}>{v.type}</div>
                      </div>
                      <div style={S.vehicleCardBody}>
                        <div style={S.vehicleCardName}>{v.name}</div>
                        <div style={S.vehicleCardPrice}>₹{v.pricePerDay}<span style={S.perDay}>/day</span></div>
                        <button style={S.viewDetailsBtn}>View & Book →</button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ══ MARKETPLACE ══ */}
          {activeTab === "marketplace" && (
            <div>
              <div style={{ ...S.infoBanner, background:"#fdf4ff", border:"1px solid #e9d5ff", marginBottom:16 }}>
                <Tag size={16} color="#7c3aed"/>
                <span style={{ fontSize:13, color:"#6d28d9" }}>User-listed vehicles. Pay securely via eSewa once approved.</span>
              </div>
              <div style={{ display:"flex", gap:10, marginBottom:16, flexWrap:"wrap", alignItems:"center" }}>
                <div style={S.searchInputWrap}>
                  <Search size={16} color="#94a3b8"/>
                  <input placeholder="Search marketplace…" value={marketSearch} onChange={e => setMarketSearch(e.target.value)} style={S.searchInput}/>
                  {marketSearch && <button style={S.clearBtn} onClick={() => setMarketSearch("")}><X size={14}/></button>}
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  {["all","car","bike","scooter"].map(t => (
                    <button key={t} style={{ ...S.filterPill, ...(marketType===t?S.filterPillActive:{}) }} onClick={() => setMarketType(t)}>
                      {t==="all"?"All":t.charAt(0).toUpperCase()+t.slice(1)}
                    </button>
                  ))}
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  {[["all","All"],["rent","For Rent"],["sell","For Sale"]].map(([v,l]) => (
                    <button key={v} style={{ ...S.filterPill, ...(marketListType===v?S.filterPillActive:{}) }} onClick={() => setMarketListType(v)}>{l}</button>
                  ))}
                </div>
              </div>
              {filteredMarket.length === 0 ? (
                <div style={S.emptyState}><Tag size={40} color="#cbd5e1"/><p>No listings yet.</p><button style={S.addListingBtn} onClick={() => setActiveTab("my-listings")}>List My Vehicle</button></div>
              ) : (
                <div style={S.vehicleGrid}>
                  {filteredMarket.map(l => (
                    <div key={l._id||l.id} style={S.vehicleCard}>
                      <div style={S.vehicleCardImg} onClick={() => setMarketDetail(l)}>
                        <img src={l.image||""} alt={l.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} onError={e => e.target.style.display="none"}/>
                        <div style={{ ...S.vehicleTypeBadge, background:TYPE_CLR[l.type]||"#64748b" }}>{l.type}</div>
                        <div style={{ position:"absolute", top:10, left:10, display:"flex", gap:4 }}>
                          {(l.listingType==="rent"||l.listingType==="both") && <span style={{ fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:20, background:"#dcfce7", color:"#166534" }}>For Rent</span>}
                          {(l.listingType==="sell"||l.listingType==="both") && <span style={{ fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:20, background:"#ede9fe", color:"#6d28d9" }}>For Sale</span>}
                        </div>
                      </div>
                      <div style={S.vehicleCardBody}>
                        <div style={S.vehicleCardName}>{l.name}{l.brand?` — ${l.brand}`:""}</div>
                        <div style={{ display:"flex", gap:8, marginBottom:4 }}>
                          {(l.listingType==="rent"||l.listingType==="both") && <span style={{ fontSize:14, fontWeight:800, color:"#2563eb" }}>₹{l.pricePerDay}<span style={{ fontSize:11, color:"#94a3b8", fontWeight:400 }}>/day</span></span>}
                          {(l.listingType==="sell"||l.listingType==="both") && <span style={{ fontSize:14, fontWeight:800, color:"#7c3aed" }}>₹{l.salePrice?.toLocaleString()}</span>}
                        </div>
                        <div style={{ fontSize:11, color:"#94a3b8", marginBottom:10 }}>By {l.owner?.name||l.ownerName} · {l.year||""}</div>
                        <button style={{ ...S.viewDetailsBtn, background:"linear-gradient(135deg,#7c3aed,#2563eb)" }} onClick={() => openOrderModal(l)}>
                          Request to {l.listingType==="sell"?"Buy":l.listingType==="rent"?"Rent":"Buy / Rent"} →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ══ MY ORDERS ══ */}
          {activeTab === "my-orders" && (
            <div>
              <div style={{ marginBottom:24 }}>
                <h3 style={{ fontSize:15, fontWeight:800, color:"#0f172a", marginBottom:12 }}>🛒 Orders I Placed</h3>
                {myBuyerOrders.length === 0 ? (
                  <div style={{ ...S.emptyState, padding:"24px" }}><ShoppingBag size={32} color="#cbd5e1"/><p style={{ fontSize:13 }}>No orders yet.</p></div>
                ) : (
                  <div style={S.card}>
                    {myBuyerOrders.map(o => {
                      const oid       = o._id || o.id;
                      const st        = ORDER_BADGE[o.status] || {};
                      const needsPay  = o.status === "awaiting_payment";
                      const listingId = o.listing?._id || o.listing;
                      const days      = o.rentalDays || 1;
                      return (
                        <div key={oid} style={{ ...S.bookingRow, ...(needsPay?{ background:"#f0fdf4", borderLeft:"3px solid #60BB46" }:{}) }}>
                          <div style={S.bookingLeft}>
                            <div style={S.bookingVehicle}>{o.listingName}</div>
                            <div style={{ fontSize:12, color:"#64748b", marginTop:2 }}>
                              {o.orderType==="rent" ? `Rent · ${days} day${days>1?"s":""} · ${fmtDate(o.startDate)} → ${fmtDate(o.endDate)}` : "Purchase"}
                            </div>
                            <div style={{ fontSize:13, fontWeight:700, color:"#2563eb", marginTop:4 }}>₹{o.totalAmount?.toLocaleString()}</div>
                            <div style={{ fontSize:12, color:"#64748b", marginTop:2 }}>Seller: {o.seller?.name||"—"}</div>
                            {o.adminNote && <div style={{ fontSize:11, color:"#64748b", fontStyle:"italic", marginTop:4 }}>Admin: {o.adminNote}</div>}
                            {needsPay && (
                              <div style={{ marginTop:14, maxWidth:340 }}>
                                <EsewaPaymentCard
                                  title={o.listingName}
                                  amount={o.totalAmount}
                                  breakdown={
                                    o.orderType==="rent"
                                      ? [{ label:`${days} day${days>1?"s":""} × ₹${Math.round(o.totalAmount/days)}`, value:`₹${o.totalAmount?.toLocaleString()}` }]
                                      : [{ label:"Sale price", value:`₹${o.totalAmount?.toLocaleString()}` }]
                                  }
                                  orderId={oid}
                                  onError={(msg) => showToast(msg, "error")}
                                />
                              </div>
                            )}
                          </div>
                          <div style={{ ...S.bookingRight, minWidth:120 }}>
                            <span style={{ fontSize:11, fontWeight:700, padding:"4px 10px", borderRadius:20, background:st.bg, color:st.color, whiteSpace:"nowrap" }}>{st.label}</span>
                            {o.status==="pending" && (
                              <span style={{ fontSize:11, color:"#92400e", background:"#fef3c7", padding:"4px 8px", borderRadius:6, textAlign:"center" }}>Awaiting admin review</span>
                            )}
                            {o.status==="active" && (
                              <span style={{ fontSize:11, color:"#166534", background:"#dcfce7", padding:"4px 8px", borderRadius:6 }}>🚗 Active!</span>
                            )}
                            {(o.status==="pending"||o.status==="awaiting_payment") && (
                              <button style={S.cancelBtn} onClick={() => cancelOrder(oid)}><XCircle size={13}/> Cancel</button>
                            )}
                            {o.status==="completed" && (
                              hasReviewed("listing", listingId)
                                ? <span style={{ fontSize:11, color:"#059669", fontWeight:600 }}>⭐ Reviewed</span>
                                : <button style={S.reviewBtn} onClick={() => setReviewModal({ type:"listing", targetId:listingId, targetName:o.listingName, orderId:oid })}>⭐ Review</button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {mySellerOrders.length > 0 && (
                <div>
                  <h3 style={{ fontSize:15, fontWeight:800, color:"#0f172a", marginBottom:12 }}>📦 Orders on My Listings</h3>
                  <div style={S.card}>
                    {mySellerOrders.map(o => {
                      const oid = o._id||o.id;
                      const st  = ORDER_BADGE[o.status]||{};
                      return (
                        <div key={oid} style={S.bookingRow}>
                          <div style={S.bookingLeft}>
                            <div style={S.bookingVehicle}>{o.listingName}</div>
                            <div style={{ fontSize:12, color:"#64748b", marginTop:2 }}>Buyer: {o.buyer?.name||"—"} · {o.orderType==="sell"?"Sale":"Rent"}</div>
                            <div style={{ fontSize:13, fontWeight:700, color:"#2563eb", marginTop:4 }}>₹{o.totalAmount?.toLocaleString()}</div>
                          </div>
                          <div style={S.bookingRight}>
                            <span style={{ fontSize:11, fontWeight:700, padding:"4px 10px", borderRadius:20, background:st.bg, color:st.color }}>{st.label}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══ MY LISTINGS ══ */}
          {activeTab === "my-listings" && (
            <div>
              <div style={{ ...S.infoBanner, background:"#f0fdf4", border:"1px solid #bbf7d0", marginBottom:16 }}>
                <Package size={16} color="#166534"/>
                <span style={{ fontSize:13, color:"#166534" }}>List your vehicle for rent or sale. Admin reviews before going live.</span>
              </div>
              {myListings.length === 0 ? (
                <div style={S.emptyState}><Package size={40} color="#cbd5e1"/><p>No listings yet.</p><button style={S.addListingBtn} onClick={openNewListing}><PlusCircle size={15}/> List My Vehicle</button></div>
              ) : (
                <div style={S.card}>
                  {myListings.map(l => {
                    const lid = l._id||l.id;
                    const st  = LISTING_BADGE[l.status]||{};
                    return (
                      <div key={lid} style={S.bookingRow}>
                        <div style={S.bookingLeft}>
                          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                            {l.image && <img src={l.image} alt={l.name} style={{ width:52, height:42, borderRadius:8, objectFit:"cover" }} onError={e => e.target.style.display="none"}/>}
                            <div>
                              <div style={S.bookingVehicle}>{l.name}{l.brand?` — ${l.brand}`:""}</div>
                              <div style={{ fontSize:11, color:"#94a3b8" }}>{l.type} · {l.year} · {l.fuel}</div>
                            </div>
                          </div>
                          <div style={{ display:"flex", gap:8, marginTop:6, flexWrap:"wrap" }}>
                            {(l.listingType==="rent"||l.listingType==="both") && <span style={{ fontSize:12, color:"#2563eb", fontWeight:700 }}>Rent: ₹{l.pricePerDay}/day</span>}
                            {(l.listingType==="sell"||l.listingType==="both") && <span style={{ fontSize:12, color:"#7c3aed", fontWeight:700 }}>Sale: ₹{l.salePrice?.toLocaleString()}</span>}
                          </div>
                          {l.adminNote && <div style={{ fontSize:11, color:"#64748b", marginTop:4, fontStyle:"italic" }}>Admin: {l.adminNote}</div>}
                        </div>
                        <div style={S.bookingRight}>
                          <span style={{ fontSize:11, fontWeight:700, padding:"4px 10px", borderRadius:20, background:st.bg, color:st.color }}>{st.label}</span>
                          {l.status==="pending" && <button style={{ ...S.cancelBtn, color:"#2563eb", borderColor:"#bfdbfe" }} onClick={() => openEditListing(l)}><Edit3 size={13}/> Edit</button>}
                          <button style={S.cancelBtn} onClick={() => deleteListing(lid)}><Trash2 size={13}/> Delete</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ══ PAYMENTS ══ */}
          {activeTab === "payments" && (
            <div>
              {payments.length === 0 ? (
                <div style={S.emptyState}><CreditCard size={40} color="#cbd5e1"/><p>No payment history.</p></div>
              ) : (
                <div style={S.card}>
                  {payments.map(p => (
                    <div key={p._id||p.id} style={S.bookingRow}>
                      <div style={S.bookingLeft}>
                        <div style={S.bookingVehicle}>{p.description||"Payment"}</div>
                        <div style={S.bookingDates}>{fmtDate(p.createdAt)}</div>
                        {p.esewaRefId && <div style={{ fontSize:11, color:"#64748b", marginTop:2 }}>eSewa Ref: {p.esewaRefId}</div>}
                        {p.adminNote  && <div style={{ fontSize:11, color:"#64748b", marginTop:4, fontStyle:"italic" }}>Admin: {p.adminNote}</div>}
                      </div>
                      <div style={S.bookingRight}>
                        <span style={{ ...S.statusBadge, ...statusColor(p.status) }}>{p.status}</span>
                        <span style={{ fontSize:18, fontWeight:800, color:"#0f172a" }}>₹{p.amount||0}</span>
                        <span style={{ fontSize:11, color:"#64748b" }}>🟢 eSewa</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ══ MESSAGES ══ */}
          {activeTab === "messages" && (
            <div style={{ height:"calc(100vh - 180px)", maxWidth:480 }}>
              <ChatPanel currentUser={user} onUnreadChange={setChatUnread}/>
            </div>
          )}

          {/* ══ PROFILE ══ */}
          {activeTab === "profile" && (
            <ProfileSection
              user={user}
              bookings={bookings}
              myOrders={myOrders}
              myListings={myListings}
              onUserUpdate={(updated) => setUser(updated)}
              showToast={showToast}
            />
          )}

        </main>
      </div>

      {/* ══ VEHICLE DETAIL MODAL ══ */}
      {detailVehicle && (
        <div style={S.modalOverlay} onClick={() => setDetailVehicle(null)}>
          <div style={S.modal} onClick={e => e.stopPropagation()}>
            <button style={S.modalClose} onClick={() => setDetailVehicle(null)}><X size={20}/></button>
            <div style={S.modalImg}>
              <img src={detailVehicle.image||""} alt={detailVehicle.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} onError={e => { e.target.style.display="none"; e.target.parentElement.style.background="#e2e8f0"; }}/>
              <div style={{ ...S.vehicleTypeBadge, top:14, left:14, right:"auto" }}>{detailVehicle.type}</div>
            </div>
            <div style={S.modalBody}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
                <h2 style={{ fontSize:22, fontWeight:800 }}>{detailVehicle.name}</h2>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:24, fontWeight:900, color:"#2563eb" }}>₹{detailVehicle.pricePerDay||0}</div>
                  <div style={{ fontSize:12, color:"#94a3b8" }}>per day</div>
                </div>
              </div>
              {detailVehicle.description && <p style={{ fontSize:14, color:"#475569", lineHeight:1.7, marginBottom:16 }}>{detailVehicle.description}</p>}
              <div style={S.modalDivider}/>
              <div style={{ fontWeight:700, fontSize:14, marginBottom:10 }}>Select Dates</div>
              <div style={{ display:"flex", gap:10, marginBottom:12 }}>
                <label style={{ flex:1 }}>
                  <div style={S.formLabel}>Start</div>
                  <input type="date" value={bookRange.start} min={new Date().toISOString().split("T")[0]}
                    onChange={e => { setBookRange(r => ({ ...r, start:e.target.value })); setAvail(null); }} style={S.formInput}/>
                </label>
                <label style={{ flex:1 }}>
                  <div style={S.formLabel}>End</div>
                  <input type="date" value={bookRange.end} min={bookRange.start||new Date().toISOString().split("T")[0]}
                    onChange={e => { setBookRange(r => ({ ...r, end:e.target.value })); setAvail(null); }} style={S.formInput}/>
                </label>
              </div>
              {bookRange.start && bookRange.end && (() => {
                const d = Math.max(1, Math.round((new Date(bookRange.end)-new Date(bookRange.start))/86400000));
                return <div style={S.priceEstimate}><span style={{ fontSize:13, color:"#64748b" }}>{d} day{d>1?"s":""} × ₹{detailVehicle.pricePerDay||0}</span><span style={{ fontWeight:800 }}>= ₹{d*(detailVehicle.pricePerDay||0)}</span></div>;
              })()}
              <div style={{ display:"flex", gap:10, alignItems:"center", marginBottom:16 }}>
                <button style={S.checkAvailBtn} onClick={checkAvailability} disabled={!bookRange.start||!bookRange.end||checkingAvail}>
                  {checkingAvail?"Checking…":"Check Availability"}
                </button>
                {avail===true  && <span style={S.availYes}>✓ Available</span>}
                {avail===false && <span style={S.availNo}>✗ Not available</span>}
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button style={{ ...S.modalConfirmBtn, opacity:(!avail||bookingLoading)?0.5:1 }} disabled={!avail||bookingLoading} onClick={createBooking}>
                  {bookingLoading?"Submitting…":"Submit Booking Request"}
                </button>
                <button style={S.modalCancelBtn} onClick={() => setDetailVehicle(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MARKETPLACE DETAIL MODAL ══ */}
      {marketDetail && (
        <div style={S.modalOverlay} onClick={() => setMarketDetail(null)}>
          <div style={{ ...S.modal, maxWidth:500 }} onClick={e => e.stopPropagation()}>
            <button style={S.modalClose} onClick={() => setMarketDetail(null)}><X size={20}/></button>
            <div style={S.modalImg}>
              <img src={marketDetail.image||""} alt={marketDetail.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} onError={e => { e.target.style.display="none"; e.target.parentElement.style.background="#e2e8f0"; }}/>
            </div>
            <div style={S.modalBody}>
              <h2 style={{ fontSize:20, fontWeight:800, marginBottom:4 }}>{marketDetail.name}{marketDetail.brand?` — ${marketDetail.brand}`:""}</h2>
              <div style={{ display:"flex", gap:10, marginBottom:12, flexWrap:"wrap" }}>
                {(marketDetail.listingType==="rent"||marketDetail.listingType==="both") && <span style={{ fontSize:16, fontWeight:800, color:"#2563eb" }}>₹{marketDetail.pricePerDay}<span style={{ fontSize:11, color:"#94a3b8" }}>/day</span></span>}
                {(marketDetail.listingType==="sell"||marketDetail.listingType==="both") && <span style={{ fontSize:16, fontWeight:800, color:"#7c3aed" }}>₹{marketDetail.salePrice?.toLocaleString()}</span>}
              </div>
              {marketDetail.description && <p style={{ fontSize:14, color:"#475569", lineHeight:1.7, marginBottom:16 }}>{marketDetail.description}</p>}
              <div style={{ background:"#f8fafc", borderRadius:10, padding:"12px 14px", marginBottom:16 }}>
                <div style={{ fontSize:11, fontWeight:700, color:"#94a3b8", marginBottom:4 }}>LISTED BY</div>
                <div style={{ fontWeight:700 }}>{marketDetail.owner?.name||marketDetail.ownerName}</div>
                {marketDetail.owner?.phone && <div style={{ fontSize:13, color:"#64748b" }}>📞 {marketDetail.owner.phone}</div>}
              </div>
              <button style={{ ...S.viewDetailsBtn, background:"linear-gradient(135deg,#7c3aed,#2563eb)", width:"100%", display:"block", textAlign:"center" }}
                onClick={() => { setMarketDetail(null); openOrderModal(marketDetail); }}>
                Request to {marketDetail.listingType==="sell"?"Buy":marketDetail.listingType==="rent"?"Rent":"Buy / Rent"} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ PLACE ORDER MODAL ══ */}
      {orderModal && (
        <div style={S.modalOverlay} onClick={() => setOrderModal(null)}>
          <div style={{ ...S.modal, maxWidth:500 }} onClick={e => e.stopPropagation()}>
            <button style={S.modalClose} onClick={() => setOrderModal(null)}><X size={20}/></button>
            <div style={{ padding:"22px" }}>
              <h3 style={{ fontSize:18, fontWeight:800, marginBottom:4 }}>Place an Order</h3>
              <p style={{ fontSize:13, color:"#64748b", marginBottom:18 }}>{orderModal.name}{orderModal.brand?` — ${orderModal.brand}`:""} · By {orderModal.owner?.name||orderModal.ownerName}</p>
              <form onSubmit={placeOrder}>
                {orderModal.listingType==="both" && (
                  <div style={{ marginBottom:16 }}>
                    <label style={S.formLabel}>Order Type</label>
                    <div style={{ display:"flex", gap:8 }}>
                      {[["rent","🔑 Rent"],["sell","💰 Buy"]].map(([v,l]) => (
                        <button key={v} type="button" onClick={() => setOrderForm(f => ({ ...f, orderType:v }))}
                          style={{ flex:1, padding:"10px", border:`2px solid ${orderForm.orderType===v?"#2563eb":"#e2e8f0"}`, borderRadius:9, background:orderForm.orderType===v?"#eff6ff":"white", fontSize:13, fontWeight:700, cursor:"pointer", color:orderForm.orderType===v?"#2563eb":"#64748b", fontFamily:"'Poppins',sans-serif" }}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {orderForm.orderType==="rent" && (
                  <div style={{ display:"flex", gap:10, marginBottom:16 }}>
                    <label style={{ flex:1 }}>
                      <div style={S.formLabel}>Start Date</div>
                      <input required type="date" value={orderForm.startDate} min={new Date().toISOString().split("T")[0]} onChange={e => setOrderForm(f => ({ ...f, startDate:e.target.value }))} style={S.formInput}/>
                    </label>
                    <label style={{ flex:1 }}>
                      <div style={S.formLabel}>End Date</div>
                      <input required type="date" value={orderForm.endDate} min={orderForm.startDate||new Date().toISOString().split("T")[0]} onChange={e => setOrderForm(f => ({ ...f, endDate:e.target.value }))} style={S.formInput}/>
                    </label>
                  </div>
                )}
                {orderForm.orderType==="rent" && orderForm.startDate && orderForm.endDate && (() => {
                  const d = Math.max(1, Math.round((new Date(orderForm.endDate)-new Date(orderForm.startDate))/86400000));
                  return <div style={{ ...S.priceEstimate, marginBottom:16 }}><span style={{ fontSize:13, color:"#64748b" }}>{d} day{d>1?"s":""} × ₹{orderModal.pricePerDay}</span><span style={{ fontWeight:800, fontSize:16 }}>= ₹{d*orderModal.pricePerDay}</span></div>;
                })()}
                {orderForm.orderType==="sell" && <div style={{ ...S.priceEstimate, marginBottom:16 }}><span style={{ fontSize:13, color:"#64748b" }}>Sale Price</span><span style={{ fontWeight:800, fontSize:20, color:"#7c3aed" }}>₹{orderModal.salePrice?.toLocaleString()}</span></div>}
                <div style={{ marginBottom:20 }}>
                  <label style={S.formLabel}>Note (optional)</label>
                  <textarea rows={2} placeholder="Any special request…" value={orderForm.buyerNote} onChange={e => setOrderForm(f => ({ ...f, buyerNote:e.target.value }))} style={{ ...S.formInput, resize:"vertical" }}/>
                </div>
                <div style={{ background:"#f0fdf4", border:"1px solid #bbf7d0", borderRadius:8, padding:"10px 14px", marginBottom:16, fontSize:12, color:"#166534", display:"flex", alignItems:"center", gap:8 }}>
                  <span style={{ fontSize:16 }}>🟢</span>
                  <span>Payment via <strong>eSewa</strong> — you'll be redirected after admin approval.</span>
                </div>
                <div style={{ display:"flex", gap:10 }}>
                  <button type="button" style={S.modalCancelBtn} onClick={() => setOrderModal(null)}>Cancel</button>
                  <button type="submit" style={{ ...S.modalConfirmBtn, opacity:placingOrder?0.5:1 }} disabled={placingOrder}>
                    {placingOrder?"Placing…":"Place Order"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ══ LIST VEHICLE MODAL ══ */}
      {showListingForm && (
        <div style={S.modalOverlay} onClick={() => setShowListingForm(false)}>
          <div style={{ ...S.modal, maxWidth:640 }} onClick={e => e.stopPropagation()}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"18px 22px", borderBottom:"1px solid #f1f5f9" }}>
              <h3 style={{ margin:0, fontSize:17, fontWeight:800 }}>{editingListing?"Edit Listing":"List My Vehicle"}</h3>
              <button onClick={() => setShowListingForm(false)} style={{ background:"#f1f5f9", border:"none", borderRadius:8, width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}><X size={18}/></button>
            </div>
            <form onSubmit={submitListing} style={{ padding:"20px 22px", maxHeight:"70vh", overflowY:"auto" }}>
              <div style={{ marginBottom:18 }}>
                <label style={S.formLabel}>Listing Type *</label>
                <div style={{ display:"flex", gap:8 }}>
                  {[["rent","🔑 For Rent"],["sell","💰 For Sale"],["both","🔑💰 Both"]].map(([v,l]) => (
                    <button key={v} type="button" onClick={() => setLf("listingType",v)}
                      style={{ flex:1, padding:"10px 6px", border:`2px solid ${lf.listingType===v?"#2563eb":"#e2e8f0"}`, borderRadius:9, background:lf.listingType===v?"#eff6ff":"white", fontSize:12, fontWeight:700, cursor:"pointer", color:lf.listingType===v?"#2563eb":"#64748b", fontFamily:"'Poppins',sans-serif" }}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:16 }}>
                <div style={{ gridColumn:"1/-1" }}><label style={S.formLabel}>Vehicle Name *</label><input required value={lf.name} onChange={e => setLf("name",e.target.value)} placeholder="e.g. Honda City 2020" style={S.formInput}/></div>
                <div><label style={S.formLabel}>Brand</label><input value={lf.brand} onChange={e => setLf("brand",e.target.value)} placeholder="e.g. Honda" style={S.formInput}/></div>
                <div><label style={S.formLabel}>Year</label><input type="number" value={lf.year} onChange={e => setLf("year",e.target.value)} style={S.formInput}/></div>
                <div><label style={S.formLabel}>Type</label><select value={lf.type} onChange={e => setLf("type",e.target.value)} style={S.formInput}>{["car","bike","scooter"].map(t=><option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}</select></div>
                <div><label style={S.formLabel}>Fuel</label><select value={lf.fuel} onChange={e => setLf("fuel",e.target.value)} style={S.formInput}>{["Petrol","Diesel","Electric","Hybrid","CNG"].map(f=><option key={f} value={f}>{f}</option>)}</select></div>
                <div><label style={S.formLabel}>Seats</label><input type="number" value={lf.seats} onChange={e => setLf("seats",e.target.value)} min={1} max={12} style={S.formInput}/></div>
                <div><label style={S.formLabel}>Mileage</label><input value={lf.mileage} onChange={e => setLf("mileage",e.target.value)} placeholder="e.g. 25,000 km" style={S.formInput}/></div>
                {(lf.listingType==="rent"||lf.listingType==="both") && <>
                  <div><label style={S.formLabel}>Price/Day (₹) *</label><input required type="number" value={lf.pricePerDay} onChange={e => setLf("pricePerDay",e.target.value)} placeholder="e.g. 1500" style={S.formInput}/></div>
                  <div><label style={S.formLabel}>Price/Hour (₹)</label><input type="number" value={lf.pricePerHour} onChange={e => setLf("pricePerHour",e.target.value)} placeholder="Optional" style={S.formInput}/></div>
                </>}
                {(lf.listingType==="sell"||lf.listingType==="both") && (
                  <div style={lf.listingType==="sell"?{ gridColumn:"1/-1" }:{}}>
                    <label style={S.formLabel}>Sale Price (₹) *</label>
                    <input required type="number" value={lf.salePrice} onChange={e => setLf("salePrice",e.target.value)} placeholder="e.g. 850000" style={S.formInput}/>
                  </div>
                )}
                <div style={{ gridColumn:"1/-1" }}><label style={S.formLabel}>Image URL</label><input value={lf.image} onChange={e => setLf("image",e.target.value)} placeholder="https://…" style={S.formInput}/>{lf.image&&<img src={lf.image} alt="preview" style={{ width:"100%",height:100,objectFit:"cover",borderRadius:8,marginTop:8 }} onError={e=>e.target.style.display="none"}/>}</div>
                <div style={{ gridColumn:"1/-1" }}><label style={S.formLabel}>Description</label><textarea rows={3} value={lf.description} onChange={e => setLf("description",e.target.value)} placeholder="Describe your vehicle…" style={{ ...S.formInput, resize:"vertical" }}/></div>
              </div>
              <div style={{ background:"#fef9c3", border:"1px solid #fde68a", borderRadius:8, padding:"10px 14px", marginBottom:16, fontSize:12, color:"#92400e" }}>
                ⏳ Admin will review before going live. You'll get a notification!
              </div>
              <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
                <button type="button" style={S.cancelEditBtn} onClick={() => setShowListingForm(false)}>Cancel</button>
                <button type="submit" style={S.saveBtn} disabled={savingListing}>
                  <PlusCircle size={14}/> {savingListing?"Submitting…":editingListing?"Update Listing":"Submit for Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ REVIEW MODAL ══ */}
      <ReviewModal modal={reviewModal} onClose={() => setReviewModal(null)} onDone={addReview}/>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        body { font-family:'Poppins',sans-serif; }
        ::-webkit-scrollbar { width:6px; }
        ::-webkit-scrollbar-thumb { background:#cbd5e1; border-radius:3px; }
        @keyframes spin { to { transform:rotate(360deg); } }
        @keyframes chatSpin { to { transform:rotate(360deg); } }
      `}</style>
    </div>
  );
}

function statusColor(s) {
  return ({
    pending:        { background:"#fef9c3", color:"#854d0e" },
    approved:       { background:"#dbeafe", color:"#1d4ed8" },
    proof_submitted:{ background:"#e0f2fe", color:"#0369a1" },
    paid:           { background:"#dcfce7", color:"#166534" },
    active:         { background:"#dcfce7", color:"#166634" },
    completed:      { background:"#f0fdf4", color:"#166534" },
    cancelled:      { background:"#fee2e2", color:"#991b1b" },
    refunded:       { background:"#fef9c3", color:"#854d0e" },
    failed:         { background:"#fee2e2", color:"#991b1b" },
  }[s] || { background:"#f1f5f9", color:"#475569" });
}

const CS = {
  panel:       { width:"100%", height:"100%", display:"flex", flexDirection:"column", background:"linear-gradient(160deg,#0d0020 0%,#150030 50%,#0a0018 100%)", fontFamily:"'Poppins',sans-serif", borderRadius:14, overflow:"hidden" },
  header:      { display:"flex", alignItems:"center", gap:10, padding:"12px 14px", background:"rgba(109,40,217,0.2)", borderBottom:"1px solid rgba(139,92,246,0.2)" },
  headerTitle: { fontSize:14, fontWeight:700, color:"#e9d5ff" },
  iconBtn:     { width:30, height:30, border:"none", borderRadius:8, background:"rgba(139,92,246,0.2)", color:"#a78bfa", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" },
  ava: (bg) => ({ width:32, height:32, borderRadius:"50%", background:bg, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontSize:13, fontWeight:700, flexShrink:0 }),
  body:        { flex:1, overflowY:"auto", scrollbarWidth:"none" },
  msgsArea:    { flex:1, overflowY:"auto", scrollbarWidth:"none" },
  center:      { display:"flex", alignItems:"center", justifyContent:"center", padding:40 },
  spin:        { width:24, height:24, border:"2px solid rgba(139,92,246,0.3)", borderTopColor:"#7c3aed", borderRadius:"50%", animation:"chatSpin 0.7s linear infinite" },
  empty:       { display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"32px 20px", gap:4 },
  startBtn:    { marginTop:10, display:"flex", alignItems:"center", gap:6, padding:"8px 14px", background:"linear-gradient(135deg,#7c3aed,#4f46e5)", color:"white", border:"none", borderRadius:20, fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" },
  chatRow: (u) => ({ width:"100%", display:"flex", alignItems:"center", gap:10, padding:"11px 14px", border:"none", background:u?"rgba(109,40,217,0.15)":"transparent", borderBottom:"1px solid rgba(139,92,246,0.08)", cursor:"pointer", textAlign:"left", fontFamily:"inherit" }),
  userRow:     { width:"100%", display:"flex", alignItems:"center", gap:10, padding:"11px 14px", border:"none", background:"transparent", borderBottom:"1px solid rgba(139,92,246,0.08)", cursor:"pointer", textAlign:"left", fontFamily:"inherit" },
  chatName: (b) => ({ fontSize:13, fontWeight:b?700:500, color:b?"#e9d5ff":"#c4b5fd", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }),
  chatTime:    { fontSize:10, color:"#6d28d9", whiteSpace:"nowrap" },
  chatPreview: { fontSize:12, color:"#7c3aed", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", flex:1 },
  unreadDot:   { background:"#7c3aed", color:"white", fontSize:10, fontWeight:800, padding:"1px 6px", borderRadius:20, minWidth:16, textAlign:"center", flexShrink:0 },
  roleTag: (a) => ({ fontSize:10, fontWeight:700, padding:"1px 6px", borderRadius:10, marginTop:2, display:"inline-block", background:a?"rgba(124,58,237,0.3)":"rgba(37,99,235,0.2)", color:a?"#c4b5fd":"#93c5fd" }),
  searchWrap:  { display:"flex", alignItems:"center", gap:8, margin:"10px", background:"rgba(109,40,217,0.15)", borderRadius:10, padding:"8px 12px", border:"1px solid rgba(139,92,246,0.2)" },
  searchInput: { flex:1, border:"none", outline:"none", background:"transparent", fontSize:13, color:"#e9d5ff", fontFamily:"Poppins,sans-serif" },
  dateDivider: { textAlign:"center", fontSize:11, color:"#6d28d9", padding:"6px 12px", background:"rgba(109,40,217,0.1)", borderRadius:20, margin:"8px auto", width:"fit-content" },
  inputArea:   { display:"flex", alignItems:"flex-end", gap:8, padding:"10px 12px", background:"rgba(0,0,0,0.3)", borderTop:"1px solid rgba(139,92,246,0.15)" },
  textInput:   { flex:1, background:"rgba(109,40,217,0.15)", border:"1px solid rgba(139,92,246,0.25)", borderRadius:10, padding:"9px 12px", fontSize:13, color:"#e9d5ff", outline:"none", resize:"none", fontFamily:"Poppins,sans-serif", lineHeight:1.5, maxHeight:90, overflowY:"auto", scrollbarWidth:"none" },
};

const S = {
  root:            { display:"flex", minHeight:"100vh", fontFamily:"'Poppins',sans-serif", background:"#f1f5f9" },
  sidebar:         { width:240, flexShrink:0, background:"linear-gradient(180deg,#0f172a 0%,#1e293b 100%)", display:"flex", flexDirection:"column", position:"fixed", top:0, left:0, bottom:0, zIndex:40, overflowY:"auto" },
  sidebarLogo:     { display:"flex", alignItems:"center", gap:10, padding:"22px 18px 14px" },
  sidebarLogoIcon: { background:"linear-gradient(135deg,#2563eb,#7c3aed)", padding:9, borderRadius:10, display:"flex" },
  sidebarLogoText: { fontSize:19, fontWeight:800, color:"white" },
  userChip:        { display:"flex", alignItems:"center", gap:10, padding:"10px 14px", margin:"0 10px 4px", background:"rgba(255,255,255,0.06)", borderRadius:10 },
  userAvatar:      { width:34, height:34, borderRadius:"50%", background:"linear-gradient(135deg,#2563eb,#7c3aed)", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:800, fontSize:14, flexShrink:0 },
  userName:        { fontSize:12, fontWeight:700, color:"white", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:130 },
  userEmail:       { fontSize:10, color:"rgba(255,255,255,0.4)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:130 },
  sidebarDivider:  { height:1, background:"rgba(255,255,255,0.07)", margin:"10px 12px" },
  navItem:         { display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 18px", border:"none", background:"transparent", color:"rgba(255,255,255,0.7)", fontSize:13, fontWeight:500, cursor:"pointer", textAlign:"left", borderLeft:"3px solid transparent", fontFamily:"'Poppins',sans-serif" },
  navItemActive:   { background:"rgba(99,102,241,0.15)", borderLeft:"3px solid #6366f1", color:"white", fontWeight:700 },
  badge:           { marginLeft:"auto", background:"#2563eb", color:"white", fontSize:11, fontWeight:700, padding:"2px 7px", borderRadius:20 },
  logoutBtn:       { display:"flex", alignItems:"center", gap:8, padding:"12px 18px 20px", border:"none", background:"transparent", color:"rgba(255,255,255,0.4)", fontSize:13, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  mainWrap:        { marginLeft:240, flex:1, display:"flex", flexDirection:"column", minHeight:"100vh" },
  topBar:          { background:"white", borderBottom:"1px solid #e2e8f0", padding:"16px 28px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:30 },
  topBarTitle:     { fontSize:20, fontWeight:800, color:"#0f172a" },
  topBarSub:       { fontSize:13, color:"#64748b", marginTop:2 },
  topBarAvatar:    { width:38, height:38, borderRadius:"50%", background:"linear-gradient(135deg,#2563eb,#7c3aed)", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:800, fontSize:16 },
  addListingBtn:   { display:"flex", alignItems:"center", gap:7, padding:"9px 16px", background:"linear-gradient(135deg,#059669,#0d9488)", color:"white", border:"none", borderRadius:9, fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  toast:           { position:"fixed", top:20, right:20, zIndex:200, display:"flex", alignItems:"center", gap:8, padding:"12px 20px", borderRadius:10, color:"white", fontWeight:600, fontSize:14, boxShadow:"0 8px 24px rgba(0,0,0,0.2)" },
  main:            { padding:"28px", flex:1 },
  infoBanner:      { display:"flex", alignItems:"center", gap:10, padding:"12px 16px", background:"#eff6ff", border:"1px solid #bfdbfe", borderRadius:10, marginBottom:20 },
  statsGrid:       { display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", gap:14, marginBottom:24 },
  statCard:        { background:"white", borderRadius:14, padding:"18px 16px", boxShadow:"0 2px 12px rgba(0,0,0,0.06)" },
  statIconWrap:    { width:40, height:40, borderRadius:10, display:"flex", alignItems:"center", justifyContent:"center", marginBottom:10 },
  statVal:         { fontSize:26, fontWeight:800, color:"#0f172a" },
  statLabel:       { fontSize:12, color:"#64748b", marginTop:2 },
  quickCard:       { background:"white", borderRadius:14, padding:"20px", boxShadow:"0 2px 12px rgba(0,0,0,0.06)", cursor:"pointer", border:"1px solid #f1f5f9", textAlign:"center", fontFamily:"'Poppins',sans-serif" },
  searchBar:       { display:"flex", gap:10, marginBottom:16, alignItems:"center", flexWrap:"wrap" },
  searchInputWrap: { flex:1, minWidth:220, display:"flex", alignItems:"center", gap:8, background:"white", border:"1px solid #e2e8f0", borderRadius:10, padding:"10px 14px" },
  searchInput:     { flex:1, border:"none", outline:"none", fontSize:14, color:"#0f172a", background:"transparent", fontFamily:"'Poppins',sans-serif" },
  clearBtn:        { background:"none", border:"none", cursor:"pointer", color:"#94a3b8", display:"flex" },
  filterBtn:       { display:"flex", alignItems:"center", gap:6, padding:"10px 16px", background:"white", border:"1px solid #e2e8f0", borderRadius:10, fontSize:14, fontWeight:600, cursor:"pointer", position:"relative", fontFamily:"'Poppins',sans-serif" },
  filterDot:       { width:7, height:7, borderRadius:"50%", background:"#2563eb" },
  filterDropdown:  { position:"absolute", top:"110%", right:0, background:"white", border:"1px solid #e2e8f0", borderRadius:12, padding:16, width:220, boxShadow:"0 8px 24px rgba(0,0,0,0.12)", zIndex:50 },
  filterSection:   { marginBottom:14 },
  filterLabel:     { fontSize:11, fontWeight:700, color:"#94a3b8", textTransform:"uppercase", letterSpacing:1, marginBottom:6 },
  filterOption:    { display:"block", width:"100%", textAlign:"left", padding:"7px 10px", border:"none", background:"transparent", fontSize:13, cursor:"pointer", borderRadius:6, color:"#374151", fontFamily:"'Poppins',sans-serif" },
  filterOptionActive:{ background:"#eff6ff", color:"#2563eb", fontWeight:700 },
  filterReset:     { display:"block", width:"100%", textAlign:"center", padding:"8px", marginTop:8, border:"1px solid #e2e8f0", borderRadius:8, background:"transparent", fontSize:13, cursor:"pointer", color:"#64748b", fontFamily:"'Poppins',sans-serif" },
  filterPill:      { padding:"7px 14px", border:"1px solid #e2e8f0", borderRadius:20, background:"white", fontSize:12, fontWeight:600, cursor:"pointer", color:"#475569", fontFamily:"'Poppins',sans-serif" },
  filterPillActive:{ background:"#6366f1", color:"white", borderColor:"#6366f1" },
  vehicleGrid:     { display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))", gap:16 },
  vehicleCard:     { background:"white", borderRadius:14, overflow:"hidden", boxShadow:"0 2px 12px rgba(0,0,0,0.06)", border:"1px solid #f1f5f9" },
  vehicleCardImg:  { height:160, background:"#e2e8f0", position:"relative", overflow:"hidden" },
  vehicleTypeBadge:{ position:"absolute", top:10, right:10, color:"white", fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20, textTransform:"capitalize" },
  vehicleCardBody: { padding:16 },
  vehicleCardName: { fontSize:15, fontWeight:800, color:"#0f172a", marginBottom:4 },
  vehicleCardPrice:{ fontSize:18, fontWeight:800, color:"#2563eb", marginBottom:6 },
  perDay:          { fontSize:12, color:"#94a3b8", fontWeight:400 },
  viewDetailsBtn:  { display:"block", width:"100%", padding:"9px", background:"linear-gradient(135deg,#2563eb,#7c3aed)", color:"white", border:"none", borderRadius:8, fontSize:13, fontWeight:700, cursor:"pointer", textAlign:"center", fontFamily:"'Poppins',sans-serif" },
  card:            { background:"white", borderRadius:14, padding:"8px 0", boxShadow:"0 2px 12px rgba(0,0,0,0.06)" },
  bookingRow:      { display:"flex", justifyContent:"space-between", alignItems:"flex-start", padding:"16px 20px", borderBottom:"1px solid #f1f5f9", gap:12 },
  bookingLeft:     { flex:1 },
  bookingVehicle:  { fontSize:15, fontWeight:700, color:"#0f172a" },
  bookingDates:    { fontSize:12, color:"#64748b", marginTop:2 },
  bookingAmount:   { fontSize:13, fontWeight:700, color:"#2563eb", marginTop:4 },
  bookingRight:    { display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8, flexShrink:0 },
  statusBadge:     { fontSize:12, fontWeight:700, padding:"4px 10px", borderRadius:20, textTransform:"capitalize", display:"inline-block" },
  cancelBtn:       { display:"flex", alignItems:"center", gap:5, background:"transparent", border:"1px solid #fecaca", color:"#dc2626", padding:"7px 12px", borderRadius:8, fontSize:12, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  reviewBtn:       { display:"flex", alignItems:"center", gap:5, background:"linear-gradient(135deg,#fef9c3,#fef3c7)", border:"1px solid #fde68a", color:"#92400e", padding:"7px 12px", borderRadius:8, fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  modalOverlay:    { position:"fixed", inset:0, background:"rgba(2,6,23,0.55)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:60, padding:16 },
  modal:           { width:"100%", maxWidth:560, background:"white", borderRadius:18, overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.25)", maxHeight:"90vh", overflowY:"auto", position:"relative" },
  modalClose:      { position:"absolute", top:12, right:12, width:36, height:36, borderRadius:"50%", background:"rgba(0,0,0,0.35)", border:"none", color:"white", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", zIndex:5 },
  modalImg:        { height:200, background:"#e2e8f0", position:"relative", overflow:"hidden" },
  modalBody:       { padding:"20px 22px" },
  modalDivider:    { height:1, background:"#f1f5f9", margin:"14px 0" },
  priceEstimate:   { display:"flex", justifyContent:"space-between", alignItems:"center", background:"#eff6ff", border:"1px solid #bfdbfe", borderRadius:8, padding:"10px 14px", marginBottom:12 },
  checkAvailBtn:   { padding:"10px 18px", background:"#0f172a", color:"white", border:"none", borderRadius:8, fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  availYes:        { color:"#059669", fontWeight:700, fontSize:13 },
  availNo:         { color:"#dc2626", fontWeight:700, fontSize:13 },
  modalConfirmBtn: { flex:1, padding:"12px", background:"linear-gradient(135deg,#2563eb,#7c3aed)", color:"white", border:"none", borderRadius:10, fontSize:14, fontWeight:800, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  modalCancelBtn:  { padding:"12px 20px", background:"transparent", border:"1px solid #e2e8f0", borderRadius:10, fontSize:14, cursor:"pointer", color:"#64748b", fontFamily:"'Poppins',sans-serif" },
  emptyState:      { textAlign:"center", padding:"60px 20px", color:"#94a3b8", display:"flex", flexDirection:"column", alignItems:"center", gap:12 },
  centerMsg:       { display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"100vh", color:"#64748b" },
  spinner:         { width:36, height:36, border:"3px solid #e2e8f0", borderTopColor:"#2563eb", borderRadius:"50%", animation:"spin 0.8s linear infinite" },
  formLabel:       { display:"block", fontSize:12, fontWeight:600, color:"#64748b", marginBottom:6, textTransform:"uppercase", letterSpacing:"0.5px" },
  formInput:       { width:"100%", padding:"10px 14px", border:"1px solid #e2e8f0", borderRadius:8, fontSize:13, outline:"none", color:"#0f172a", fontFamily:"'Poppins',sans-serif", background:"#fafafa" },
  saveBtn:         { display:"flex", alignItems:"center", gap:6, padding:"10px 20px", background:"linear-gradient(135deg,#2563eb,#7c3aed)", color:"white", border:"none", borderRadius:8, fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:"'Poppins',sans-serif" },
  cancelEditBtn:   { padding:"10px 20px", background:"transparent", border:"1px solid #e2e8f0", borderRadius:8, fontSize:14, cursor:"pointer", color:"#64748b", fontFamily:"'Poppins',sans-serif" },
};