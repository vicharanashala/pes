# 📌 Feature Upgrade: Constraint-Aware Fair Assignment System

## 🎯 Objective
Upgrade the peer evaluation assignment system to:
- Prevent mutual evaluation (anti-collusion)
- Improve diversity of assignments
- Add fallback handling
- Improve transparency (optional UI enhancement)

---

# 🧩 SYSTEM IMPACT OVERVIEW

| Layer        | Change Type         | Priority |
|-------------|--------------------|----------|
| Backend Core | Algorithm Upgrade   | 🔴 High |
| Backend API  | Response Structure  | 🟠 Medium |
| Database     | Optional Fields     | 🟡 Low |
| Frontend UI  | Display Enhancements| 🟡 Low |

---

# 🔴 BACKEND CHANGES (CORE)

## 1. Assignment Logic (PRIMARY FILE)

### 📁 File:
`backend/src/utils/assignEvaluationsFlow.ts`

### 🔧 Changes:
- Add **anti-mutual evaluation constraint**
- Add **group/diversity constraint (optional)**
- Add **fallback mechanism**
- Modify edge creation logic

### ✅ Tasks:
- [ ] Prevent A ↔ B assignments
- [ ] Add constraint toggle (strict vs relaxed)
- [ ] Implement retry logic if flow fails
- [ ] (Optional) Add preference-based edge priority

---

## 2. Assignment Trigger Controller

### 📁 File:
`backend/src/controllers/teacher/peerEvaluation.controller.ts`

### 🔧 Changes:
- Handle new assignment logic output
- Integrate fallback handling
- Modify response structure

### ✅ Tasks:
- [ ] Replace existing assignment call
- [ ] Handle failure → retry logic
- [ ] Add metadata to response (optional)
- [ ] Improve logging for assignment process

---

## 3. Evaluation Model (Optional Enhancement)

### 📁 File:
`backend/src/models/Evaluation.ts`

### 🔧 Changes:
Add optional explainability fields

### Suggested Additions:
```ts
assignmentMeta: {
  type: Map,
  of: String,
  default: {}
}