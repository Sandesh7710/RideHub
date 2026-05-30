import { useEffect, useState } from "react";
import { useNavigate }         from "react-router-dom";
import { Car }                 from "lucide-react";

export default function ProtectedRoute({ role, children }) {
  const navigate         = useNavigate();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { navigate("/login", { replace: true }); return; }

    fetch("http://localhost:5000/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error("unauthorized");
        return r.json();
      })
      .then((json) => {
        const userRole = (json.data ?? json).role || "user";

        if (role && userRole !== role) {
          // Kick to correct dashboard
          navigate(userRole === "admin" ? "/admin" : "/dashboard", { replace: true });
          return;
        }
        setReady(true);
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        navigate("/login", { replace: true });
      });
  }, [navigate, role]);

  if (!ready) return <Splash />;
  return children;
}

function Splash() {
  return (
    <div style={sp.root}>
      <div style={sp.card}>
        <div style={sp.logo}><Car size={28} color="white" /></div>
        <div style={sp.spinner} />
        <p style={sp.text}>Verifying access…</p>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}@keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  );
}

const sp = {
  root: { display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh", background:"#f1f5f9", fontFamily:"Poppins,sans-serif" },
  card: { display:"flex", flexDirection:"column", alignItems:"center", gap:16, padding:"48px 56px", background:"white", borderRadius:20, boxShadow:"0 8px 40px rgba(0,0,0,0.08)", animation:"fadeIn 0.4s ease" },
  logo: { width:56, height:56, borderRadius:16, background:"linear-gradient(135deg,#2563eb,#7c3aed)", display:"flex", alignItems:"center", justifyContent:"center" },
  spinner: { width:36, height:36, border:"3px solid #e2e8f0", borderTopColor:"#2563eb", borderRadius:"50%", animation:"spin 0.7s linear infinite" },
  text: { fontSize:14, color:"#64748b", margin:0 },
};