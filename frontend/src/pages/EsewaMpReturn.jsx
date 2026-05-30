import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const API = "http://localhost:5000/api";

export default function EsewaMpReturn({ type }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState("Processing your payment...");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const data = params.get("data");

    if (type === "failure" || !data) {
      setStatus("Payment cancelled. Redirecting...");
      setTimeout(() => navigate("/dashboard?payment=cancelled&tab=my-orders"), 2000);
      return;
    }

    fetch(`${API}/marketplace-orders/esewa/success?data=${encodeURIComponent(data)}`, {
      headers: { "ngrok-skip-browser-warning": "true" },
    })
      .then(res => res.json())
      .then(json => {
        if (json.success) {
          setStatus("Payment successful! Redirecting...");
        } else {
          setStatus("Something went wrong. Redirecting...");
        }
        const url = new URL(json.redirectUrl);
        setTimeout(() => navigate(url.pathname + url.search), 2000);
      })
      .catch(() => {
        setStatus("Payment processed. Redirecting...");
        setTimeout(() => navigate("/dashboard?payment=success&tab=my-orders"), 2000);
      });
  }, []);

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "Poppins, sans-serif",
      background: "#f1f5f9",
    }}>
      <div style={{
        background: "white",
        borderRadius: 16,
        padding: "40px 48px",
        boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        textAlign: "center",
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>
          {type === "success" ? "✅" : "❌"}
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#0f172a", marginBottom: 8 }}>
          {type === "success" ? "Payment Successful!" : "Payment Failed"}
        </h2>
        <p style={{ color: "#64748b", fontSize: 14 }}>{status}</p>
        <div style={{
          width: 36, height: 36,
          border: "3px solid #e2e8f0",
          borderTopColor: "#2563eb",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
          margin: "16px auto 0",
        }}/>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}