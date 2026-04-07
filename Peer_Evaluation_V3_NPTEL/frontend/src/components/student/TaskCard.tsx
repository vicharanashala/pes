import React, { useState, useEffect } from 'react';

const TaskCard = ({ task, onStart }: { task: any, onStart: (task: any) => void }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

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
        setIsUrgent(true);
        clearInterval(timer);
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${mins}m ${secs}s left`);
        if (hours < 12) setIsUrgent(true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [task.deadline]);

  return (
    <div className={`p-4 mb-4 border-2 rounded-xl shadow-sm transition-all duration-300 ${isUrgent ? 'border-red-400 bg-red-50 hover:shadow-red-200' : 'border-gray-200 bg-white hover:shadow-md'}`}>
      <div className="flex justify-between items-start mb-3">
        <div>
          <h4 className="font-bold text-gray-800 text-lg">Paper: {task.submissionId}</h4>
          {task.reassigned && (
            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full font-medium inline-block mt-1 border border-blue-200 shadow-sm" title="Prior evaluator missed their deadline.">
              🔄 Reassigned to you
            </span>
          )}
        </div>
        <div className={`px-3 py-1 rounded-full font-bold text-sm shadow-sm ${isUrgent ? 'bg-red-500 text-white animate-pulse' : 'bg-gray-100 text-gray-700'}`}>
          {timeLeft}
        </div>
      </div>
      <button onClick={() => onStart(task)} className="mt-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg w-full hover:bg-blue-700 transition shadow hover:shadow-md">
        Start Evaluation
      </button>
    </div>
  );
};
export default TaskCard;
