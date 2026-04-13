import React, { useState, useEffect } from "react";
import axios from "axios";
import { FaTimes, FaPlus } from "react-icons/fa";

const StudentTicketOverlay = ({ isOpen, onClose }) => {
	const [tickets, setTickets] = useState([]);
	const [showForm, setShowForm] = useState(false);
	const [formData, setFormData] = useState({
		subject: "",
		description: "",
		type: "general",
	});
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		if (isOpen) fetchTickets();
	}, [isOpen]);

	const fetchTickets = async () => {
		try {
			setLoading(true);
			const res = await axios.get("http://localhost:5000/api/student/tickets", {
				headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
			});
			setTickets(res.data);
		} catch (err) {
			setError("Failed to fetch tickets.");
		} finally {
			setLoading(false);
		}
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		try {
			await axios.post("http://localhost:5000/api/student/tickets", formData, {
				headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
			});
			setShowForm(false);
			setFormData({ subject: "", description: "", type: "general" });
			fetchTickets();
		} catch (err) {
			setError("Failed to submit ticket.");
		}
	};

	if (!isOpen) return null;

	return (
		<div style={overlayStyle}>
			<div style={modalStyle}>
				<button onClick={onClose} style={closeBtnStyle}>
					<FaTimes />
				</button>
				<h2 style={{ marginBottom: "1rem", color: "#4b3c70" }}>My Tickets</h2>

				{error && (
					<div style={{ color: "red", marginBottom: "1rem" }}>{error}</div>
				)}

				{!showForm ? (
					<>
						<button onClick={() => setShowForm(true)} style={btnStyle}>
							<FaPlus style={{ marginRight: "0.5rem" }} /> Raise New Ticket
						</button>
						<div
							style={{
								marginTop: "1rem",
								maxHeight: "400px",
								overflowY: "auto",
							}}
						>
							{loading ? (
								<p>Loading...</p>
							) : tickets.length === 0 ? (
								<p>No tickets raised.</p>
							) : (
								tickets.map((t) => (
									<div key={t._id} style={ticketCardStyle}>
										<h4>
											{t.subject}{" "}
											<span style={badgeStyle(t.status)}>{t.status}</span>
										</h4>
										<p style={{ margin: "0.5rem 0", color: "#666" }}>
											{t.description}
										</p>
										<small>
											Type: {t.type} | Date:{" "}
											{new Date(t.createdAt).toLocaleDateString()}
										</small>
									</div>
								))
							)}
						</div>
					</>
				) : (
					<form
						onSubmit={handleSubmit}
						style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
					>
						<input
							required
							type="text"
							placeholder="Subject"
							value={formData.subject}
							onChange={(e) =>
								setFormData({ ...formData, subject: e.target.value })
							}
							style={inputStyle}
						/>
						<select
							value={formData.type}
							onChange={(e) =>
								setFormData({ ...formData, type: e.target.value })
							}
							style={inputStyle}
						>
							<option value="general">General Inquiry</option>
							<option value="evaluation">Evaluation Dispute</option>
						</select>
						<textarea
							required
							placeholder="Description"
							rows="4"
							value={formData.description}
							onChange={(e) =>
								setFormData({ ...formData, description: e.target.value })
							}
							style={inputStyle}
						></textarea>
						<div style={{ display: "flex", gap: "1rem" }}>
							<button type="submit" style={btnStyle}>
								Submit Ticket
							</button>
							<button
								type="button"
								onClick={() => setShowForm(false)}
								style={cancelBtnStyle}
							>
								Cancel
							</button>
						</div>
					</form>
				)}
			</div>
		</div>
	);
};

const overlayStyle = {
	position: "fixed",
	top: 0,
	left: 0,
	width: "100vw",
	height: "100vh",
	background: "rgba(0,0,0,0.5)",
	display: "flex",
	justifyContent: "center",
	alignItems: "center",
	zIndex: 1000,
};
const modalStyle = {
	background: "#fff",
	padding: "2rem",
	borderRadius: "12px",
	width: "90%",
	maxWidth: "500px",
	position: "relative",
};
const closeBtnStyle = {
	position: "absolute",
	top: "1rem",
	right: "1rem",
	background: "none",
	border: "none",
	cursor: "pointer",
	fontSize: "1.2rem",
	color: "#666",
};
const inputStyle = {
	padding: "0.8rem",
	borderRadius: "8px",
	border: "1px solid #ccc",
	width: "100%",
};
const btnStyle = {
	padding: "0.8rem 1.2rem",
	background: "#7c5fe6",
	color: "#fff",
	border: "none",
	borderRadius: "8px",
	cursor: "pointer",
	display: "flex",
	alignItems: "center",
};
const cancelBtnStyle = {
	padding: "0.8rem 1.2rem",
	background: "#f4f4f4",
	color: "#333",
	border: "none",
	borderRadius: "8px",
	cursor: "pointer",
};
const ticketCardStyle = {
	padding: "1rem",
	border: "1px solid #eee",
	borderRadius: "8px",
	marginBottom: "1rem",
};
const badgeStyle = (status) => ({
	padding: "0.2rem 0.5rem",
	borderRadius: "12px",
	fontSize: "0.8rem",
	color: "#fff",
	background:
		status === "open"
			? "#ff9800"
			: status === "resolved"
				? "#4caf50"
				: "#2196f3",
	marginLeft: "0.5rem",
});

export default StudentTicketOverlay;
