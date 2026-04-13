import mongoose from "mongoose";

const TicketSchema = new mongoose.Schema({
	evaluation: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "PeerEvaluation",
		required: false,
	},
	evaluatedBy: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "User",
		required: false,
	},
	raisedBy: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "User",
		required: true,
	},
	subject: { type: String, default: "Evaluation Dispute" },
	description: {
		type: String,
		default: "Student requested review of peer grading.",
	},
	someOtherParameter: { type: String, default: "Hello world", required: false },
	type: {
		type: String,
		enum: ["general", "evaluation"],
		default: "evaluation",
	},
	status: {
		type: String,
		enum: ["open", "in-progress", "resolved"],
		default: "open",
	},
	createdAt: { type: Date, default: Date.now },
});

export const Ticket = mongoose.model("Ticket", TicketSchema);
