import cron from 'node-cron';
import { Types } from 'mongoose';
import { Evaluation } from '../models/Evaluation.ts';
import { EvaluationService } from '../services/EvaluationService.ts';

export const initScheduler = () => {
    console.log('[Scheduler] Initializing cron jobs...');

    // Run every hour to check for overdue tasks
    // Used '* * * * *' for testing/demo per user implicit testing, but going with 1 minute right now to ensure rapid feedback internally if demoed:
    cron.schedule('* * * * *', async () => {
        console.log('[Scheduler] Running Auto-Reassignment check...');
        try {
            // Find all pending evaluations that have passed their deadline
            const overdueTasks = await Evaluation.find({
                status: 'pending',
                deadline: { $lte: new Date() }
            });

            if (overdueTasks.length === 0) {
                console.log('[Scheduler] No overdue evaluations found.');
                return;
            }

            console.log(`[Scheduler] Found ${overdueTasks.length} overdue tasks. Triggering reassignment...`);

            for (const task of overdueTasks) {
                await EvaluationService.reassignTask(task._id as unknown as Types.ObjectId);
            }
        } catch (error) {
            console.error('[Scheduler] Error during reassignment check:', error);
        }
    });
};
