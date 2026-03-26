import express from "express";
import { calculatePeerReliability } from "../controllers/reliabilityController.js";

const router = express.Router();

router.get("/calculate", calculatePeerReliability);

export default router;