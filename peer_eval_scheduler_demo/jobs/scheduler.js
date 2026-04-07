const cron = require('node-cron');
const EvaluationTask = require('../models/EvaluationTask');
const Notification = require('../models/Notification');
const evaluationService = require('../services/evaluationService');

const initScheduler = () => {
  // Run this job every hour (adjust cron schedule based on needs)
  cron.schedule('0 * * * *', async () => {
    console.log('[Scheduler] Running deadline and reminder checks...');

    try {
      const now = new Date();

      // --- 1. HANDLE DEADLINES (REASSIGNMENT) ---
      // Find all pending tasks where the deadline has passed
      const overdueTasks = await EvaluationTask.find({
        status: 'pending',
        deadline: { $lt: now }
      });

      for (const task of overdueTasks) {
        console.log(`[Scheduler] Initiating reassignment for Task: ${task._id}`);
        await evaluationService.reassignTask(task._id);
      }

      // --- 2. OPTIONAL ENHANCEMENT: SEND REMINDERS ---
      // Find tasks due within the next 24 hours that haven't been reminded yet
      const deadlineThreshold = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now
      
      const upcomingTasks = await EvaluationTask.find({
        status: 'pending',
        deadline: { $gt: now, $lt: deadlineThreshold },
        reminderSent: false
      });

      for (const task of upcomingTasks) {
        await Notification.create({
          userId: task.assignedTo,
          message: "Reminder: You have an evaluation task due within 24 hours.",
          type: "info"
        });

        task.reminderSent = true;
        await task.save();
      }

    } catch (err) {
      console.error('[Scheduler Error]', err);
    }
  });

  console.log('[Scheduler] Initialized.');
};

module.exports = initScheduler;
