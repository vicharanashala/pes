import mongoose from "mongoose";

const AnomalyRepSchema = new mongoose.Schema({
	exam: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "Examination",
		required: true,
	},
	student: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "User",
		required: true,
	},
	averageScore: {
		type: Number,
		required: true,
	},
	classMean: {
		type: Number,
		required: true,
	},
	standardDeviation: {
		type: Number,
		required: true,
	},
	zScore: {
		type: Number,
		required: true,
	},
	severity: {
		type: String, // 'high', 'low'
		enum: ["high", "low"],
		required: true,
	},
	detectedAt: {
		type: Date,
		default: Date.now,
	},
	status: {
		type: String,
		enum: ["pending", "reviewed"],
		default: "pending",
	},
});

AnomalyRepSchema.index({ exam: 1, student: 1 }, { unique: true });

export const AnomalyRep = mongoose.model("AnomalyRep", AnomalyRepSchema);
