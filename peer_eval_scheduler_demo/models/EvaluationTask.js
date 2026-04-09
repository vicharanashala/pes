const mongoose = require('mongoose');

const evaluationTaskSchema = new mongoose.Schema({
  submissionId: { type: mongoose.Schema.Types.ObjectId, required: true }, // The paper to evaluate
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  
  status: { 
    type: String, 
    enum: ['pending', 'completed', 'overdue'], 
    default: 'pending' 
  },
  
  deadline: { type: Date, required: true },
  
  // To avoid cycles / loops (so a paper isn't reassigned to the same person)
  evaluatorsHistory: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
  
  reassignmentCount: { type: Number, default: 0 },
  
  // Optional flag to check if a reminder has been sent
  reminderSent: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('EvaluationTask', evaluationTaskSchema);
