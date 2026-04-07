import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import AccountabilityStats from './AccountabilityStats';
import TaskCard from './TaskCard';
import type { StudentTaskCardData } from './TaskCard';
import { useNavigate } from 'react-router-dom';
import type { CSSProperties } from 'react';

interface DashboardOverviewProps {
  darkMode: boolean;
}

type StudentProfile = {
  completedEvaluations?: number;
  missedDeadlines?: number;
  warnings?: number;
  isRestricted?: boolean;
};

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const DashboardOverview: React.FC<DashboardOverviewProps> = ({ darkMode }) => {
  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  const { data: profile, isLoading: profileLoading } = useQuery<StudentProfile>({
    queryKey: ['studentProfile'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    },
    enabled: !!token,
  });

  const { data: exams = [], isLoading: examsLoading } = useQuery<any[]>({
    queryKey: ['upcomingExams'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/exams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data?.exams || [];
    },
    enabled: !!token,
  });

  const { data: evaluations = [], isLoading: evalsLoading } = useQuery<StudentTaskCardData[]>({
    queryKey: ['pendingEvaluations'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/pending-evaluations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data?.evaluations || [];
    },
    enabled: !!token,
    refetchInterval: 10000,
  });

  const palette = darkMode
    ? {
        card: '#16213E',
        text: '#E0E0E0',
        muted: '#B0BEC5',
        border: '#3F51B5',
        shadow: 'rgba(0, 0, 0, 0.4)',
      }
    : {
        card: '#FFFAF2',
        text: '#4B0082',
        muted: '#A9A9A9',
        border: '#F0E6EF',
        shadow: 'rgba(128, 0, 128, 0.08)',
      };

  const cardStyle: CSSProperties = {
    backgroundColor: palette.card,
    borderColor: palette.border,
    color: palette.text,
    boxShadow: `0 4px 20px ${palette.shadow}`,
  };

  const cardBeforeGradient = 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)';

  const accountabilityStats = {
    completedTasks: profile?.completedEvaluations || 0,
    missedDeadlines: profile?.missedDeadlines || 0,
    warnings: profile?.warnings || 0,
    isRestricted: Boolean(profile?.isRestricted),
  };

  const overdueTasks = evaluations.filter((task) => {
    if (!task.deadline) return false;
    const deadlinePassed = new Date(task.deadline).getTime() < Date.now();
    return deadlinePassed && (task.status === 'pending' || task.status === 'overdue');
  });

  const activeTasks = evaluations.filter((task) => !overdueTasks.some((overdueTask) => overdueTask._id === task._id));

  const handleStartEvaluation = () => {
    navigate('/dashboard?tab=peerEvaluation');
  };

  return (
    <div>
      <h2 className="text-lg font-bold mb-2 ml-1" style={{ color: palette.text }}>
        Student Accountability
      </h2>
      {profileLoading ? (
        <div className="rounded-2xl p-6 border mb-6" style={cardStyle}>
          <p style={{ color: palette.muted }}>Loading accountability data...</p>
        </div>
      ) : (
        <AccountabilityStats stats={accountabilityStats} darkMode={darkMode} />
      )}

      {!evalsLoading && overdueTasks.length > 0 && (
        <div
          className="rounded-2xl p-8 border relative overflow-hidden transition-all duration-300 mb-6 sm:p-5"
          style={{
            ...cardStyle,
            backgroundColor: darkMode ? '#450a0a' : '#fef2f2',
            borderColor: darkMode ? '#b91c1c' : '#ef4444',
            boxShadow: darkMode ? '0 8px 30px rgba(127, 29, 29, 0.35)' : '0 8px 30px rgba(239, 68, 68, 0.18)',
          }}
        >
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: 'linear-gradient(90deg, #dc2626 0%, #7f1d1d 100%)' }}></div>
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-xl font-bold tracking-tight" style={{ color: darkMode ? '#fee2e2' : '#991b1b' }}>
                Overdue Tasks
              </h3>
              <p className="text-sm mt-1" style={{ color: darkMode ? '#fecaca' : '#b91c1c' }}>
                Overdue tasks need immediate attention and are shown before your other assignments.
              </p>
            </div>
            <span
              className="px-3 py-1 rounded-full text-sm font-bold"
              style={{ backgroundColor: darkMode ? '#7f1d1d' : '#fee2e2', color: darkMode ? '#fee2e2' : '#991b1b' }}
            >
              {overdueTasks.length} overdue
            </span>
          </div>
          {overdueTasks.map((task) => (
            <TaskCard key={task._id} task={task} onStart={handleStartEvaluation} darkMode={darkMode} />
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 relative z-10 sm:gap-5">
        <div className="rounded-2xl p-8 border relative overflow-hidden transition-all duration-300 sm:p-5" style={cardStyle}>
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: cardBeforeGradient }}></div>
          <h3 className="mb-4 text-xl font-bold tracking-tight" style={{ color: palette.text }}>
            Upcoming Exams
          </h3>
          {examsLoading ? (
            <p style={{ color: palette.muted }}>Loading...</p>
          ) : exams.length === 0 ? (
            <p style={{ color: palette.muted }}>No upcoming exams</p>
          ) : (
            <ul className="list-disc pl-5 space-y-2 text-base leading-relaxed" style={{ color: palette.muted }}>
              {exams.slice(0, 3).map((exam: any) => (
                <li key={exam._id}>
                  {exam.title} - {new Date(exam.startTime).toLocaleString()}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl p-8 border relative overflow-hidden transition-all duration-300 sm:p-5 xl:col-span-2" style={cardStyle}>
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: cardBeforeGradient }}></div>
          <h3 className="mb-4 text-xl font-bold tracking-tight" style={{ color: palette.text }}>
            Assigned Evaluation Tasks
          </h3>
          {evalsLoading ? (
            <p style={{ color: palette.muted }}>Loading...</p>
          ) : evaluations.length === 0 ? (
            <p style={{ color: palette.muted }}>You are all caught up</p>
          ) : activeTasks.length === 0 ? (
            <p style={{ color: palette.muted }}>
              No non-overdue tasks right now. Focus on the overdue section above.
            </p>
          ) : (
            <div>
              <p className="mb-4 text-sm" style={{ color: palette.muted }}>
                You have {activeTasks.length} other active evaluation task(s).
              </p>
              {activeTasks.map((task) => (
                <TaskCard key={task._id} task={task} onStart={handleStartEvaluation} darkMode={darkMode} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardOverview;
