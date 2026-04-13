import React, { useState, useEffect } from "react";
import axios from "axios";
import { FaTimes, FaCheck, FaExclamationCircle } from "react-icons/fa";

const TeacherTicketOverlay = ({ isOpen, onClose }) => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) fetchTickets();
  }, [isOpen]);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const res = await axios.get("http://localhost:5000/api/teacher/tickets", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setTickets(res.data);
    } catch (err) {
      setError("Failed to fetch tickets.");
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (ticketId, status) => {
    try {
      await axios.put(`http://localhost:5000/api/teacher/tickets/${ticketId}/status`, { status }, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      fetchTickets();
    } catch (err) {
      setError("Failed to update status.");
    }
  };

  if (!isOpen) return null;

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <button onClick={onClose} style={closeBtnStyle}><FaTimes /></button>
        <h2 style={{ marginBottom: "1rem", color: "#4b3c70" }}>Student Tickets</h2>

        {error && <div style={{ color: "red", marginBottom: "1rem" }}>{error}</div>}

        <div style={{ maxHeight: "400px", overflowY: "auto" }}>
          {loading ? <p>Loading...</p> : tickets.length === 0 ? <p>No tickets to review.</p> : (
            tickets.map(t => (
              <div key={t._id} style={ticketCardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <h4>{t.subject} <span style={badgeStyle(t.status)}>{t.status}</span></h4>
                  <div>
                    {t.status !== 'resolved' && (
                      <button onClick={() => updateStatus(t._id, 'resolved')} style={resolveBtnStyle}>
                         Resolve
                      </button>
                    )}
                  </div>
                </div>
                <p style={{ margin: "0.5rem 0", color: "#666" }}>{t.description}</p>
                <small>By: {t.raisedBy?.name} | Type: {t.type} | Date: {new Date(t.createdAt).toLocaleDateString()}</small>
                {t.evaluation && <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#888' }}>Related Exam: {t.evaluation.exam?.name}</div>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const overlayStyle = { position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 };
const modalStyle = { background: "#fff", padding: "2rem", borderRadius: "12px", width: "90%", maxWidth: "600px", position: "relative" };
const closeBtnStyle = { position: "absolute", top: "1rem", right: "1rem", background: "none", border: "none", cursor: "pointer", fontSize: "1.2rem", color: "#666" };
const ticketCardStyle = { padding: "1rem", border: "1px solid #eee", borderRadius: "8px", marginBottom: "1rem" };
const badgeStyle = (status) => ({ padding: "0.2rem 0.5rem", borderRadius: "12px", fontSize: "0.8rem", color: "#fff", background: status === 'open' ? '#ff9800' : status === 'resolved' ? '#4caf50' : '#2196f3', marginLeft: "0.5rem" });
const resolveBtnStyle = { background: "#4caf50", color: "white", border: "none", padding: "0.3rem 0.6rem", borderRadius: "4px", cursor: "pointer" };

export default TeacherTicketOverlay;
