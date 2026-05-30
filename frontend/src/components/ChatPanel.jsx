import { useEffect, useState, useRef, useCallback } from "react";
import {
  MessageCircle, Send, X, Search, ChevronLeft,
  Circle, CheckCheck, Clock, Users, Plus, Shield, User as UserIcon,
} from "lucide-react";

const API = "http://localhost:5000/api";
const aH  = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });
const uw  = (j) => j?.data ?? j;

const fmtTime = (d) => {
  if (!d) return "";
  const date = new Date(d);
  const now  = new Date();
  const diff = now - date;
  if (diff < 60000)   return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000)return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

const fmtMsgTime = (d) => d ? new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";

// ─── Main Chat Panel Component ────────────────────────────────────────────────
export default function ChatPanel({ currentUser, onClose, initialChatId = null }) {
  const [chats,       setChats]      = useState([]);
  const [users,       setUsers]      = useState([]);
  const [activeChat,  setActiveChat] = useState(null);
  const [messages,    setMessages]   = useState([]);
  const [inputText,   setInputText]  = useState("");
  const [sending,     setSending]    = useState(false);
  const [loadingChats,setLoadingChats]=useState(true);
  const [loadingMsgs, setLoadingMsgs]=useState(false);
  const [view,        setView]       = useState("chats"); // "chats" | "new" | "messages"
  const [userSearch,  setUserSearch] = useState("");
  const [totalUnread, setTotalUnread]= useState(0);

  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);
  const pollRef        = useRef(null);

  // Scroll messages to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Load chat list
  const loadChats = useCallback(async () => {
    try {
      const r = await fetch(`${API}/chats`, { headers: aH() });
      if (!r.ok) return;
      const data = uw(await r.json());
      setChats(Array.isArray(data) ? data : []);
      setTotalUnread(data.reduce((s, c) => s + (c.unread || 0), 0));
    } catch {}
    finally { setLoadingChats(false); }
  }, []);

  // Load user list for new chat
  const loadUsers = useCallback(async () => {
    try {
      const r = await fetch(`${API}/chats/users`, { headers: aH() });
      if (!r.ok) return;
      const data = uw(await r.json());
      setUsers(Array.isArray(data) ? data : []);
    } catch {}
  }, []);

  // Load messages for active chat
  const loadMessages = useCallback(async (chatId) => {
    if (!chatId) return;
    setLoadingMsgs(true);
    try {
      const r = await fetch(`${API}/chats/${chatId}/messages`, { headers: aH() });
      if (!r.ok) return;
      const data = uw(await r.json());
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      // Mark as read
      fetch(`${API}/chats/${chatId}/read`, { method: "PATCH", headers: aH() }).catch(() => {});
      // Update unread in chat list
      setChats(prev => prev.map(c => c._id === chatId ? { ...c, unread: 0 } : c));
      setTotalUnread(prev => Math.max(0, prev - (chats.find(c => c._id === chatId)?.unread || 0)));
    } catch {}
    finally { setLoadingMsgs(false); }
  }, [chats]);

  useEffect(() => { loadChats(); loadUsers(); }, [loadChats]);

  // Open initial chat if provided
  useEffect(() => {
    if (initialChatId && chats.length > 0) {
      const chat = chats.find(c => c._id === initialChatId);
      if (chat) openChat(chat);
    }
  }, [initialChatId, chats]);

  // Poll for new messages when chat is open
  useEffect(() => {
    if (activeChat) {
      pollRef.current = setInterval(() => {
        loadMessages(activeChat._id);
        loadChats();
      }, 4000);
    } else {
      pollRef.current = setInterval(loadChats, 8000);
    }
    return () => clearInterval(pollRef.current);
  }, [activeChat, loadMessages, loadChats]);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);
  useEffect(() => { if (view === "messages") inputRef.current?.focus(); }, [view]);

  const openChat = async (chat) => {
    setActiveChat(chat);
    setView("messages");
    await loadMessages(chat._id);
  };

  const startNewChat = async (userId) => {
    try {
      const r = await fetch(`${API}/chats/start`, {
        method: "POST", headers: aH(), body: JSON.stringify({ userId }),
      });
      if (!r.ok) return;
      const chat = uw(await r.json());
      await loadChats();
      setActiveChat({
        _id:   chat._id,
        other: chat.participants.find(p => String(p._id) !== String(currentUser._id)),
      });
      setMessages([]);
      setView("messages");
    } catch {}
  };

  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!inputText.trim() || !activeChat || sending) return;
    setSending(true);
    const text = inputText.trim();
    setInputText("");

    // Optimistic UI
    const optimistic = {
      _id:       `opt-${Date.now()}`,
      sender:    { _id: currentUser._id, name: currentUser.name, role: currentUser.role },
      content:   text,
      createdAt: new Date().toISOString(),
      optimistic: true,
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const r = await fetch(`${API}/chats/${activeChat._id}/messages`, {
        method: "POST", headers: aH(), body: JSON.stringify({ content: text }),
      });
      if (!r.ok) throw new Error();
      const msg = uw(await r.json());
      setMessages(prev => prev.map(m => m._id === optimistic._id ? msg : m));
      setChats(prev => prev.map(c => c._id === activeChat._id
        ? { ...c, lastMessage: text, lastMessageAt: new Date() }
        : c
      ));
    } catch {
      setMessages(prev => prev.filter(m => m._id !== optimistic._id));
      setInputText(text);
    } finally { setSending(false); }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const otherUser = activeChat?.other;
  const isAdmin   = currentUser?.role === "admin";

  const filteredUsers = users.filter(u =>
    !userSearch || u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div style={S.panel}>
      {/* ── HEADER ── */}
      <div style={S.header}>
        {view !== "chats" && (
          <button style={S.backBtn} onClick={() => setView("chats")}>
            <ChevronLeft size={18} />
          </button>
        )}
        <div style={{ flex: 1 }}>
          {view === "chats" && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MessageCircle size={18} color="#a78bfa" />
              <span style={S.headerTitle}>Messages</span>
              {totalUnread > 0 && (
                <span style={S.unreadBadge}>{totalUnread}</span>
              )}
            </div>
          )}
          {view === "new" && (
            <span style={S.headerTitle}>
              {isAdmin ? "Message a User" : "Contact Support"}
            </span>
          )}
          {view === "messages" && otherUser && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={S.avatar(otherUser.role === "admin" ? "#7c3aed" : "#2563eb")}>
                {otherUser.role === "admin" ? <Shield size={14} color="white" /> : otherUser.name?.[0]?.toUpperCase()}
              </div>
              <div>
                <div style={S.headerName}>{otherUser.name}</div>
                <div style={S.headerRole}>{otherUser.role === "admin" ? "Admin" : "User"}</div>
              </div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {view === "chats" && (
            <button style={S.newChatBtn} onClick={() => { setView("new"); loadUsers(); }}>
              <Plus size={16} />
            </button>
          )}
          <button style={S.closeBtn} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ── CHAT LIST ── */}
      {view === "chats" && (
        <div style={S.body}>
          {loadingChats ? (
            <div style={S.center}><div style={S.spin} /></div>
          ) : chats.length === 0 ? (
            <div style={S.empty}>
              <MessageCircle size={36} color="#4c1d95" style={{ opacity: 0.4 }} />
              <p style={{ color: "#a78bfa", fontSize: 14, marginTop: 10 }}>No conversations yet</p>
              <button style={S.startBtn} onClick={() => { setView("new"); loadUsers(); }}>
                <Plus size={15} /> Start a conversation
              </button>
            </div>
          ) : (
            <div>
              {chats.map(chat => (
                <button key={chat._id} style={S.chatRow(chat.unread > 0)} onClick={() => openChat(chat)}>
                  <div style={S.avatar(chat.other?.role === "admin" ? "#7c3aed" : "#2563eb")}>
                    {chat.other?.role === "admin"
                      ? <Shield size={13} color="white" />
                      : chat.other?.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={S.chatName(chat.unread > 0)}>{chat.other?.name || "Unknown"}</span>
                      <span style={S.chatTime}>{fmtTime(chat.lastMessageAt)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 2 }}>
                      <span style={S.chatPreview}>{chat.lastMessage || "No messages yet"}</span>
                      {chat.unread > 0 && <span style={S.unreadDot}>{chat.unread}</span>}
                    </div>
                    <div style={S.roleTag(chat.other?.role === "admin")}>
                      {chat.other?.role === "admin" ? "Admin" : "User"}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── NEW CHAT ── */}
      {view === "new" && (
        <div style={S.body}>
          <div style={S.searchWrap}>
            <Search size={14} color="#7c3aed" />
            <input
              placeholder={isAdmin ? "Search users…" : "Search admins…"}
              value={userSearch}
              onChange={e => setUserSearch(e.target.value)}
              style={S.searchInput}
              autoFocus
            />
          </div>
          {filteredUsers.length === 0 ? (
            <div style={S.empty}>
              <Users size={30} color="#4c1d95" style={{ opacity: 0.4 }} />
              <p style={{ color: "#a78bfa", fontSize: 13, marginTop: 8 }}>No users found</p>
            </div>
          ) : filteredUsers.map(u => {
            const alreadyHasChat = chats.some(c => String(c.other?._id) === String(u._id));
            return (
              <button key={u._id} style={S.userRow} onClick={() => startNewChat(u._id)}>
                <div style={S.avatar(u.role === "admin" ? "#7c3aed" : "#2563eb")}>
                  {u.role === "admin" ? <Shield size={13} color="white" /> : u.name?.[0]?.toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={S.chatName(false)}>{u.name}</div>
                  <div style={{ fontSize: 11, color: "#6d28d9", opacity: 0.7 }}>{u.email}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                  <span style={S.roleTag(u.role === "admin")}>{u.role === "admin" ? "Admin" : "User"}</span>
                  {alreadyHasChat && <span style={{ fontSize: 10, color: "#7c3aed" }}>Existing</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* ── MESSAGES VIEW ── */}
      {view === "messages" && (
        <>
          <div style={S.messagesArea}>
            {loadingMsgs ? (
              <div style={S.center}><div style={S.spin} /></div>
            ) : messages.length === 0 ? (
              <div style={S.empty}>
                <MessageCircle size={30} color="#4c1d95" style={{ opacity: 0.3 }} />
                <p style={{ color: "#7c3aed", fontSize: 13, marginTop: 8 }}>
                  Say hello to {otherUser?.name}!
                </p>
              </div>
            ) : (
              <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 4 }}>
                {messages.map((msg, i) => {
                  const isMe    = String(msg.sender?._id || msg.sender) === String(currentUser._id);
                  const prevMsg = messages[i - 1];
                  const sameDay = prevMsg && new Date(prevMsg.createdAt).toDateString() === new Date(msg.createdAt).toDateString();
                  const showDate = !sameDay;
                  return (
                    <div key={msg._id || i}>
                      {showDate && (
                        <div style={S.dateDivider}>
                          {new Date(msg.createdAt).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                        </div>
                      )}
                      <div style={S.msgRow(isMe)}>
                        {!isMe && (
                          <div style={{ ...S.avatar("#2563eb"), width: 26, height: 26, fontSize: 11, flexShrink: 0 }}>
                            {msg.sender?.role === "admin" ? <Shield size={11} color="white" /> : msg.sender?.name?.[0]?.toUpperCase()}
                          </div>
                        )}
                        <div style={S.bubble(isMe, msg.optimistic)}>
                          <div style={{ fontSize: 13, lineHeight: 1.5, wordBreak: "break-word" }}>{msg.content}</div>
                          <div style={S.msgMeta}>
                            <span>{fmtMsgTime(msg.createdAt)}</span>
                            {isMe && (
                              msg.optimistic
                                ? <Clock size={11} style={{ opacity: 0.5 }} />
                                : <CheckCheck size={11} style={{ opacity: 0.7 }} />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input */}
          <div style={S.inputArea}>
            <textarea
              ref={inputRef}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${otherUser?.name || ""}…`}
              rows={1}
              style={S.textInput}
            />
            <button
              style={S.sendBtn(!!inputText.trim() && !sending)}
              disabled={!inputText.trim() || sending}
              onClick={sendMessage}
            >
              <Send size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Floating Chat Button ─────────────────────────────────────────────────────
export function ChatButton({ currentUser }) {
  const [open,       setOpen]       = useState(false);
  const [unreadCount,setUnreadCount]= useState(0);

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const r = await fetch(`${API}/chats`, { headers: aH() });
        if (!r.ok) return;
        const data = uw(await r.json());
        const total = (Array.isArray(data) ? data : []).reduce((s, c) => s + (c.unread || 0), 0);
        setUnreadCount(total);
      } catch {}
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      {open && (
        <div style={S.floatingPanel}>
          <ChatPanel currentUser={currentUser} onClose={() => setOpen(false)} />
        </div>
      )}
      <button style={S.floatingBtn} onClick={() => setOpen(o => !o)}>
        {open ? <X size={22} color="white" /> : <MessageCircle size={22} color="white" />}
        {!open && unreadCount > 0 && (
          <span style={S.floatingBadge}>{unreadCount > 9 ? "9+" : unreadCount}</span>
        )}
      </button>
    </>
  );
}

// ─── Inline Chat Panel (for sidebar tab use) ──────────────────────────────────
export function InlineChatPanel({ currentUser }) {
  return (
    <div style={{ height: "calc(100vh - 80px)", display: "flex", flexDirection: "column" }}>
      <ChatPanel currentUser={currentUser} onClose={() => {}} />
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const S = {
  panel: {
    width: "100%", height: "100%", display: "flex", flexDirection: "column",
    background: "linear-gradient(160deg, #0d0020 0%, #150030 50%, #0a0018 100%)",
    fontFamily: "'Poppins', sans-serif", borderRadius: 16, overflow: "hidden",
    boxShadow: "0 24px 64px rgba(109,40,217,0.3), inset 0 1px 0 rgba(255,255,255,0.05)",
  },
  header: {
    display: "flex", alignItems: "center", gap: 10, padding: "14px 16px",
    background: "rgba(109,40,217,0.2)", borderBottom: "1px solid rgba(139,92,246,0.2)",
    backdropFilter: "blur(10px)",
  },
  headerTitle: { fontSize: 15, fontWeight: 700, color: "#e9d5ff" },
  headerName:  { fontSize: 14, fontWeight: 700, color: "#e9d5ff" },
  headerRole:  { fontSize: 11, color: "#a78bfa", marginTop: -2 },
  backBtn: {
    width: 32, height: 32, border: "none", borderRadius: 8, background: "rgba(139,92,246,0.2)",
    color: "#a78bfa", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
  },
  closeBtn: {
    width: 32, height: 32, border: "none", borderRadius: 8, background: "rgba(255,255,255,0.05)",
    color: "#7c3aed", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
  },
  newChatBtn: {
    width: 32, height: 32, border: "none", borderRadius: 8,
    background: "linear-gradient(135deg, #7c3aed, #4f46e5)",
    color: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
  },
  body: { flex: 1, overflowY: "auto", scrollbarWidth: "none" },
  messagesArea: { flex: 1, overflowY: "auto", scrollbarWidth: "none" },
  center: { display: "flex", alignItems: "center", justifyContent: "center", padding: 40 },
  spin: {
    width: 28, height: 28, border: "2px solid rgba(139,92,246,0.3)",
    borderTopColor: "#7c3aed", borderRadius: "50%", animation: "chatSpin 0.7s linear infinite",
  },
  empty: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 20px", gap: 4 },
  startBtn: {
    marginTop: 12, display: "flex", alignItems: "center", gap: 6, padding: "9px 16px",
    background: "linear-gradient(135deg, #7c3aed, #4f46e5)", color: "white", border: "none",
    borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
  },
  chatRow: (unread) => ({
    width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
    border: "none", background: unread ? "rgba(109,40,217,0.15)" : "transparent",
    borderBottom: "1px solid rgba(139,92,246,0.08)", cursor: "pointer", textAlign: "left",
    transition: "background 0.15s", fontFamily: "inherit",
  }),
  userRow: {
    width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
    border: "none", background: "transparent",
    borderBottom: "1px solid rgba(139,92,246,0.08)", cursor: "pointer", textAlign: "left",
    transition: "background 0.15s", fontFamily: "inherit",
  },
  avatar: (bg) => ({
    width: 36, height: 36, borderRadius: "50%", background: bg, display: "flex",
    alignItems: "center", justifyContent: "center", color: "white", fontSize: 14,
    fontWeight: 700, flexShrink: 0, boxShadow: `0 0 0 2px ${bg}40`,
  }),
  chatName: (bold) => ({ fontSize: 13, fontWeight: bold ? 700 : 500, color: bold ? "#e9d5ff" : "#c4b5fd", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }),
  chatTime:    { fontSize: 10, color: "#6d28d9", whiteSpace: "nowrap" },
  chatPreview: { fontSize: 12, color: "#7c3aed", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 },
  unreadDot:   { background: "#7c3aed", color: "white", fontSize: 10, fontWeight: 800, padding: "2px 6px", borderRadius: 20, minWidth: 18, textAlign: "center", flexShrink: 0 },
  unreadBadge: { background: "#7c3aed", color: "white", fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 20, marginLeft: 4 },
  roleTag: (isAdmin) => ({
    fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 10, marginTop: 3,
    display: "inline-block",
    background: isAdmin ? "rgba(124,58,237,0.3)" : "rgba(37,99,235,0.2)",
    color: isAdmin ? "#c4b5fd" : "#93c5fd",
  }),
  searchWrap: {
    display: "flex", alignItems: "center", gap: 8, margin: "12px",
    background: "rgba(109,40,217,0.15)", borderRadius: 10, padding: "9px 12px",
    border: "1px solid rgba(139,92,246,0.2)",
  },
  searchInput: {
    flex: 1, border: "none", outline: "none", background: "transparent",
    fontSize: 13, color: "#e9d5ff", fontFamily: "Poppins,sans-serif",
  },
  msgRow: (isMe) => ({
    display: "flex", justifyContent: isMe ? "flex-end" : "flex-start",
    alignItems: "flex-end", gap: 7, marginBottom: 2,
  }),
  bubble: (isMe, optimistic) => ({
    maxWidth: "72%", padding: "9px 13px", borderRadius: isMe ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
    background: isMe
      ? "linear-gradient(135deg, #7c3aed, #4f46e5)"
      : "rgba(109,40,217,0.2)",
    color: isMe ? "white" : "#e9d5ff",
    border: isMe ? "none" : "1px solid rgba(139,92,246,0.2)",
    opacity: optimistic ? 0.7 : 1,
    boxShadow: isMe ? "0 4px 12px rgba(124,58,237,0.3)" : "none",
  }),
  msgMeta: {
    display: "flex", alignItems: "center", gap: 4, marginTop: 4,
    fontSize: 10, opacity: 0.6, justifyContent: "flex-end",
  },
  dateDivider: {
    textAlign: "center", fontSize: 11, color: "#6d28d9", padding: "10px 0",
    background: "rgba(109,40,217,0.1)", borderRadius: 20, margin: "8px auto",
    width: "fit-content", paddingLeft: 12, paddingRight: 12,
  },
  inputArea: {
    display: "flex", alignItems: "flex-end", gap: 8, padding: "12px 14px",
    background: "rgba(0,0,0,0.3)", borderTop: "1px solid rgba(139,92,246,0.15)",
  },
  textInput: {
    flex: 1, background: "rgba(109,40,217,0.15)", border: "1px solid rgba(139,92,246,0.25)",
    borderRadius: 12, padding: "10px 14px", fontSize: 13, color: "#e9d5ff",
    outline: "none", resize: "none", fontFamily: "Poppins,sans-serif",
    lineHeight: 1.5, maxHeight: 100, overflowY: "auto", scrollbarWidth: "none",
  },
  sendBtn: (active) => ({
    width: 38, height: 38, borderRadius: 10, border: "none", flexShrink: 0,
    background: active ? "linear-gradient(135deg, #7c3aed, #4f46e5)" : "rgba(109,40,217,0.15)",
    color: active ? "white" : "#4c1d95", cursor: active ? "pointer" : "not-allowed",
    display: "flex", alignItems: "center", justifyContent: "center",
    transition: "all 0.15s", boxShadow: active ? "0 4px 12px rgba(124,58,237,0.4)" : "none",
  }),
  floatingPanel: {
    position: "fixed", bottom: 88, right: 24, width: 360, height: 520, zIndex: 1000,
    borderRadius: 16, overflow: "hidden",
    boxShadow: "0 24px 64px rgba(109,40,217,0.5), 0 0 0 1px rgba(139,92,246,0.3)",
    animation: "chatPop 0.2s ease",
  },
  floatingBtn: {
    position: "fixed", bottom: 24, right: 24, width: 54, height: 54, borderRadius: "50%",
    border: "none", background: "linear-gradient(135deg, #7c3aed, #4f46e5)", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1001,
    boxShadow: "0 8px 24px rgba(124,58,237,0.5), 0 0 0 3px rgba(139,92,246,0.2)",
    transition: "transform 0.15s, box-shadow 0.15s",
  },
  floatingBadge: {
    position: "absolute", top: -4, right: -4, background: "#ef4444",
    color: "white", fontSize: 10, fontWeight: 800, padding: "2px 5px",
    borderRadius: 20, minWidth: 18, textAlign: "center",
  },
};

// ─── Global styles (inject as <style> tag) ────────────────────────────────────
export const chatGlobalStyles = (
  <style>{`
    @keyframes chatSpin { to { transform: rotate(360deg); } }
    @keyframes chatPop { from { opacity: 0; transform: scale(0.9) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
    .chat-panel-body::-webkit-scrollbar { display: none; }
  `}</style>
);