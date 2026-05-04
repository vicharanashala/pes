# Live Presentation Procedure: Adding Sample Data

This file explains, step by step, how the sample data was added to the application for the demo.

## Goal

Create a small, realistic dataset that shows the full peer-evaluation flow:

- one teacher
- four students
- one course
- one batch
- one exam
- four submissions
- four peer-evaluation assignments

## Prerequisites

1. Make sure the backend is installed and dependencies are available.
2. Make sure the database connection is configured in `backend/.env`.
3. Run the backend from the `backend` folder before testing the data flow.

## Step 1: Connect to MongoDB

The seed script first reads the MongoDB connection from the environment and connects to the database.

What this demonstrates:

- the app uses the existing database configuration
- no manual database editing is needed

## Step 2: Remove old demo records

Before adding fresh sample data, the script clears only the records created for the demo.

This keeps the presentation clean and avoids duplicate entries.

## Step 3: Create the teacher account

A teacher user is inserted first.

Example:

- name: Dr Test
- email: teacher@test.com
- role: teacher

Why this matters:

- the teacher owns the course and batch
- the teacher creates the exam

## Step 4: Create student accounts

Four student users are created next.

Example emails:

- student1@test.com
- student2@test.com
- student3@test.com
- student4@test.com

Why this matters:

- peer evaluation needs multiple students
- the assignment flow requires enough users to avoid self-review

## Step 5: Create the course

A course record is inserted with a course code and dates.

Example:

- name: Seed Test Course
- code: SEED101

Why this matters:

- the batch and exam belong to this course
- it gives the demo a realistic academic structure

## Step 6: Create the batch

A batch is created and linked to:

- the course
- the teacher
- the student list

Why this matters:

- the batch groups the enrolled students
- it acts as the scope for the exam and peer-evaluation flow

## Step 7: Create the exam

An exam is created with the batch and course references.

Important values:

- title: Seed Exam 1
- `k = 1`
- `numQuestions = 1`
- `maxMarks = [100]`

Why this matters:

- `k = 1` keeps the demo simple
- each student must review one peer

## Step 8: Add submissions

Each student gets one submission record.

The script uses a small placeholder PDF buffer so the records behave like real uploads.

Why this matters:

- the exam has actual submissions to evaluate
- the presentation can show the full pipeline, not just users and courses

## Step 9: Generate peer assignments

The assignment logic is run after seeding the submissions.

In the demo run:

- strict assignment is tried first
- if needed, relaxed assignment is used as fallback
- the final result is stored in evaluation records

Why this matters:

- it proves the peer-evaluation flow works end to end
- it shows the anti-self-review rule in action

## Step 10: Save evaluation records

The assignments are turned into `Evaluation` documents.

Each record stores:

- exam reference
- evaluator
- evaluatee
- marks placeholder
- feedback placeholder
- assignment metadata

Why this matters:

- the demo database now contains the actual peer-review workload
- the UI or API can read these records later

## Step 11: Verify the inserted data

The script checks:

- the number of evaluations created
- whether any self-evaluation exists
- whether each student received exactly one evaluation

For the demo run, the verification passed and produced a 10/10 result.

## Step 12: Use the result file during the presentation

After the script finishes, the summary is written to:

`backend/tmp/test_results.txt`

This file is useful because it shows:

- what was inserted
- how the assignments were distributed
- the computed score

## Quick Demo Script

If you need to repeat the setup during a live presentation, run:

```powershell
cd Peer_Evaluation_V3_NPTEL/backend
node --loader ts-node/esm tmp/seed_and_run_tests.mjs
```

## Commands And Code Used During Testing

This is the compact list of what was used while testing the app functions.

### Terminal commands

```powershell
npm install --prefix backend ts-node typescript --no-audit --no-fund
cd Peer_Evaluation_V3_NPTEL/backend
node --loader ts-node/esm tmp/seed_and_run_tests.mjs
npm run dev
```

### Code paths used

- MongoDB connect and URI sanitization in `tmp/seed_and_run_tests.mjs`
- Demo data cleanup and creation in `tmp/seed_and_run_tests.mjs`
- Assignment generation through `assignEvaluationsFlow(...)`
- Evaluation insertion with `Evaluation.create(...)`
- Verification and scoring at the end of `tmp/seed_and_run_tests.mjs`

## Presentation Talking Points

You can explain the flow like this:

1. I connected the app to MongoDB.
2. I created a teacher and four students.
3. I created a course and batch.
4. I added an exam with peer-evaluation requirement `k = 1`.
5. I uploaded sample submissions.
6. I generated peer assignments.
7. I stored the evaluation records.
8. I verified the result file and confirmed the flow works.

## Result

The sample data is now ready for a clean live demo of the peer-evaluation workflow.
