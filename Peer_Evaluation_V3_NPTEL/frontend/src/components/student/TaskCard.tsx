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

    const checkTimer = () => {
      const diff = new Date(task.deadline).getTime() - new Date().getTime();
      if (diff <= 0) {
        setTimeLeft('OVERDUE');
        setUrgency('overdue');
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${mins}m ${secs}s left`);
        if (hours < 12) setUrgency('urgent');
        else setUrgency('normal');
      }
    };
    
    checkTimer();
    const timer = setInterval(checkTimer, 1000);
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

  const reassignmentCount = task.reassignmentCount || 0;
  
  let currentStatus = task.status ? task.status.charAt(0).toUpperCase() + task.status.slice(1) : 'Pending';
  if (urgency === 'overdue' && currentStatus !== 'Completed') currentStatus = 'Overdue';
  else if (task.reassigned && currentStatus !== 'Completed') currentStatus = 'Reassigned';

  const formatDeadline = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString(undefined, { 
      year: 'numeric', month: 'short', day: 'numeric', 
      hour: '2-digit', minute:'2-digit' 
    });
  };

  return (
    <div className={`p-4 mb-4 border-2 rounded-xl transition-all duration-300 ${cardStyle}`}>
      <div className="flex justify-between items-start mb-3">
        <div>
          <h4 className="font-bold text-gray-800 text-lg">Submission ID: {task.submissionId || task._id?.slice(0,8) || 'N/A'}</h4>
          <div className="text-sm text-gray-600 mt-1">
            <span className="font-semibold">Deadline:</span> {formatDeadline(task.deadline)}
          </div>
          <div className="text-sm text-gray-600 mt-1">
            <span className="font-semibold">Status:</span> {currentStatus}
          </div>
          {reassignmentCount > 0 && (
            <div className="text-sm text-gray-600 mt-1">
              <span className="font-semibold">Reassignments:</span> {reassignmentCount}
            </div>
          )}
          {task.reassigned && (
            <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full font-bold inline-block mt-2 border border-yellow-300 shadow-sm uppercase tracking-wide" title={`Prior evaluator missed their deadline. Reassigned ${reassignmentCount} times.`}>
              ⚠️ Reassigned Task
            </span>
          )}
        </div>
        <div className={`px-3 py-1 rounded-full font-bold text-sm ${badgeStyle}`}>
          {timeLeft}
        </div>
      </div>
      <button onClick={() => onStart(task)} className="mt-3 text-white font-semibold px-4 py-2 rounded-lg w-full transition shadow hover:shadow-md disabled:bg-gray-400" style={{ backgroundColor: currentStatus === 'Completed' ? '#9CA3AF' : '#4B0082' }} disabled={currentStatus === 'Completed'}>
        {currentStatus === 'Completed' ? 'Completed' : 'Start Evaluation'}
      </button>
    </div>
  );
};
export default TaskCard;
