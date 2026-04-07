import { useState, useEffect } from 'react';

const TaskCard = ({ task, onStart }: { task: any, onStart: (task: any) => void }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'overdue'>('normal');

  useEffect(() => {
    // If no deadline, fallback to standard text
    if (!task.deadline) {
        setTimeLeft('No deadline');
        return;
    }

    const timer = setInterval(() => {
      const diff = new Date(task.deadline).getTime() - new Date().getTime();
      if (diff <= 0) {
        setTimeLeft('OVERDUE');
        setUrgency('overdue');
        clearInterval(timer);
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${mins}m ${secs}s left`);
        if (hours < 12) setUrgency('urgent');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [task.deadline]);

  let cardStyle = 'border-gray-200 bg-white hover:shadow-md';
  let badgeStyle = 'bg-gray-100 text-gray-700';
  if (urgency === 'overdue') {
      cardStyle = 'border-red-500 bg-red-50 shadow-md ring-2 ring-red-200';
      badgeStyle = 'bg-red-600 text-white animate-pulse shadow-sm';
  } else if (urgency === 'urgent') {
      cardStyle = 'border-yellow-400 bg-yellow-50 shadow-md ring-2 ring-yellow-100';
      badgeStyle = 'bg-yellow-500 text-white shadow-sm';
  }

  return (
    <div className={`p-4 mb-4 border-2 rounded-xl transition-all duration-300 ${cardStyle}`}>
      <div className="flex justify-between items-start mb-3">
        <div>
          <h4 className="font-bold text-gray-800 text-lg">Paper: {task.submissionId || task._id.slice(0,8)}</h4>
          {task.reassigned && (
            <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full font-bold inline-block mt-1 border border-yellow-300 shadow-sm uppercase tracking-wide" title="Prior evaluator missed their deadline.">
              ⚠️ Reassigned Task
            </span>
          )}
        </div>
        <div className={`px-3 py-1 rounded-full font-bold text-sm ${badgeStyle}`}>
          {timeLeft}
        </div>
      </div>
      <button onClick={() => onStart(task)} className="mt-2 text-white font-semibold px-4 py-2 rounded-lg w-full transition shadow hover:shadow-md" style={{ backgroundColor: '#4B0082' }}>
        Start Evaluation
      </button>
    </div>
  );
};
export default TaskCard;
