import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import AccountabilityStats from './AccountabilityStats';
import TaskCard from './TaskCard';
import { useNavigate } from 'react-router-dom';

interface DashboardOverviewProps {
  darkMode: boolean;
}

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const DashboardOverview: React.FC<DashboardOverviewProps> = ({ darkMode }) => {
  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  const { data: profile } = useQuery({
    queryKey: ['studentProfile'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    },
  });

  const { data: exams = [], isLoading: examsLoading } = useQuery({
    queryKey: ['upcomingExams'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/exams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data?.exams || [];
    },
  });

  const { data: evaluations = [], isLoading: evalsLoading } = useQuery({
    queryKey: ['pendingEvaluations'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/pending-evaluations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data?.evaluations || data?.evaluatees || [];
    },
  });

  const { data: results = [], isLoading: resultsLoading } = useQuery({
    queryKey: ['evaluationResults'],
    queryFn: async () => {
      const { data } = await axios.get(`http://localhost:${PORT}/api/student/results`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data?.results || [];
    },
  });

  const palette = darkMode ? {
    background: '#16213E',
    card: '#1A1A2E',
    text: '#E0E0E0',
    muted: '#B0BEC5',
    border: '#3F51B5',
    shadow: 'rgba(0, 0, 0, 0.4)',
  } : {
    background: '#FFFBF6',
    card: '#FFFAF2',
    text: '#4B0082',
    muted: '#A9A9A9',
    border: '#F0E6EF',
    shadow: 'rgba(128, 0, 128, 0.08)',
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: palette.card,
    borderColor: palette.border,
    color: palette.text,
    boxShadow: `0 4px 20px ${palette.shadow}`,
  };

  const cardBeforeGradient = 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)';

  // --- DEMO OVERRIDE (For Project Demonstration) ---
  // Overriding actual backend data to demonstrate UI states (Warnings, Overdue, Near-Deadline)
  const displayProfile = { completedTasks: 12, missedDeadlines: 1, warnings: 2, isRestricted: true };
  const displayEvals = [
      {
        _id: '1',
        submissionId: 'SUB-A123',
        deadline: new Date(Date.now() - 3600000).toISOString(), // 1 hr overdue
        status: 'pending',
        reassignmentCount: 0,
        reassigned: false
      },
      {
        _id: '2',
        submissionId: 'SUB-B456',
        deadline: new Date(Date.now() + 7200000).toISOString(), // 2 hrs left (urgent)
        status: 'pending',
        reassignmentCount: 2,
        reassigned: true
      }
  ];
  // ------------------------------------------------

  return (
    <div>
      {/* Auto-Reassignment Accountability Widget */}
      <h2 className="text-lg font-bold mb-2 ml-1" style={{ color: palette.text }}>Your Standing</h2>
      <AccountabilityStats stats={displayProfile} />

      <div className="grid grid-cols-fill-minmax-300 gap-8 relative z-10 sm:grid-cols-1 sm:gap-5">
        {/* Upcoming Exams */}
        <div className="rounded-2xl p-8 border relative overflow-hidden transition-all duration-300 sm:p-5" style={cardStyle}>
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: cardBeforeGradient }}></div>
          <h3 className="mb-4 text-xl font-bold tracking-tight" style={{ color: palette.text }}>Upcoming Exams</h3>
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

      {/* Peer Evaluations */}
      <div className="rounded-2xl p-8 border relative overflow-hidden transition-all duration-300 sm:p-5" style={cardStyle}>
        <div className="absolute top-0 left-0 right-0 h-1" style={{ background: cardBeforeGradient }}></div>
        <h3 className="mb-4 text-xl font-bold tracking-tight" style={{ color: palette.text }}>Assigned Evaluation Tasks</h3>
        {evalsLoading ? (
          <p style={{ color: palette.muted }}>Loading...</p>
        ) : displayEvals.length === 0 ? (
          <p style={{ color: palette.muted }}>You are all caught up!</p>
        ) : (
          <div>
            <p className="mb-4 text-sm" style={{ color: palette.muted }}>You have {displayEvals.length} evaluation(s) pending.</p>
            {displayEvals.slice(0, 3).map((task: any) => (
              <TaskCard 
                key={task._id} 
                task={task} 
                onStart={() => navigate('/dashboard')} 
              />
            ))}
          </div>
        )}
      </div>

      {/* Recent Grades */}
      <div className="rounded-2xl p-8 border relative overflow-hidden transition-all duration-300 sm:p-5" style={cardStyle}>
        <div className="absolute top-0 left-0 right-0 h-1" style={{ background: cardBeforeGradient }}></div>
        <h3 className="mb-4 text-xl font-bold tracking-tight" style={{ color: palette.text }}>Recent Grades</h3>
        {resultsLoading ? (
          <p style={{ color: palette.muted }}>Loading...</p>
        ) : results.length === 0 ? (
          <p style={{ color: palette.muted }}>No evaluation results available.</p>
        ) : (
          <ul className="list-disc pl-5 space-y-2 text-base leading-relaxed" style={{ color: palette.muted }}>
            {results.slice(0, 3).map((r: any) => (
              <li key={r.exam._id}>
                {r.exam.courseName}: <span style={{ color: palette.text, fontWeight: 600 }}>{r.averageMarks}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
     </div>
    </div>
  );
};

export default DashboardOverview;
