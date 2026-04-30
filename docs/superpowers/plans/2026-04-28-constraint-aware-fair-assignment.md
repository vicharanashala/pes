# Constraint-Aware Fair Assignment System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the backend peer-evaluation assignment flow so it avoids mutual evaluator/evaluatee pairs first, then relaxes constraints only if needed to produce a valid assignment.

**Architecture:** Keep the assignment engine as a pure helper in `backend/src/utils/assignEvaluationsFlow.ts`, but expand its return value so callers can see whether a strict or relaxed pass succeeded. The teacher controller will call the helper twice at most: first with strict anti-mutual constraints, then with a relaxed fallback that preserves balanced counts while allowing non-mutual assignments when the strict pass cannot satisfy the graph. No frontend changes are included in this first pass.

**Tech Stack:** TypeScript, Express, Mongoose, existing max-flow helper, existing teacher controller.

---

### Task 1: Refactor the assignment helper into strict and relaxed passes

**Files:**
- Modify: `Peer_Evaluation_V3_NPTEL/backend/src/utils/assignEvaluationsFlow.ts`

- [ ] **Step 1: Replace the boolean tuple return with a structured result**

```ts
export type AssignmentConstraintMode = "strict" | "relaxed";

export interface AssignmentFlowResult {
  success: boolean;
  pairs: [string, string][];
  constraintMode: AssignmentConstraintMode;
  fallbackUsed: boolean;
  reason?: string;
}
```

- [ ] **Step 2: Build the strict graph first**

```ts
for (const u of studentIds) {
  for (const v of studentIds) {
    if (u !== v) {
      // strict mode: exclude mutual pairs by filtering any edge that would
      // create an A <-> B relationship already seen in the opposite direction
      if (!mutualPairs.has(`${v}:${u}`)) {
        G.addEdge(`E_${u}`, `R_${v}`, 1);
      }
    }
  }
}
```

- [ ] **Step 3: Retry once in relaxed mode if the strict pass cannot satisfy `n * k`**

```ts
if (strictFlow.flow !== n * k) {
  const relaxed = buildAndRunFlow(studentIds, k, "relaxed");
  return {
    success: relaxed.flow === n * k,
    pairs: relaxed.pairs,
    constraintMode: "relaxed",
    fallbackUsed: true,
    reason: relaxed.flow === n * k ? undefined : "Unable to satisfy assignment constraints",
  };
}
```

- [ ] **Step 4: Keep the helper pure and deterministic**

```ts
export function assignEvaluationsFlow(
  studentIds: string[],
  k: number
): AssignmentFlowResult {
  // strict run first, relaxed fallback second
}
```

- [ ] **Step 5: Manually verify the helper with a small in-repo smoke command**

Run:
```powershell
cd Peer_Evaluation_V3_NPTEL/backend
npm run dev
```
Expected: backend still starts cleanly after the helper refactor.

---

### Task 2: Update the teacher controller to consume the new assignment result

**Files:**
- Modify: `Peer_Evaluation_V3_NPTEL/backend/src/controllers/teacher/peerEvaluation.controller.ts`

- [ ] **Step 1: Replace tuple destructuring with the structured result**

```ts
const assignment = assignEvaluationsFlow(submittedStudents, k);
if (!assignment.success) {
  res.status(400).json({
    message: assignment.reason ?? `Unable to assign ${k} evaluations per student. Possibly due to too few submissions.`,
    fallbackUsed: assignment.fallbackUsed,
    constraintMode: assignment.constraintMode,
  });
  return;
}
```

- [ ] **Step 2: Persist the returned pairs exactly as before**

```ts
const evalsToInsert = assignment.pairs.map(([evaluator, evaluatee]) => ({
  exam: examId,
  evaluator,
  evaluatee,
  marks: [],
  feedback: "",
  status: "pending",
  flagged: false,
}));
```

- [ ] **Step 3: Add assignment metadata to the API response without changing the email flow**

```ts
res.status(200).json({
  message: "Peer evaluation initiated with guaranteed balanced assignments.",
  totalEvaluations: evalsToInsert.length,
  receipt,
  assignmentMeta: {
    fallbackUsed: assignment.fallbackUsed,
    constraintMode: assignment.constraintMode,
  },
});
```

- [ ] **Step 4: Preserve the existing reminder-email behavior**

```ts
await sendBatchReminderEmails(exam.batch.toString(), emailSubject, emailBody);
```

- [ ] **Step 5: Verify the endpoint still returns a 200 for a valid exam**

Run:
```powershell
cd Peer_Evaluation_V3_NPTEL/backend
npm run dev
```
Then exercise the teacher endpoint with an exam that has submissions. Expected: controller inserts evaluations and returns `assignmentMeta`.

---

### Task 3: Keep the model unchanged for this first pass

**Files:**
- No model files in this pass

- [ ] **Step 1: Leave `backend/src/models/Evaluation.ts` untouched for now**

```ts
// No schema changes in first pass; metadata stays in the API response only.
```

- [ ] **Step 2: Confirm the current schema still supports the inserted evaluation documents**

```ts
const evaluationSchema = new Schema<IEvaluation>({
  exam: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  evaluator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  evaluatee: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  marks: [{ type: Number, required: true }],
  feedback: { type: String },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  flagged: { type: Boolean, default: false },
});
```

---

### Task 4: Backend smoke check after the refactor

**Files:**
- Verify: `Peer_Evaluation_V3_NPTEL/backend/src/utils/assignEvaluationsFlow.ts`
- Verify: `Peer_Evaluation_V3_NPTEL/backend/src/controllers/teacher/peerEvaluation.controller.ts`

- [ ] **Step 1: Start the backend**

Run:
```powershell
cd Peer_Evaluation_V3_NPTEL/backend
npm run dev
```
Expected: server starts and prints `MongoDB Connected...`.

- [ ] **Step 2: Trigger the teacher endpoint once with a valid exam**

Expected: response includes `assignmentMeta.constraintMode` and `assignmentMeta.fallbackUsed`.

- [ ] **Step 3: Confirm no mutual pair is returned in strict mode when a strict solution exists**

Expected: returned pairs do not contain both `A -> B` and `B -> A` in the same assignment batch.

---

### Coverage Check

- Anti-mutual evaluation constraint: Task 1
- Strict vs relaxed toggle: Task 1
- Fallback handling: Task 1 and Task 2
- Controller response structure: Task 2
- Optional model enhancement: intentionally deferred in this first pass
