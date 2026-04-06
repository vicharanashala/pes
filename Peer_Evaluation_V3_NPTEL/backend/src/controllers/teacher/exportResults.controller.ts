import { Response, NextFunction } from "express";
import ExcelJS from "exceljs";
import { Evaluation } from "../../models/Evaluation.ts";
import { Exam } from "../../models/Exam.ts";
import { Statistics } from "../../models/Statistics.ts";
import { Ticket } from "../../models/Ticket.ts";
import { UIDMap } from "../../models/UIDMap.ts";
import { User } from "../../models/User.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

// ────────────────────────────────────────────────────────────
// Grade thresholds (Indian university standard)
// ────────────────────────────────────────────────────────────
function computeGrade(percentage: number): string {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B+";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C+";
  if (percentage >= 40) return "C";
  if (percentage >= 33) return "D";
  return "F";
}

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────
function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ────────────────────────────────────────────────────────────
// Main export handler
// ────────────────────────────────────────────────────────────
export const exportExamResults = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // ── Auth check ──────────────────────────────────────────
    if (req.user?.role !== "teacher") {
      res.status(403).json({ error: "Only teachers can export results." });
      return;
    }

    const { examId } = req.params;
    if (!examId) {
      res.status(400).json({ error: "Missing examId parameter." });
      return;
    }

    // ── Fetch exam ──────────────────────────────────────────
    const exam = await Exam.findById(examId)
      .populate("course", "name code")
      .populate("batch", "name");

    if (!exam) {
      res.status(404).json({ error: "Exam not found." });
      return;
    }

    const numQ = exam.numQuestions;
    const maxMarksArr: number[] = exam.maxMarks || [];
    const totalMaxMarks = maxMarksArr.reduce((a, b) => a + b, 0);

    // ── Fetch all completed evaluations for this exam ───────
    const allEvals = await Evaluation.find({ exam: examId, status: "completed" });

    if (allEvals.length === 0) {
      res.status(404).json({ error: "No completed evaluations found for this exam. Cannot generate export." });
      return;
    }

    // ── Fetch UID mappings (anonymous UID ↔ student) ────────
    const uidMaps = await UIDMap.find({ examId });
    const uidByStudent = new Map<string, string>(); // studentId → uid
    for (const u of uidMaps) {
      uidByStudent.set(u.studentId.toString(), u.uid);
    }

    // ── Fetch statistics (pre-computed by flag-evaluations) ─
    const allStats = await Statistics.find({ exam: examId });
    const statsByStudent = new Map<string, any>();
    for (const s of allStats) {
      statsByStudent.set(s.student.toString(), s);
    }

    // ── Fetch tickets for this exam ─────────────────────────
    const tickets = await Ticket.find({ exam: examId });
    const ticketsByStudent = new Map<string, any[]>();
    for (const t of tickets) {
      const sid = t.student.toString();
      if (!ticketsByStudent.has(sid)) ticketsByStudent.set(sid, []);
      ticketsByStudent.get(sid)!.push(t);
    }

    // ── Group evaluations by evaluatee (student being graded) ─
    const evalsByEvaluatee = new Map<string, typeof allEvals>();
    for (const ev of allEvals) {
      const sid = ev.evaluatee.toString();
      if (!evalsByEvaluatee.has(sid)) evalsByEvaluatee.set(sid, []);
      evalsByEvaluatee.get(sid)!.push(ev);
    }

    // ── Group evaluations by evaluator ──────────────────────
    const evalsByEvaluator = new Map<string, typeof allEvals>();
    const totalAssignedByEvaluator = new Map<string, number>();
    for (const ev of allEvals) {
      const eid = ev.evaluator.toString();
      if (!evalsByEvaluator.has(eid)) evalsByEvaluator.set(eid, []);
      evalsByEvaluator.get(eid)!.push(ev);
    }

    // Also count ALL evaluations (including pending) per evaluator for completion rate
    const allEvalsIncPending = await Evaluation.find({ exam: examId });
    for (const ev of allEvalsIncPending) {
      const eid = ev.evaluator.toString();
      totalAssignedByEvaluator.set(eid, (totalAssignedByEvaluator.get(eid) || 0) + 1);
    }

    // ── Collect unique user IDs ─────────────────────────────
    const allUserIds = new Set<string>();
    for (const ev of allEvals) {
      allUserIds.add(ev.evaluatee.toString());
      allUserIds.add(ev.evaluator.toString());
    }

    const users = await User.find({ _id: { $in: Array.from(allUserIds) } });
    const userMap = new Map<string, { name: string; email: string }>();
    for (const u of users) {
      userMap.set((u._id as any).toString(), { name: u.name, email: u.email });
    }

    // ── Compute class-level average (from all students' averages) ─
    const allStudentAvgs: number[] = [];
    for (const [, evals] of evalsByEvaluatee) {
      const totals = evals.map((e) => e.marks.reduce((a, b) => a + b, 0));
      allStudentAvgs.push(avg(totals));
    }
    const classAverage = round2(avg(allStudentAvgs));

    // ════════════════════════════════════════════════════════
    //  BUILD WORKBOOK
    // ════════════════════════════════════════════════════════
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Peer Evaluation System";
    workbook.created = new Date();

    const courseName = (exam.course as any)?.name || "Unknown Course";
    const courseCode = (exam.course as any)?.code || "";
    const batchName = (exam.batch as any)?.name || "Unknown Batch";

    // ────────────────────────────────────────────────────────
    //  SHEET 1: Final Gradebook
    // ────────────────────────────────────────────────────────
    const sheet1 = workbook.addWorksheet("Final Gradebook", {
      views: [{ state: "frozen", ySplit: 2 }],
    });

    // Build column headers
    const sheet1Columns: Partial<ExcelJS.Column>[] = [
      { header: "S.No.", key: "sno", width: 7 },
      { header: "Anonymous UID", key: "uid", width: 22 },
      { header: "Student Name", key: "name", width: 22 },
      { header: "Student Email", key: "email", width: 30 },
    ];

    // Per-question average columns
    for (let i = 0; i < numQ; i++) {
      sheet1Columns.push({
        header: `Q${i + 1} Avg (/${maxMarksArr[i] ?? "?"})`,
        key: `q${i + 1}`,
        width: 15,
      });
    }

    sheet1Columns.push(
      { header: `Raw Score (/${totalMaxMarks})`, key: "rawScore", width: 18 },
      { header: "Percentage (%)", key: "percentage", width: 15 },
      { header: "Evaluator Accuracy", key: "accuracy", width: 18 },
      { header: "Flagged?", key: "flagged", width: 12 },
      { header: "Tickets / Disputes", key: "tickets", width: 20 },
      { header: "Grade", key: "grade", width: 10 }
    );

    sheet1.columns = sheet1Columns;

    // ── Title row (merged, above headers) ───────────────────
    sheet1.spliceRows(1, 0, []);
    const totalCols = sheet1Columns.length;
    sheet1.mergeCells(1, 1, 1, totalCols);
    const titleCell = sheet1.getCell(1, 1);
    titleCell.value = `${exam.title} — ${courseName} (${courseCode}) — Batch: ${batchName} — Generated: ${new Date().toLocaleDateString()}`;
    titleCell.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4B0082" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };

    // ── Style header row (row 2) ────────────────────────────
    const headerRow = sheet1.getRow(2);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6A0DAD" } };
    headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRow.height = 28;

    // ── Populate data rows ──────────────────────────────────
    let sno = 1;
    const studentIds = Array.from(evalsByEvaluatee.keys()).sort();

    for (const studentId of studentIds) {
      const evals = evalsByEvaluatee.get(studentId)!;
      const user = userMap.get(studentId) || { name: "Unknown", email: "Unknown" };
      const uid = uidByStudent.get(studentId) || "N/A";
      const stat = statsByStudent.get(studentId);
      const studentTickets = ticketsByStudent.get(studentId) || [];

      // Per-question averages
      const qAvgs: number[] = [];
      for (let qi = 0; qi < numQ; qi++) {
        const qMarks = evals
          .filter((e) => e.marks && e.marks.length > qi)
          .map((e) => e.marks[qi]);
        qAvgs.push(qMarks.length > 0 ? round2(avg(qMarks)) : 0);
      }

      // Raw score = sum of per-question averages
      const rawScore = round2(qAvgs.reduce((a, b) => a + b, 0));
      const percentage = totalMaxMarks > 0 ? round2((rawScore / totalMaxMarks) * 100) : 0;

      // Evaluator accuracy — how well this student graded others
      let accuracyStr = "N/A";
      const asEvaluator = evalsByEvaluator.get(studentId);
      if (asEvaluator && asEvaluator.length > 0) {
        const deviations: number[] = [];
        for (const ev of asEvaluator) {
          const evaluateeId = ev.evaluatee.toString();
          const evaluateeStat = statsByStudent.get(evaluateeId);
          if (evaluateeStat) {
            const totalGiven = ev.marks.reduce((a, b) => a + b, 0);
            deviations.push(Math.abs(totalGiven - evaluateeStat.average));
          }
        }
        if (deviations.length > 0) {
          const avgDeviation = round2(avg(deviations));
          // Normalize: lower deviation = higher accuracy
          // accuracy = max(0, 100 - (avgDeviation / totalMaxMarks * 100))
          const accuracyPct =
            totalMaxMarks > 0
              ? round2(Math.max(0, 100 - (avgDeviation / totalMaxMarks) * 100))
              : 0;
          accuracyStr = `${accuracyPct}%`;
        }
      }

      // Flagged status
      const wasFlagged = stat?.wasFlagged || false;
      const flaggedStr = wasFlagged ? "⚠ YES" : "No";

      // Tickets info
      let ticketStr = "None";
      if (studentTickets.length > 0) {
        const openCount = studentTickets.filter((t) => t.status === "open").length;
        const closedCount = studentTickets.filter((t) => t.status === "closed").length;
        const escalated = studentTickets.filter((t) => t.escalatedToTeacher).length;
        const parts: string[] = [];
        if (openCount > 0) parts.push(`${openCount} open`);
        if (closedCount > 0) parts.push(`${closedCount} resolved`);
        if (escalated > 0) parts.push(`${escalated} escalated`);
        ticketStr = parts.join(", ");
      }

      const grade = computeGrade(percentage);

      // Build row data
      const rowData: Record<string, any> = {
        sno,
        uid,
        name: user.name,
        email: user.email,
        rawScore,
        percentage,
        accuracy: accuracyStr,
        flagged: flaggedStr,
        tickets: ticketStr,
        grade,
      };
      for (let qi = 0; qi < numQ; qi++) {
        rowData[`q${qi + 1}`] = qAvgs[qi];
      }

      const row = sheet1.addRow(rowData);

      // Alternating row colors
      const fillColor = sno % 2 === 0 ? "FFF3E8FF" : "FFFFFFFF";
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillColor } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFE0D0F0" } },
        };
      });

      // Flagged row highlight
      if (wasFlagged) {
        row.eachCell((cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEBEE" } };
          cell.font = { color: { argb: "FFC62828" } };
        });
      }

      // Grade color coding
      const gradeCell = row.getCell("grade");
      if (grade === "A+" || grade === "A") {
        gradeCell.font = { bold: true, color: { argb: "FF2E7D32" } };
      } else if (grade === "F") {
        gradeCell.font = { bold: true, color: { argb: "FFC62828" } };
      }

      sno++;
    }

    // ── Summary row ─────────────────────────────────────────
    sheet1.addRow({});
    sheet1.addRow({});
    const summaryData = [
      ["Exam Summary", ""],
      ["Total Students Evaluated", studentIds.length],
      ["Class Average Score", classAverage],
      ["Class Average %", totalMaxMarks > 0 ? round2((classAverage / totalMaxMarks) * 100) + "%" : "N/A"],
      ["Total Evaluations Completed", allEvals.length],
      ["Total Tickets/Disputes", tickets.length],
      ["K (Evaluators per student)", exam.k],
      ["Max Possible Marks", totalMaxMarks],
    ];
    for (const [label, value] of summaryData) {
      const r = sheet1.addRow({ sno: label, uid: value });
      r.getCell(1).font = { bold: true, color: { argb: "FF4B0082" } };
      r.getCell(2).font = { bold: true };
    }

    // ────────────────────────────────────────────────────────
    //  SHEET 2: Evaluator Analytics
    // ────────────────────────────────────────────────────────
    const sheet2 = workbook.addWorksheet("Evaluator Analytics", {
      views: [{ state: "frozen", ySplit: 2 }],
    });

    const sheet2Columns: Partial<ExcelJS.Column>[] = [
      { header: "S.No.", key: "sno", width: 7 },
      { header: "Evaluator Name", key: "name", width: 22 },
      { header: "Evaluator Email", key: "email", width: 30 },
      { header: "Papers Graded", key: "papersGraded", width: 15 },
      { header: "Total Assigned", key: "totalAssigned", width: 15 },
      { header: "Completion Rate", key: "completionRate", width: 16 },
      { header: "Avg Score Given", key: "avgScoreGiven", width: 16 },
      { header: "Class Average", key: "classAvg", width: 14 },
      { header: "Avg Deviation", key: "avgDeviation", width: 15 },
      { header: "Deviation %", key: "deviationPct", width: 13 },
      { header: "Grading Tendency", key: "tendency", width: 18 },
      { header: "Flags Against", key: "flagsAgainst", width: 14 },
    ];

    sheet2.columns = sheet2Columns;

    // Title row for Sheet 2
    sheet2.spliceRows(1, 0, []);
    const totalCols2 = sheet2Columns.length;
    sheet2.mergeCells(1, 1, 1, totalCols2);
    const titleCell2 = sheet2.getCell(1, 1);
    titleCell2.value = `Evaluator Analytics — ${exam.title} — ${courseName} (${courseCode})`;
    titleCell2.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    titleCell2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B5E20" } };
    titleCell2.alignment = { horizontal: "center", vertical: "middle" };

    // Header row style
    const headerRow2 = sheet2.getRow(2);
    headerRow2.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E7D32" } };
    headerRow2.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRow2.height = 28;

    // Build evaluator tickets map (how many times an evaluator was flagged)
    const ticketsByEvaluator = new Map<string, number>();
    for (const t of tickets) {
      if (t.evaluator) {
        const eid = t.evaluator.toString();
        ticketsByEvaluator.set(eid, (ticketsByEvaluator.get(eid) || 0) + 1);
      }
    }

    // Populate evaluator rows
    let sno2 = 1;
    const evaluatorIds = Array.from(evalsByEvaluator.keys()).sort();

    for (const evaluatorId of evaluatorIds) {
      const evals = evalsByEvaluator.get(evaluatorId)!;
      const user = userMap.get(evaluatorId) || { name: "Unknown", email: "Unknown" };

      const papersGraded = evals.length;
      const totalAssigned = totalAssignedByEvaluator.get(evaluatorId) || papersGraded;
      const completionRate = totalAssigned > 0 ? round2((papersGraded / totalAssigned) * 100) : 0;

      // Average score this evaluator gave
      const scoresGiven = evals.map((e) => e.marks.reduce((a, b) => a + b, 0));
      const avgScoreGiven = round2(avg(scoresGiven));

      // Average deviation from consensus
      const deviations: number[] = [];
      for (const ev of evals) {
        const evaluateeId = ev.evaluatee.toString();
        const evaluateeStat = statsByStudent.get(evaluateeId);
        if (evaluateeStat) {
          deviations.push(ev.marks.reduce((a, b) => a + b, 0) - evaluateeStat.average);
        }
      }
      const avgDeviation = deviations.length > 0 ? round2(avg(deviations)) : 0;
      const absAvgDeviation = round2(Math.abs(avgDeviation));
      const deviationPct = classAverage > 0 ? round2((absAvgDeviation / classAverage) * 100) : 0;

      // Grading tendency — based on signed deviation
      const TENDENCY_THRESHOLD = totalMaxMarks > 0 ? totalMaxMarks * 0.05 : 2; // 5% of max marks
      let tendency: string;
      if (avgDeviation > TENDENCY_THRESHOLD) {
        tendency = "📈 Lenient";
      } else if (avgDeviation < -TENDENCY_THRESHOLD) {
        tendency = "📉 Harsh";
      } else {
        tendency = "✅ Accurate";
      }

      const flagsAgainst = ticketsByEvaluator.get(evaluatorId) || 0;

      const row = sheet2.addRow({
        sno: sno2,
        name: user.name,
        email: user.email,
        papersGraded,
        totalAssigned,
        completionRate: `${completionRate}%`,
        avgScoreGiven,
        classAvg: classAverage,
        avgDeviation: absAvgDeviation,
        deviationPct: `${deviationPct}%`,
        tendency,
        flagsAgainst,
      });

      // Alternating row colors
      const fillColor = sno2 % 2 === 0 ? "FFE8F5E9" : "FFFFFFFF";
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillColor } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFC8E6C9" } },
        };
      });

      // Highlight harsh/lenient evaluators
      if (tendency.includes("Harsh") || tendency.includes("Lenient")) {
        const tendencyCell = row.getCell("tendency");
        tendencyCell.font = { bold: true, color: { argb: tendency.includes("Harsh") ? "FFC62828" : "FFFF6F00" } };
      }

      // Highlight evaluators with flags
      if (flagsAgainst > 0) {
        const flagCell = row.getCell("flagsAgainst");
        flagCell.font = { bold: true, color: { argb: "FFC62828" } };
        flagCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEBEE" } };
      }

      sno2++;
    }

    // ── Evaluator summary ───────────────────────────────────
    sheet2.addRow({});
    sheet2.addRow({});
    const evalSummaryData = [
      ["Evaluator Summary", ""],
      ["Total Unique Evaluators", evaluatorIds.length],
      ["Total Evaluations Completed", allEvals.length],
      ["Total Flags Raised", tickets.length],
      ["Class Average Score", classAverage],
    ];
    for (const [label, value] of evalSummaryData) {
      const r = sheet2.addRow({ sno: label, name: value });
      r.getCell(1).font = { bold: true, color: { argb: "FF1B5E20" } };
      r.getCell(2).font = { bold: true };
    }

    // ════════════════════════════════════════════════════════
    //  STREAM RESPONSE
    // ════════════════════════════════════════════════════════
    const safeTitle = exam.title.replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `PES_Results_${safeTitle}_${dateStr}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Error exporting results:", error);
    next(error);
  }
};
