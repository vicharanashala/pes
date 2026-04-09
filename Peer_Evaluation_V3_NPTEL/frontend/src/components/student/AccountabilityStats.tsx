interface StatsProps {
  stats: {
    completedTasks: number;
    missedDeadlines: number;
    warnings: number;
    isRestricted: boolean;
  };
  darkMode?: boolean;
}

const AccountabilityStats = ({ stats, darkMode = false }: StatsProps) => {
  if (!stats) return null;

  const warnings = stats.warnings || 0;
  const missedDeadlines = stats.missedDeadlines || 0;
  const isRestricted = Boolean(stats.isRestricted);

  const panelTone = isRestricted
    ? darkMode
      ? 'bg-red-950/40 border-red-700 text-red-50'
      : 'bg-red-50 border-red-300 text-red-950'
    : warnings > 0 || missedDeadlines > 0
      ? darkMode
        ? 'bg-yellow-950/30 border-yellow-700 text-yellow-50'
        : 'bg-yellow-50 border-yellow-300 text-yellow-950'
      : darkMode
        ? 'bg-emerald-950/30 border-emerald-700 text-emerald-50'
        : 'bg-emerald-50 border-emerald-300 text-emerald-950';

  const statusLabel = isRestricted ? 'Restricted' : warnings > 0 || missedDeadlines > 0 ? 'Warning' : 'Good';
  const statusDot = isRestricted ? 'bg-red-500' : warnings > 0 || missedDeadlines > 0 ? 'bg-yellow-500' : 'bg-green-500';

  const valueTone = (level: 'good' | 'warning' | 'critical') => {
    if (level === 'critical') return 'text-red-500';
    if (level === 'warning') return 'text-yellow-500';
    return 'text-green-500';
  };

  return (
    <div className={`p-5 rounded-xl shadow-sm border mb-6 flex flex-col gap-4 mt-4 transition-all duration-300 ${panelTone}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider opacity-80">Accountability Status</p>
          <h3 className="text-2xl font-bold mt-1">{statusLabel}</h3>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className={`w-3 h-3 rounded-full ${statusDot}`}></span>
          <span>{isRestricted ? 'Restricted from further assignment' : 'Current standing'}</span>
        </div>
      </div>

      {isRestricted && (
        <div className={`font-bold p-3 rounded-lg text-center uppercase tracking-wider text-sm ${darkMode ? 'bg-red-900/70 text-red-50' : 'bg-red-600 text-white'}`}>
          Restricted status triggered because warnings exceeded the allowed threshold.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 w-full">
        <div className={`rounded-xl p-4 border ${darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-white/60 bg-white/70'}`}>
          <div className={`text-3xl font-bold ${valueTone('good')}`}>{stats.completedTasks || 0}</div>
          <div className="text-xs font-semibold uppercase mt-1 opacity-75">Completed Evaluations</div>
        </div>
        <div className={`rounded-xl p-4 border ${darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-white/60 bg-white/70'}`}>
          <div className={`text-3xl font-bold ${valueTone(missedDeadlines > 1 ? 'critical' : missedDeadlines > 0 ? 'warning' : 'good')}`}>
            {missedDeadlines}
          </div>
          <div className="text-xs font-semibold uppercase mt-1 opacity-75">Missed Deadlines</div>
        </div>
        <div className={`rounded-xl p-4 border ${darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-white/60 bg-white/70'}`}>
          <div className={`text-3xl font-bold ${valueTone(isRestricted ? 'critical' : warnings > 0 ? 'warning' : 'good')}`}>
            {warnings}
          </div>
          <div className="text-xs font-semibold uppercase mt-1 opacity-75">Warnings</div>
        </div>
        <div className={`rounded-xl p-4 border ${darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-white/60 bg-white/70'}`}>
          <div className={`text-2xl font-bold ${valueTone(isRestricted ? 'critical' : 'good')}`}>
            {isRestricted ? 'Restricted' : 'Active'}
          </div>
          <div className="text-xs font-semibold uppercase mt-1 opacity-75">Assignment Access</div>
        </div>
      </div>
    </div>
  );
};

export default AccountabilityStats;
