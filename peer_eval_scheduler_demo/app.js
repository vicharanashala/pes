const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const initScheduler = require('./jobs/scheduler');
const evaluationController = require('./controllers/evaluationController');
const evaluationService = require('./services/evaluationService');
const Student = require('./models/Student');
const EvaluationTask = require('./models/EvaluationTask');
const Notification = require('./models/Notification');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Set up MongoDB Connection
// Note: We use an in-memory or generic local DB for testing. Ensure MongoDB is running locally.
mongoose.connect('mongodb://127.0.0.1:27017/peereval_demo').then(async () => {
    console.log('Connected to local MongoDB.');
    // Initialize scheduler
    initScheduler();
}).catch(err => {
    console.error('Failed to connect to MongoDB', err);
});

// Seed Initial Data Route for testing
app.post('/api/seed', async (req, res) => {
    try {
        await Student.deleteMany({});
        await EvaluationTask.deleteMany({});
        await Notification.deleteMany({});

        const s1 = await Student.create({ studentId: 'S001', name: 'Alice' });
        const s2 = await Student.create({ studentId: 'S002', name: 'Bob' });
        const s3 = await Student.create({ studentId: 'S003', name: 'Charlie' });

        res.json({ message: 'Database seeded with Alice, Bob, Charlie.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// API Routes
app.post('/api/tasks', evaluationController.assignPaper);
app.put('/api/tasks/:taskId/complete', evaluationController.completeEvaluation);

// Utility route to get all state for the dashboard
app.get('/api/state', async (req, res) => {
    try {
        const students = await Student.find() || [];
        const tasks = await EvaluationTask.find().populate('assignedTo') || [];
        const notifications = await Notification.find().populate('userId').sort({ createdAt: -1 }) || [];
        res.json({ students, tasks, notifications });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Utility Route to force cron behavior instantly
app.post('/api/test-cron', async (req, res) => {
    const now = new Date();
    const overdueTasks = await EvaluationTask.find({
        status: 'pending',
        deadline: { $lt: now }
    });

    let assigned = 0;
    for (const task of overdueTasks) {
        await evaluationService.reassignTask(task._id);
        assigned++;
    }
    res.json({ message: `Cron tested! Processed ${assigned} overdue task(s).` });
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
