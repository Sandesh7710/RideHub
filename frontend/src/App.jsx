import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute  from "./components/ProtectedRoute";
import Landing         from "./pages/Landing";
import Login           from "./pages/Login";
import Signup          from "./pages/Signup";
import ForgotPassword  from "./pages/ForgotPassword";
import Dashboard       from "./pages/Dashboard";
import Admin           from "./pages/Admin";
import LicenseGate     from "./pages/LicenseGate";
import EsewaReturn     from "./pages/EsewaReturn";
import EsewaMpReturn   from "./pages/EsewaMpReturn";

function App() {
  return (
    <Router>
      <Routes>
        {/* ── Public ── */}
        <Route path="/"                element={<Landing />} />
        <Route path="/login"           element={<Login />} />
        <Route path="/signup"          element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* ── eSewa return pages ── */}
        <Route path="/esewa/success"    element={<EsewaReturn type="success" />} />
        <Route path="/esewa/failure"    element={<EsewaReturn type="failure" />} />
        <Route path="/esewa/mp-success" element={<EsewaMpReturn type="success" />} />
        <Route path="/esewa/mp-failure" element={<EsewaMpReturn type="failure" />} />

        {/* ── License gate ── */}
        <Route
          path="/license"
          element={
            <ProtectedRoute role="user">
              <LicenseGate />
            </ProtectedRoute>
          }
        />

        {/* ── User dashboard ── */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute role="user">
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* ── Admin panel ── */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <Admin />
            </ProtectedRoute>
          }
        />

        {/* ── Catch-all ── */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;