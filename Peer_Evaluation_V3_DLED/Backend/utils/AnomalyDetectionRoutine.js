import { PeerEvaluation } from "../models/PeerEvaluation.js";
import { AnomalyRep } from "../models/AnomalyRep.js";
import { Examination } from "../models/Examination.js";

export const runAnomalyDetection = async (examId) => {
	try {
		const exam = await Examination.findById(examId);
		if (!exam) throw new Error("Exam not found");

		// Fetch all completed peer evaluations for the exam
		const evaluations = await PeerEvaluation.find({
			exam: examId,
			eval_status: "completed",
		}).populate("student", "name email");

		if (evaluations.length === 0)
			return { message: "No completed evaluations to process." };

		// Group evaluations by student and calculate average score for each student
		const studentScores = {};
		evaluations.forEach((evalRecord) => {
			const studentId = evalRecord.student._id.toString();
			const totalScore = evalRecord.score.reduce((sum, s) => sum + s, 0);

			if (!studentScores[studentId]) {
				studentScores[studentId] = {
					student: evalRecord.student,
					totalScores: [],
				};
			}
			studentScores[studentId].totalScores.push(totalScore);
		});

		const averages = [];
		Object.keys(studentScores).forEach((studentId) => {
			const scores = studentScores[studentId].totalScores;
			const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
			studentScores[studentId].averageScore = avg;
			averages.push(avg);
		});

		// Calculate class mean
		const classMean =
			averages.reduce((sum, val) => sum + val, 0) / averages.length;

		// Calculate standard deviation
		const squareDiffs = averages.map((value) => {
			const diff = value - classMean;
			return diff * diff;
		});
		const avgSquareDiff =
			squareDiffs.reduce((sum, val) => sum + val, 0) / averages.length;
		const stdDev = Math.sqrt(avgSquareDiff);

		// Identify Anomalies (z-score threshold > 1.5)
		// Avoid division by zero if stdDev is 0
		const THRESHOLD = 1.5;
		const detectedAnomalies = [];

		for (const studentId of Object.keys(studentScores)) {
			const studentData = studentScores[studentId];
			let zScore = 0;

			if (stdDev > 0) {
				zScore = (studentData.averageScore - classMean) / stdDev;
			}

			if (Math.abs(zScore) >= THRESHOLD) {
				const severity = zScore > 0 ? "high" : "low";

				// Upsert the anomaly report
				await AnomalyRep.findOneAndUpdate(
					{ exam: examId, student: studentId },
					{
						exam: examId,
						student: studentId,
						averageScore: studentData.averageScore,
						classMean: classMean,
						standardDeviation: stdDev,
						zScore: zScore,
						severity: severity,
					},
					{ upsert: true, new: true },
				);

				detectedAnomalies.push({
					student: studentData.student,
					zScore,
					severity,
				});
			}
		}

		return {
			message: `Detection complete. Found ${detectedAnomalies.length} anomalies.`,
			classMean,
			stdDev,
			anomalies: detectedAnomalies,
		};
	} catch (error) {
		console.error("Anomaly Detection Error:", error);
		throw error;
	}
};
