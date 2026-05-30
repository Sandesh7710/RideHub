import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { vehiclesAPI, handleAPIError } from '../services/apiClient';

const Vehicles = () => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchVehicles = async () => {
      setLoading(true);
      try {
        const result = await vehiclesAPI.getAllVehicles();
        
        if (result.success) {
          setVehicles(result.data);
          setError("");
        } else {
          setError(result.error || "Failed to load vehicles");
        }
      } catch (err) {
        setError(handleAPIError(err));
      } finally {
        setLoading(false);
      }
    };

    fetchVehicles();
  }, []);

  if (loading) {
    return <div style={{ padding: "30px", textAlign: "center" }}>Loading vehicles...</div>;
  }

  if (error) {
    return (
      <div style={{ padding: "30px", color: "red", textAlign: "center" }}>
        {error}
      </div>
    );
  }

  return (
    <div style={{ padding: "30px" }}>
      <h2>Available Vehicles</h2>

      {vehicles.length === 0 ? (
        <p>No vehicles available</p>
      ) : (
        vehicles.map((v) => (
          <Link
            key={v._id || v.id}
            to={`/vehicles/${v._id || v.id}`}
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <div
              style={{
                border: "1px solid #ddd",
                padding: "15px",
                marginBottom: "15px",
                borderRadius: "10px",
                display: "flex",
                gap: "16px",
                alignItems: "center",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.1)";
                e.currentTarget.style.transform = "translateY(-2px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              <img
                src={v.image}
                width="120"
                alt={v.name}
                style={{ borderRadius: "8px", objectFit: "cover", height: "80px" }}
              />
              <div>
                <h3>{v.name}</h3>
                <p>Type: {v.type}</p>
                <p>₹ {v.pricePerHour} / hour</p>
                <button
                  style={{
                    padding: "8px 16px",
                    background: "#2563eb",
                    color: "white",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    fontWeight: "600",
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                  }}
                >
                  View Details
                </button>
              </div>
            </div>
          </Link>
        ))
      )}
    </div>
  );
};

export default Vehicles;

