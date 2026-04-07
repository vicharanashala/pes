import { useEffect, useState } from 'react';

export type StudentTaskCardData = {
  _id: string;
  submissionId: string | null;
  deadline: string;
  status?: 'pending' | 'completed' | 'overdue' | 'escalated' | string;
  reassigned?: boolean;
  reassignmentCount?: number;
};

const TaskCard = ({
  task,
  onStart,
  darkMode = false,
}: {
  task: StudentTaskCardData;
  onStart: (task: StudentTaskCardData) => void;
  darkMode?: boolean;
}) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'overdue'>('normal');

  useEffect(() => {
    if (!task.deadline) {
      setTimeLeft('No deadline');
      return;
    }

    const checkTimer = () => {
      const diff = new Date(task.deadline).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('OVERDUE');
        setUrgency('overdue');
        return;
      }

      const totalHours = Math.floor(diff / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);
      setTimeLeft(`${totalHours}h ${mins}m ${secs}s left`);
      setUrgency(totalHours < 12 ? 'urgent' : 'normal');
    };

    checkTimer();
    const timer = window.setInterval(checkTimer, 1000);
    return () => window.clearInterval(timer);
  }, [task.deadline]);

  const reassignmentCount = task.reassignmentCount || 0;
  const isReassigned = reassignmentCount > 0 || Boolean(task.reassigned);
  const isEscalated = task.status === 'escalated';
  const isOverdue = urgency === 'overdue' || task.status === 'overdue';

  let currentStatus = task.status ? task.status.charAt(0).toUpperCase() + task.status.slice(1) : 'Pending';
  if (isEscalated) currentStatus = 'Escalated';
  else if (isOverdue && currentStatus !== 'Completed') currentStatus = 'Overdue';
  else if (isReassigned && currentStatus !== 'Completed' && currentStatus !== 'Overdue') currentStatus = 'Reassigned';

  const formatDeadline = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const baseCardStyle = darkMode
    ? 'border-slate-700 bg-slate-900/80 text-slate-100 hover:shadow-xl'
    : 'border-gray-200 bg-white text-slate-800 hover:shadow-md';
  let cardStyle = baseCardStyle;
  let badgeStyle = darkMode ? 'bg-slate-700 text-slate-100' : 'bg-gray-100 text-gray-700';

  if (isEscalated) {
    cardStyle = darkMode
      ? 'border-rose-700 bg-rose-950/50 text-rose-50 shadow-md ring-2 ring-rose-900'
      : 'border-rose-600 bg-rose-100 text-rose-950 shadow-md ring-2 ring-rose-200';
    badgeStyle = 'bg-rose-700 text-white shadow-sm';
  } else if (isOverdue) {
    cardStyle = darkMode
      ? 'border-red-500 bg-red-950/40 text-red-50 shadow-md ring-2 ring-red-900'
      : 'border-red-500 bg-red-50 text-red-950 shadow-md ring-2 ring-red-200';
    badgeStyle = 'bg-red-600 text-white animate-pulse shadow-sm';
  } else if (urgency === 'urgent') {
    cardStyle = darkMode
      ? 'border-yellow-500 bg-yellow-950/30 text-yellow-50 shadow-md ring-2 ring-yellow-900/70'
      : 'border-yellow-400 bg-yellow-50 text-yellow-950 shadow-md ring-2 ring-yellow-100';
    badgeStyle = 'bg-yellow-500 text-white shadow-sm';
  } else if (isReassigned) {
    cardStyle = darkMode
      ? 'border-violet-500 bg-violet-950/25 text-violet-50 shadow-md'
      : 'border-violet-300 bg-violet-50 text-violet-950 shadow-md';
  }

  return (
    <div className={`p-4 mb-4 border-2 rounded-xl transition-all duration-300 ${cardStyle}`}>
      <div className="flex justify-between items-start gap-4 mb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h4 className={`font-bold text-lg ${darkMode ? 'text-slate-50' : 'text-gray-800'}`}>
              Submission ID: {task.submissionId || task._id.slice(0, 8) || 'N/A'}
            </h4>
            {isEscalated && (
              <span
                className={`text-xs px-2 py-1 rounded-full font-bold uppercase tracking-wide border ${
                  darkMode
                    ? 'bg-rose-900/70 text-rose-100 border-rose-500'
                    : 'bg-rose-200 text-rose-900 border-rose-400'
                }`}
              >
                Escalated
              </span>
            )}
            {isReassigned && (
              <span
                className={`text-xs px-2 py-1 rounded-full font-bold uppercase tracking-wide border ${
                  darkMode
                    ? 'bg-violet-900/60 text-violet-100 border-violet-500'
                    : 'bg-violet-100 text-violet-800 border-violet-300'
                }`}
              >
                Reassigned Task
              </span>
            )}
          </div>
          <div className={`text-sm mt-1 ${darkMode ? 'text-slate-300' : 'text-gray-600'}`}>
            <span className="font-semibold">Deadline:</span> {formatDeadline(task.deadline)}
          </div>
          <div className={`text-sm mt-1 ${darkMode ? 'text-slate-300' : 'text-gray-600'}`}>
            <span className="font-semibold">Status:</span> {currentStatus}
          </div>
          <div className={`text-sm mt-1 ${darkMode ? 'text-slate-300' : 'text-gray-600'}`}>
            <span className="font-semibold">Reassignments:</span> {reassignmentCount}
          </div>
          {isOverdue && !isEscalated && (
            <div className={`text-sm mt-2 font-semibold ${darkMode ? 'text-red-200' : 'text-red-700'}`}>
              Overdue - needs immediate attention
            </div>
          )}
          {isReassigned && (
            <div className={`text-sm mt-2 font-medium ${darkMode ? 'text-violet-200' : 'text-violet-700'}`}>
              This task was reassigned due to missed deadline.
            </div>
          )}
          {isEscalated && (
            <div className={`text-sm mt-2 font-medium ${darkMode ? 'text-rose-200' : 'text-rose-800'}`}>
              This task has been escalated and is no longer auto-reassigned.
            </div>
          )}
        </div>
        <div className={`px-3 py-1 rounded-full font-bold text-sm whitespace-nowrap ${badgeStyle}`}>
          {isEscalated ? 'Escalated' : timeLeft}
        </div>
      </div>
      <button
        onClick={() => onStart(task)}
        className="mt-3 text-white font-semibold px-4 py-2 rounded-lg w-full transition shadow hover:shadow-md disabled:bg-gray-400"
        style={{ backgroundColor: currentStatus === 'Completed' || isEscalated ? '#9CA3AF' : '#4B0082' }}
        disabled={currentStatus === 'Completed' || isEscalated}
      >
        {currentStatus === 'Completed' ? 'Completed' : isEscalated ? 'Escalated' : 'Start Evaluation'}
      </button>
    </div>
  );
};

export default TaskCard;
