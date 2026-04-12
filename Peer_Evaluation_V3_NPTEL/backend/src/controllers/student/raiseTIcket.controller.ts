import { Request, Response, NextFunction } from "express";
import { Exam } from "../../models/Exam.ts";
import { Batch } from "../../models/Batch.ts";
import { Ticket } from "../../models/Ticket.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { RecheckRequest } from "../../models/RecheckRequest.ts";

const DEFAULT_RECHECK_MAX_CHANCES = 2;

const getMaxRecheckChances = (): number => {
  const parsed = Number(process.env.RECHECK_MAX_CHANCES);
  if (Number.isInteger(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_RECHECK_MAX_CHANCES;
};

export const raiseTicket = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const studentId = req.user?._id;
    const { examId, evaluatorId, message } = req.body;
    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    const maxAttempts = getMaxRecheckChances();

    if (!studentId || !examId || !evaluatorId || !trimmedMessage) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const exam = await Exam.findById(examId).lean();
    if (!exam) {
      res.status(404).json({ error: "Exam not found" });
      return;
    }

    const targetEvaluation = await Evaluation.findOne({
      exam: examId,
      evaluatee: studentId,
      evaluator: evaluatorId,
      status: "completed",
    }).lean();

    if (!targetEvaluation) {
      res.status(404).json({
        error: "No completed evaluation found for this student and evaluator",
      });
      return;
    }

    const batch = await Batch.findOne({
      course: exam.course,
      students: studentId,
    });

    if (!batch) {
      res.status(404).json({ error: "Batch not found for student in this course" });
      return;
    }

    if (!batch.ta || batch.ta.length === 0) {
      res.status(404).json({ error: "No TAs assigned to this batch" });
      return;
    }

    const activeRequest = await RecheckRequest.findOne({
      student: studentId,
      exam: examId,
      evaluator: evaluatorId,
      status: { $in: ["open", "escalated"] },
    }).lean();

    if (activeRequest) {
      res.status(409).json({
        error: "A recheck request is already in progress for this evaluation",
        recheck: {
          attemptNumber: activeRequest.attemptNumber,
          status: activeRequest.status,
          maxAttempts,
        },
      });
      return;
    }

    const attemptsUsed = await RecheckRequest.countDocuments({
      student: studentId,
      exam: examId,
      evaluator: evaluatorId,
    });

    if (attemptsUsed >= maxAttempts) {
      res.status(403).json({
        error: `Recheck limit reached. You can raise at most ${maxAttempts} request(s) for this evaluation.`,
        recheck: {
          attemptsUsed,
          attemptsLeft: 0,
          maxAttempts,
        },
      });
      return;
    }

    const nextAttempt = attemptsUsed + 1;

    const recheckRequest = await RecheckRequest.create({
      student: studentId,
      exam: examId,
      evaluator: evaluatorId,
      message: trimmedMessage,
      attemptNumber: nextAttempt,
      status: "open",
    });

    try {
      const ticketDocs = batch.ta.map((taId) => ({
        student: studentId,
        evaluator: evaluatorId,
        ta: taId,
        exam: examId,
        message: trimmedMessage,
        recheckRequest: recheckRequest._id,
        recheckAttempt: nextAttempt,
        recheckMaxAttempts: maxAttempts,
      }));

      const tickets = await Ticket.insertMany(ticketDocs);

      res.status(201).json({
        message: `Ticket raised successfully and assigned to ${batch.ta.length} TA(s)`,
        ticketIds: tickets.map((ticket) => ticket._id),
        recheck: {
          attemptNumber: nextAttempt,
          attemptsUsed: nextAttempt,
          attemptsLeft: Math.max(0, maxAttempts - nextAttempt),
          maxAttempts,
          status: "open",
        },
      });
    } catch (ticketErr) {
      await RecheckRequest.findByIdAndDelete(recheckRequest._id);
      throw ticketErr;
    }
  } catch (err: any) {
    if (err?.code === 11000) {
      res.status(409).json({
        error:
          "A recheck request was submitted in parallel. Please refresh results before trying again.",
      });
      return;
    }

    console.error("Error in raiseTicket:", err.message || err);
    res.status(500).json({ error: "Something went wrong while raising the ticket." });
  }
};