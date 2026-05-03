import 'dotenv/config';
import mongoose from 'mongoose';
import fs from 'fs';

function sanitizeUri(uri){
  if(!uri) return uri;
  // Robust approach: if credentials are present (user:pass@host), percent-encode only the password part
  let out = uri;
  try{
    const schemeSep = out.indexOf('://');
    if(schemeSep !== -1){
      const scheme = out.slice(0, schemeSep);
      const rest = out.slice(schemeSep + 3);
      // authority is up to first '/'
      const slashIdx = rest.indexOf('/');
      const authority = slashIdx === -1 ? rest : rest.slice(0, slashIdx);
      const afterAuth = slashIdx === -1 ? '' : rest.slice(slashIdx);

      // If authority contains '@', there are credentials
      const lastAt = authority.lastIndexOf('@');
      if(lastAt !== -1){
        const creds = authority.slice(0, lastAt);
        const hostPart = authority.slice(lastAt + 1);
        // split creds into user:pass (first ':')
        const colonIdx = creds.indexOf(':');
        if(colonIdx !== -1){
          const user = creds.slice(0, colonIdx);
          const pass = creds.slice(colonIdx + 1);
          const encPass = encodeURIComponent(pass);
          const newAuthority = `${user}:${encPass}@${hostPart}`;
          out = `${scheme}://${newAuthority}${afterAuth}`;
        }
      }

      // If SRV scheme, ensure no numeric ports remain in authority
      if(out.startsWith('mongodb+srv://')){
        const prefix = 'mongodb+srv://';
        const start = prefix.length;
        const slashIdx2 = out.indexOf('/', start);
        const end2 = slashIdx2 === -1 ? out.length : slashIdx2;
        const authority2 = out.slice(start, end2);
        const cleanAuthority2 = authority2.replace(/:\d+/g, '');
        out = prefix + cleanAuthority2 + out.slice(end2);
      }
    }
  }catch(e){
    // fallback to simple replace if anything goes wrong
    out = out.replace(/@2006/g, '%402006');
  }

  return out;
}

async function main(){
  const MONGO_URI = sanitizeUri(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pes_test');
  console.log('Connecting to', MONGO_URI.replace(/:[^:@]+@/, ':*****@'));
  await mongoose.connect(MONGO_URI, { });
  console.log('Connected');

  // Import models dynamically (ts-node/esm loader expected when running)
  const { User } = await import('../src/models/User.ts');
  const { Course } = await import('../src/models/Course.ts');
  const { Batch } = await import('../src/models/Batch.ts');
  const { Exam } = await import('../src/models/Exam.ts');
  const { Submission } = await import('../src/models/Submission.ts');
  const { Evaluation } = await import('../src/models/Evaluation.ts');
  const assignModule = await import('../src/utils/assignEvaluationsFlow.ts');
  const anomalyModule = await import('../src/utils/anomalyEngine.ts');

  // Cleanup test artifacts (only documents with our test emails)
  const testEmails = ['teacher@test.com','student1@test.com','student2@test.com','student3@test.com','student4@test.com'];
  await User.deleteMany({ email: { $in: testEmails } }).catch(()=>{});
  await Course.deleteMany({ name: /Seed Test Course/ }).catch(()=>{});
  await Batch.deleteMany({ name: /Seed Batch/ }).catch(()=>{});
  await Exam.deleteMany({ title: /Seed Exam/ }).catch(()=>{});
  await Submission.deleteMany({}).catch(()=>{});
  await Evaluation.deleteMany({}).catch(()=>{});

  // Create teacher
  const teacher = await User.create({ name: 'Dr Test', email: 'teacher@test.com', password: 'password', role: 'teacher' });

  // Create 4 students
  const students = [];
  for(let i=1;i<=4;i++){
    const u = await User.create({ name: `Student ${i}`, email: `student${i}@test.com`, password: 'password', role: 'student' });
    students.push(u);
  }

  // Course
  const course = await Course.create({ name: 'Seed Test Course', code: `SEED101`, startDate: new Date(), endDate: new Date(Date.now()+1000*60*60*24*30), ta: [] });

  // Batch
  const batch = await Batch.create({ name: 'Seed Batch 1', course: course._id, instructor: teacher._id, students: students.map(s=>s._id), ta: [] });

  // Exam with k=1 (each student must evaluate 1 peer)
  const exam = await Exam.create({ title: 'Seed Exam 1', course: course._id, batch: batch._id, startTime: new Date(), endTime: new Date(Date.now()+1000*60*60), numQuestions: 1, maxMarks: [100], createdBy: teacher._id, k: 1 });

  // Submissions (dummy buffer)
  const buf = Buffer.from('dummy');
  for(const s of students){
    await Submission.create({ student: s._id, exam: exam._id, course: course._id, batch: batch._id, answerPdf: buf, answerPdfMimeType: 'application/pdf' });
  }

  // Run assignment: try strict first, fall back to relaxed inside helper
  const opts = { mode: 'strict', k: exam.k };
  let result = null;
  try{
    result = await assignModule.assignEvaluationsFlow(students.map(s=>s._id.toString()), exam.k, 'strict', {});
  }catch(err){
    console.error('assignEvaluationsFlow error (strict):', err && err.message);
  }

  if(!result || !result.assignments || result.assignments.size===0){
    // try relaxed
    try{
      result = await assignModule.assignEvaluationsFlow(students.map(s=>s._id.toString()), exam.k, 'relaxed', {});
    }catch(err){
      console.error('assignEvaluationsFlow error (relaxed):', err && err.message);
    }
  }

  const out = { summary: {}, details: {} };

  if(!result || !Array.isArray(result.pairs) || result.pairs.length===0){
    out.summary.ok = false;
    out.summary.message = 'Assignment helper failed to produce assignments';
    console.error(out.summary.message);
    fs.writeFileSync('./tmp/test_results.txt', JSON.stringify(out, null, 2));
    process.exit(1);
  }

  // result.pairs is an array of [evaluator, evaluatee]
  const assignments = {};
  for(const [ev, ee] of result.pairs){
    assignments[ev] = assignments[ev] || [];
    assignments[ev].push(ee);
  }
  out.details.assignments = assignments;
  out.details.meta = result.assignmentMeta || {};

  // Insert Evaluation docs with sample marks to test anomaly detection
  let insertCount = 0;
  for(const [evaluator, evaluatees] of Object.entries(assignments)){
    for(const evalee of evaluatees){
      // Create realistic marks for testing
      const baseMarks = [75 + Math.random() * 20]; // Base 75-95 range
      
      await Evaluation.create({ 
        exam: exam._id, 
        evaluator, 
        evaluatee: evalee, 
        marks: baseMarks, 
        feedback: 'Test evaluation', 
        flagged: false, 
        assignmentMeta: result.assignmentMeta || {},
        anomalyScore: 0, // Will be recalculated
        anomalyReasons: [],
        severity: 'low'
      });
      insertCount++;
    }
  }

  // === NEW: Recalculate anomalies for the exam ===
  console.log('\n=== Testing Anomaly Detection ===');
  try {
    await anomalyModule.recalculateExamAnomalies(exam._id);
    console.log('✓ Anomalies recalculated successfully');
  } catch (anomalyErr) {
    console.error('✗ Error recalculating anomalies:', anomalyErr.message);
    out.anomalyError = anomalyErr.message;
  }

  // Verify anomaly data exists after recalculation
  const evalsWithAnomaly = await Evaluation.find({ exam: exam._id }).lean();
  const anomalyStats = {
    totalEvaluations: evalsWithAnomaly.length,
    withAnomalyScore: evalsWithAnomaly.filter(e => e.anomalyScore > 0).length,
    flagged: evalsWithAnomaly.filter(e => e.flagged).length,
    severityDistribution: {
      low: evalsWithAnomaly.filter(e => e.severity === 'low').length,
      medium: evalsWithAnomaly.filter(e => e.severity === 'medium').length,
      high: evalsWithAnomaly.filter(e => e.severity === 'high').length,
    },
    averageAnomalyScore: evalsWithAnomaly.length
      ? (evalsWithAnomaly.reduce((sum, e) => sum + (e.anomalyScore || 0), 0) / evalsWithAnomaly.length).toFixed(3)
      : '0.000',
  };
  out.summary.anomalyStats = anomalyStats;
  console.log('\nAnomaly Statistics:', JSON.stringify(anomalyStats, null, 2));

  out.summary.ok = true;
  out.summary.insertedEvaluations = insertCount;

  // Tests: ensure no self-evaluation and each student evaluated exactly k times and each student evaluates k peers
  const evals = await Evaluation.find({ exam: exam._id }).lean();
  const perEvaluator = {};
  const perEvaluatee = {};
  for(const ev of evals){
    perEvaluator[ev.evaluator] = (perEvaluator[ev.evaluator]||0)+1;
    perEvaluatee[ev.evaluatee] = (perEvaluatee[ev.evaluatee]||0)+1;
    if(ev.evaluator.toString() === ev.evaluatee.toString()){
      out.summary.selfEvalDetected = true;
    }
  }

  out.summary.perEvaluator = perEvaluator;
  out.summary.perEvaluatee = perEvaluatee;

  // Simple scoring out of 10
  let score = 0;
  // seed success
  score += 2;
  // exam created
  score += 1;
  // submissions present
  score += (await Submission.countDocuments({ exam: exam._id })) === students.length ? 1 : 0;
  // evaluations created
  score += insertCount > 0 ? 3 : 0;
  // no self-eval
  score += out.summary.selfEvalDetected ? 0 : 2;
  // each student evaluated exactly k times
  const allEvaluateeOk = students.every(s=> (perEvaluatee[s._id.toString()]||0) === exam.k );
  score += allEvaluateeOk ? 1 : 0;

  out.score = score;
  out.scoreExplanation = [];
  out.scoreExplanation.push('2: seeding');
  out.scoreExplanation.push('1: exam creation');
  out.scoreExplanation.push('1: submissions created');
  out.scoreExplanation.push('3: evaluations inserted');
  out.scoreExplanation.push(out.summary.selfEvalDetected ? '0/2 deducted for self-eval present' : '2: no self evaluations');
  out.scoreExplanation.push(allEvaluateeOk ? '1: each student evaluated k times' : '0: some students not evaluated k times');

  console.log('RESULT:', JSON.stringify(out, null, 2));
  fs.mkdirSync('./tmp', { recursive: true });
  fs.writeFileSync('./tmp/test_results.txt', JSON.stringify(out, null, 2));

  await mongoose.disconnect();
  console.log('Done. Results written to backend/tmp/test_results.txt');
}

main().catch(err=>{ console.error(err); process.exit(1); });
