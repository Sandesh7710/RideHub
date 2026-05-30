import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { vehiclesAPI, handleAPIError } from '../services/apiClient';

const VehicleDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchVehicle = async () => {
      setLoading(true);
      try {
        const result = await vehiclesAPI.getVehicleById(id);
        
        if (result.success) {
          setVehicle(result.data);
          setError("");
        } else {
          setError("Vehicle not found");
        }
      } catch (err) {
        setError(handleAPIError(err));
      } finally {
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [id]);

  if (loading) {
    return <div style={{ padding: 30, textAlign: "center" }}>Loading vehicle details...</div>;
  }

  if (error || !vehicle) {
    return (
      <div style={{ padding: 30 }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            marginBottom: 20,
            padding: "8px 16px",
            background: "none",
            border: "none",
            color: "#2563eb",
            cursor: "pointer",
            fontSize: "16px",
          }}
        >
          ← Back
        </button>
        <div style={{ color: "red" }}>{error || "Vehicle not found"}</div>
      </div>
    );
  }

  return (
    <div style={{ padding: 30 }}>
      <button
        onClick={() => navigate(-1)}
        style={{
          marginBottom: 20,
          padding: "8px 16px",
          background: "none",
          border: "none",
          color: "#2563eb",
          cursor: "pointer",
          fontSize: "16px",
        }}
      >
        ← Back
      </button>
      <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
        <img
          src={vehicle.image}
          alt={vehicle.name}
          style={{
            width: 320,
            height: 240,
            borderRadius: 8,
            objectFit: "cover",
          }}
        />
        <div>
          <h2>{vehicle.name}</h2>
          <p>
            <strong>Type:</strong> {vehicle.type}
          </p>
          <p>
            <strong>Price:</strong> ₹ {vehicle.pricePerHour} / hour
          </p>
          <p>
            A premium {vehicle.type.toLowerCase()} for your next adventure. Book now to reserve this vehicle and experience quality service.
          </p>
          <button
            onClick={() => navigate("/dashboard")}
            style={{
              padding: "0.75rem 1.25rem",
              background: "linear-gradient(135deg, #2563eb, #7c3aed)",
              color: "white",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            Go to Dashboard to Book
          </button>
        </div>
      </div>
    </div>
  );
};

export default VehicleDetail;