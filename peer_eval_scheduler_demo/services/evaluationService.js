const EvaluationTask = require('../models/EvaluationTask');
const Student = require('../models/Student');
const Notification = require('../models/Notification');

class EvaluationService {

  /**
   * Reassigns an overdue paper to another student using the "Least Load First" strategy.
   * Also applies accountability rules to the old student.
   */
  async reassignTask(taskId) {
    // 1. Fetch Task
    const task = await EvaluationTask.findById(taskId).populate('assignedTo');
    if (!task || task.status !== 'pending') return;

    const currentStudent = task.assignedTo;

    // 2. Prevent infinite reassignment loops
    if (task.reassignmentCount >= 3) {
      await this.escalateToTA(task);
      return;
    }

    // 3. Accountability System (Penalize old student)
    await this.applyAccountabilityPenalty(currentStudent);

    // 4. Update Task History (avoid assigning back to anyone who previously had it)
    task.evaluatorsHistory.push(currentStudent._id);

    // 5. Auto Reassignment Logic (Least Load First)
    const newAssignee = await this.findStudentForReassignment(task.evaluatorsHistory);

    if (!newAssignee) {
      await this.escalateToTA(task, "No eligible student found for reassignment.");
      return;
    }

    // 6. Complete Reassignment
    
    // Decrement load of old student
    await Student.findByIdAndUpdate(currentStudent._id, { $inc: { assignedEvaluationsCount: -1 } });
    
    // Increment load of new student
    await Student.findByIdAndUpdate(newAssignee._id, { $inc: { assignedEvaluationsCount: 1 } });

    // Update the task data
    task.assignedTo = newAssignee._id;
    task.reassignmentCount += 1;
    task.deadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000); // Give 3 more days
    task.reminderSent = false; // Reset reminder for new student

    await task.save();

    // 7. Notify new assignee
    await Notification.create({
      userId: newAssignee._id,
      message: "You have been assigned a new evaluation task due to a reassignment.",
      type: "info"
    });
  }

  /**
   * Select a new student based on:
   * 1. Not in evaluatorsHistory
   * 2. Not restricted (too many missed deadlines)
   * 3. Least assignedEvaluationsCount (Priority 1)
   * 4. Lesser missedDeadlines (Priority 2)
   */
  async findStudentForReassignment(evaluatorsHistory) {
    const students = await Student.find({
      _id: { $nin: evaluatorsHistory },
      isRestricted: false
    })
    .sort({
      assignedEvaluationsCount: 1, // Ascending (Least Load First)
      missedDeadlines: 1           // Ascending (Prefer fewer missed deadlines)
    })
    .limit(1);

    return students.length > 0 ? students[0] : null;
  }

  /**
   * Apply penalty rules when deadlines are missed
   */
  async applyAccountabilityPenalty(student) {
    student.missedDeadlines += 1;

    let warningMessage = "";
    let warningType = "warning";

    if (student.missedDeadlines === 1) {
      student.warnings += 1;
      warningMessage = "Warning: You missed an evaluation deadline. Please be careful next time.";
    } 
    else if (student.missedDeadlines === 2) {
      student.warnings += 1;
      warningMessage = "Strong Warning: You have missed 2 deadlines. Further misses will restrict your privileges.";
      warningType = "escalation"; // Send a stronger warning
    } 
    else if (student.missedDeadlines >= 3) {
      student.isRestricted = true; // Restrict privileges
      warningMessage = "Notice: You missed 3+ deadlines. Your privileges have been restricted and the teacher has been notified.";
      warningType = "escalation";
    }

    await student.save();

    if (warningMessage) {
      await Notification.create({
        userId: student._id,
        message: warningMessage,
        type: warningType
      });
    }
  }

  /**
   * If task cannot be reassigned anymore, escalate to TA/teacher.
   */
  async escalateToTA(task, reason = "Maximum reassignment attempts reached.") {
    task.status = 'overdue';
    await task.save();

    // Here you would notify TA or Admin instead of a specific student
    // e.g., Sending email to TA or inserting specialized notification DB record.
    console.log(`[ESCALATION] Task ${task._id} escalated to TA. Reason: ${reason}`);
  }

}

module.exports = new EvaluationService();
