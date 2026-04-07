const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  studentId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  
  // Tracking load for "Least Load First"
  assignedEvaluationsCount: { type: Number, default: 0 },
  
  // Accountability Trackers
  completedTasks: { type: Number, default: 0 },
  missedDeadlines: { type: Number, default: 0 },
  warnings: { type: Number, default: 0 },
  
  // High number of misses leads to restricted privileges
  isRestricted: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
