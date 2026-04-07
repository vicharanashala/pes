# Peer Evaluation Frontend Design & Components

Based on your backend logic (Auto-reassignment, accountability, notifications), here is a complete architectural design and code implementation for a highly interactive and student-friendly React frontend.

---

## 1. Student Dashboard & 6. Accountability Visibility
The dashboard serves as the central hub. It clearly highlights urgent tasks with color coding and presents the user's accountability stats so they are aware of their standing.

```jsx
import React, { useState, useEffect } from 'react';
import TaskCard from './TaskCard';
import AccountabilityStats from './AccountabilityStats';

const StudentDashboard = () => {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulated API call
    setTimeout(() => {
      setTasks([
        { id: 'T001', submissionId: 'SUB-1042', deadline: new Date(Date.now() + 86400000), status: 'pending', reassigned: true },
        { id: 'T002', submissionId: 'SUB-2015', deadline: new Date(Date.now() + 400000), status: 'pending', reassigned: false }
      ]);
      setStats({ completedTasks: 4, missedDeadlines: 1, warnings: 1, isRestricted: false });
      setIsLoading(false);
    }, 1000);
  }, []);

  if (isLoading) return <div className="loader">Loading your dashboard...</div>;

  return (
    <div className="dashboard-container">
      <h2>My Dashboard</h2>
      
      {/* 6. Accountability Visibility */}
      <AccountabilityStats stats={stats} />

      <div className="task-list">
        <h3>Assigned Evaluations ({tasks.length})</h3>
        {tasks.length === 0 ? (
          <div className="empty-state">🎉 You have no pending tasks!</div>
        ) : (
          tasks.map(task => <TaskCard key={task.id} task={task} />)
        )}
      </div>
    </div>
  );
};
export default StudentDashboard;
```

---

## 2. Notifications UI & 4. Reassignment Awareness
A robust notification panel ensures students never miss a warning and are aware of the context behind their assigned papers (reassignment awareness).

```jsx
import React, { useState } from 'react';

const NotificationPanel = ({ notifications }) => {
  const [alerts, setAlerts] = useState(notifications);

  const markAsRead = (id) => {
    setAlerts(alerts.map(a => a.id === id ? { ...a, read: true } : a));
  };

  const getColor = (type) => {
    switch(type) {
      case 'info': return 'border-l-4 border-blue-500 bg-blue-50'; // 🔵 Info
      case 'warning': return 'border-l-4 border-yellow-500 bg-yellow-50'; // 🟡 Warning
      case 'escalation': return 'border-l-4 border-red-600 bg-red-50'; // 🔴 Escalation
      default: return 'border-l-4 border-gray-400 bg-gray-50';
    }
  };

  return (
    <div className="notification-panel">
      <h3>Notifications</h3>
      {alerts.length === 0 && <p className="text-gray-500">No new notifications.</p>}
      
      {alerts.map(alert => (
        <div key={alert.id} className={`p-4 mb-2 rounded shadow-sm flex justify-between ${getColor(alert.type)} ${alert.read ? 'opacity-50' : 'opacity-100'}`}>
          <div>
            <p className="font-semibold text-gray-800">{alert.message}</p>
            {/* 4. Reassignment Awareness Tooltip included via messaging context */}
            {alert.type === 'info' && alert.message.includes('reassignment') && (
              <span className="text-xs text-blue-700 block mt-1" title="This paper was given to you because the originally assigned student failed to review it in time.">
                ℹ️ System reassigned task
              </span>
            )}
          </div>
          {!alert.read && <button onClick={() => markAsRead(alert.id)} className="text-xs font-bold px-2">Mark Read</button>}
        </div>
      ))}
    </div>
  );
};
export default NotificationPanel;
```

---

## 3. Evaluation Interface & Progress Indication
A clean UI for submission. It ensures validation stops premature submissions and tracks layout progress.

```jsx
import React, { useState } from 'react';

const EvaluationForm = ({ task }) => {
  const [answers, setAnswers] = useState({ q1: '', q2: '', q3: '' });
  const [step, setStep] = useState(1);
  const totalSteps = 3;

  const handleNext = () => setStep(step + 1);
  const handlePrev = () => setStep(step - 1);
  
  const isCurrentStepValid = () => {
    if (step === 1) return answers.q1.length > 10;
    if (step === 2) return answers.q2.length > 10;
    return answers.q3.length > 10;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!answers.q1 || !answers.q2 || !answers.q3) {
      alert("⚠️ All fields are required."); // UX Feedback
      return;
    }
    // API Call
    alert("✅ Evaluation submitted successfully!");
  };

  return (
    <div className="evaluation-modal">
      <div className="header">
        <h4>Evaluating Submission: {task.submissionId}</h4>
        {/* Progress Bar */}
        <div className="progress-bar-container w-full bg-gray-200 h-2 mt-2 rounded">
          <div className="h-full bg-green-500 rounded" style={{ width: `${(step/totalSteps)*100}%` }}></div>
        </div>
        <p className="text-sm mt-1">Question {step} of {totalSteps}</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-4">
        {step === 1 && (
          <div>
            <label className="font-bold block mb-2">1. Code Quality Rubric (10+ chars required)</label>
            <textarea className="w-full border p-2" value={answers.q1} onChange={e => setAnswers({...answers, q1: e.target.value})} />
          </div>
        )}
        {step === 2 && ( /* ... q2 content ... */ <div/>)}
        {step === 3 && ( /* ... q3 content ... */ <div/>)}

        <div className="actions mt-4 flex justify-between">
          <button type="button" disabled={step === 1} onClick={handlePrev} className="bg-gray-300 px-4 py-2 rounded">Back</button>
          {step < totalSteps ? (
            <button type="button" disabled={!isCurrentStepValid()} onClick={handleNext} className="bg-blue-600 text-white px-4 py-2 rounded">Next</button>
          ) : (
            <button type="submit" disabled={!isCurrentStepValid()} className="bg-green-600 text-white px-4 py-2 rounded">Submit Eval</button>
          )}
        </div>
      </form>
    </div>
  );
};
export default EvaluationForm;
```

---

## TaskCard (Countdown Timers & Hot State)
Adding countdown timers makes deadlines significantly more tangible for students than just raw dates.

```jsx
import React, { useState, useEffect } from 'react';

const TaskCard = ({ task }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      const diff = new Date(task.deadline).getTime() - new Date().getTime();
      if (diff <= 0) {
        setTimeLeft('OVERDUE');
        setIsUrgent(true);
        clearInterval(timer);
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        setTimeLeft(`${hours}h ${mins}m remaining`);
        
        // Mark red if less than 12 hours left
        if (hours < 12) setIsUrgent(true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [task.deadline]);

  return (
    <div className={`p-4 mb-3 border rounded shadow-md ${isUrgent ? 'border-red-500 bg-red-50' : 'border-gray-200'}`}>
      <div className="flex justify-between items-start">
        <div>
          <h4 className="font-bold text-lg">Paper: {task.submissionId}</h4>
          {task.reassigned && (
            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded inline-block mb-1" title="Prior evaluator missed their deadline.">
              🔄 Reassigned to you
            </span>
          )}
        </div>
        <div className={`px-3 py-1 rounded font-bold text-sm ${isUrgent ? 'bg-red-500 text-white' : 'bg-gray-200 text-gray-800'}`}>
          {timeLeft}
        </div>
      </div>
      <button className="mt-3 bg-blue-600 text-white px-4 py-2 rounded w-full hover:bg-blue-700 transition">
        Start Evaluation
      </button>
    </div>
  );
};
export default TaskCard;
```

---

## 10. Explanation for Viva: How this UX enhances the System

When defining UI components, there's a strong correlation between design and system success (compliance). 

1. **Combating Procrastination & Enhancing Awareness**: 
   * A static target like `"Due: Oct 12th"` often gets ignored. By utilizing a **live ticking countdown timer** inside the `TaskCard`, and turning the entire card **Red (Urgent State)** when less than 12 hours remain, you create a psychological sense of urgency that directly reduces the `missedDeadlines` metric on your backend.
2. **Accountability Transparency**: 
   * The `AccountabilityStats` section prevents angry students from complaining about restrictions. If a student sees their "Warnings: 2/3" openly displayed alongside "Missed Deadlines: 2", the system mechanics are transparent. It establishes trust in the automated backend restrictions.
3. **Frictionless Evaluation via Pagination**: 
   * A giant block of 5 required rubric questions causes cognitive overload. The `EvaluationForm` component uses a progressive design (Step 1 of X). It heavily guides the student using front-end validation (`disabled` next buttons until standard string lengths are met), ensuring your backend receives high-quality data instead of blank submissions.
4. **Contextualizing Reassignment**:
   * If a student gets a sudden notification about a new paper in the middle of the week, they might be confused. By explicitly color-coding the notification with an `info` tag and a tooltip explaining that *"This task was reassigned due to a missed deadline"*, you clarify to the active student that the system works efficiently, increasing their trust in the peer evaluation platform.
