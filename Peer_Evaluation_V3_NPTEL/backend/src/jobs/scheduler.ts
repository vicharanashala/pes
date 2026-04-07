import cron from 'node-cron';
import { Types } from 'mongoose';
import { Evaluation } from '../models/Evaluation.ts';
import { EvaluationService } from '../services/EvaluationService.ts';

export const initScheduler = () => {
    console.log('[Scheduler] Initializing cron jobs...');

    // Run every 10 seconds for faster demo/testing feedback.
    cron.schedule('*/10 * * * * *', async () => {
        console.log('[Scheduler] Running Auto-Reassignment check...');
        try {
            const now = new Date();

            // Step 1: first mark missed pending tasks as overdue so the UI can reflect the red state.
            const newlyOverdueTasks = await Evaluation.find({
                status: 'pending',
                deadline: { $lte: new Date() }
            });

            if (newlyOverdueTasks.length > 0) {
                console.log(`[Scheduler] Marking ${newlyOverdueTasks.length} task(s) as overdue.`);

                for (const task of newlyOverdueTasks) {
                    await EvaluationService.markTaskOverdue(task._id as unknown as Types.ObjectId);
                }
            }

            // Step 2: on the next scheduler cycle, pick up already-overdue tasks and reassign them.
            const overdueTasks = await Evaluation.find({
                status: 'overdue',
                deadline: { $lte: now }
            });

            if (overdueTasks.length === 0) {
                console.log('[Scheduler] No overdue evaluations ready for reassignment.');
                return;
            }

            console.log(`[Scheduler] Found ${overdueTasks.length} overdue task(s). Triggering reassignment...`);

            for (const task of overdueTasks) {
                await EvaluationService.reassignTask(task._id as unknown as Types.ObjectId);
            }
        } catch (error) {
            console.error('[Scheduler] Error during reassignment check:', error);
        }
    });
};
