const EvaluationTask = require('../models/EvaluationTask');
const Student = require('../models/Student');

// Sample controller to assign an initial paper
exports.assignPaper = async (req, res) => {
  try {
    const { submissionId, studentId, deadline } = req.body;

    const student = await Student.findOne({ studentId });
    if (!student) return res.status(404).json({ message: "Student not found." });

    if (student.isRestricted) {
      return res.status(400).json({ message: "Student is restricted from taking new assignments." });
    }

    const newTask = new EvaluationTask({
      submissionId,
      assignedTo: student._id,
      deadline
    });

    await newTask.save();
    
    // Increment load
    student.assignedEvaluationsCount += 1;
    await student.save();

    res.status(201).json({ message: "Paper successfully assigned.", task: newTask });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Sample controller to mark paper as completed
exports.completeEvaluation = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await EvaluationTask.findById(taskId);
    if (!task || task.status !== 'pending') {
      return res.status(400).json({ message: "Invalid or already completed task." });
    }

    task.status = 'completed';
    await task.save();

    // Decrease load, increase completed count
    const student = await Student.findById(task.assignedTo);
    student.assignedEvaluationsCount = Math.max(0, student.assignedEvaluationsCount - 1);
    student.completedTasks += 1;
    await student.save();

    res.status(200).json({ message: "Evaluation marked as complete." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
