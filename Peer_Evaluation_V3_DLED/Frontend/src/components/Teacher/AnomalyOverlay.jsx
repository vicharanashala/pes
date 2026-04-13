import React, { useState, useEffect } from "react";
import axios from "axios";
import { FaTimes, FaExclamationTriangle, FaSearch } from "react-icons/fa";

const AnomalyOverlay = ({ isOpen, onClose, examId, examName }) => {
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState({ classMean: 0, stdDev: 0 });
  const [runLoading, setRunLoading] = useState(false);

  useEffect(() => {
    if (isOpen && examId) {
      fetchAnomalies();
    }
  }, [isOpen, examId]);

  const fetchAnomalies = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axios.get(`http://localhost:5000/api/teacher/anomalies/${examId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      // Extract stats from the first anomaly record if it exists
      if (res.data.length > 0) {
        setStats({
          classMean: res.data[0].classMean,
          stdDev: res.data[0].standardDeviation
        });
      }
      setAnomalies(res.data);
    } catch (err) {
      setError("Failed to fetch anomalies.");
    } finally {
      setLoading(false);
    }
  };

  const handleRunDetection = async () => {
    try {
      setRunLoading(true);
      setError("");
      const res = await axios.post(`http://localhost:5000/api/teacher/anomaly-detection/${examId}`, {}, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setStats({ classMean: res.data.classMean, stdDev: res.data.stdDev });
      setAnomalies(res.data.anomalies.map(a => ({
        ...a,
        averageScore: (res.data.classMean + (a.zScore * res.data.stdDev))
      }))); // Map API response for immediate showing
      fetchAnomalies(); // Re-fetch to get DB records
    } catch (err) {
      setError("Failed to run anomaly detection.");
    } finally {
      setRunLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <button onClick={onClose} style={closeBtnStyle}><FaTimes /></button>
        <h2 style={{ marginBottom: "0.5rem", color: "#4b3c70", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <FaExclamationTriangle color="#f50057" /> Anomaly Detection
        </h2>
        <p style={{ color: "#666", marginBottom: "1rem" }}>Exam: <strong>{examName}</strong></p>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", padding: "1rem", background: "#f8f9fa", borderRadius: "8px" }}>
          <div>
            <div style={{ fontSize: "0.9rem", color: "#666" }}>Class Mean: <strong>{stats.classMean.toFixed(2)}</strong></div>
            <div style={{ fontSize: "0.9rem", color: "#666" }}>Standard Deviation: <strong>{stats.stdDev.toFixed(2)}</strong></div>
          </div>
          <button onClick={handleRunDetection} disabled={runLoading} style={runBtnStyle}>
            {runLoading ? "Scanning..." : <><FaSearch style={{ marginRight: '0.4rem' }}/> Scan for Anomalies</>}
          </button>
        </div>

        {error && <div style={{ color: "red", marginBottom: "1rem" }}>{error}</div>}

        <div style={{ maxHeight: "350px", overflowY: "auto" }}>
          {loading ? <p>Loading reports...</p> : anomalies.length === 0 ? <p style={{ color: "#4caf50", textAlign: "center", padding: "2rem" }}>No anomalies detected so far!</p> : (
            anomalies.map((a, i) => (
              <div key={i} style={anomalyCardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <h4 style={{ margin: 0, color: "#333" }}>{a.student?.name || "Student"}</h4>
                  <span style={badgeStyle(a.severity)}>{a.severity.toUpperCase()} Z-SCORE</span>
                </div>
                <div style={{ marginTop: "0.5rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", fontSize: "0.9rem", color: "#555" }}>
                  <div>Avg Score: <strong>{a.averageScore?.toFixed(2)}</strong></div>
                  <div>Z-Score: <strong>{a.zScore?.toFixed(2)}</strong></div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const overlayStyle = { position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1200 };
const modalStyle = { background: "#fff", padding: "2rem", borderRadius: "12px", width: "90%", maxWidth: "600px", position: "relative", boxShadow: "0 4px 20px rgba(0,0,0,0.15)" };
const closeBtnStyle = { position: "absolute", top: "1rem", right: "1rem", background: "none", border: "none", cursor: "pointer", fontSize: "1.2rem", color: "#666" };
const runBtnStyle = { padding: "0.6rem 1.2rem", background: "#f50057", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", display: "flex", alignItems: "center", fontWeight: "bold" };
const anomalyCardStyle = { padding: "1rem", border: "1px solid #ffeeba", background: "#fffdf5", borderRadius: "8px", marginBottom: "1rem" };
const badgeStyle = (severity) => ({ padding: "0.2rem 0.6rem", borderRadius: "12px", fontSize: "0.75rem", fontWeight: "bold", color: "#fff", background: severity === 'high' ? '#e91e63' : '#ff9800' });

export default AnomalyOverlay;
