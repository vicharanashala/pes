import { PeerEvaluation } from "../models/PeerEvaluation.js";
import { User } from "../models/User.js";

export const calculatePeerReliability = async (req, res) => {
  try {
    const evaluations = await PeerEvaluation.find({});

    if (evaluations.length === 0) {
      return res.json({ message: "No evaluations found" });
    }

    let total = 0;
    let count = 0;

    // Step 1: Calculate global average
    evaluations.forEach((ev) => {
      ev.score.forEach((s) => {
        total += s;
        count++;
      });
    });

    const globalAvg = total / count;

    // Step 2: Group scores by evaluator
    const evaluatorMap = {};

    evaluations.forEach((ev) => {
      const evaluatorId = ev.evaluator.toString();

      if (!evaluatorMap[evaluatorId]) {
        evaluatorMap[evaluatorId] = [];
      }

      evaluatorMap[evaluatorId].push(...ev.score);
    });

    // Step 3: Calculate reliability
    for (let evaluatorId in evaluatorMap) {
      const scores = evaluatorMap[evaluatorId];

      const avg =
        scores.reduce((a, b) => a + b, 0) / scores.length;

      const deviation = Math.abs(avg - globalAvg);

      // Convert to 0–100 scale
      const reliability = Math.max(0, 100 - deviation * 10);

      await User.findByIdAndUpdate(evaluatorId, {
        peerReliability: reliability,
      });
    }

    res.json({ message: "Peer reliability calculated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};
