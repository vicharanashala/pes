import React from 'react';

interface StatsProps {
  stats: {
    completedTasks: number;
    missedDeadlines: number;
    warnings: number;
    isRestricted: boolean;
  };
}

const AccountabilityStats: React.FC<StatsProps> = ({ stats }) => {
  if (!stats) return null;

  const isCritical = (stats.warnings || 0) >= 2 || stats.isRestricted;

  return (
    <div className={`p-5 rounded-xl shadow-sm border mb-6 flex flex-col gap-4 mt-4 transition-all duration-300 ${isCritical ? 'bg-red-50 border-red-300 shadow-md ring-2 ring-red-200' : 'bg-white border-gray-200'}`}>
      
      {isCritical && (
          <div className="bg-red-600 text-white font-bold p-3 rounded-lg text-center uppercase tracking-wider text-sm shadow-inner flex items-center justify-center gap-2">
              <span>⛔ RESTRICTED STATUS</span>
              <span className="font-normal normal-case text-xs text-red-100">- You have accumulated too many warnings.</span>
          </div>
      )}

      <div className="flex gap-6 w-full">
        {/* Fallback to stats fields or their defaults */}
        <div className="flex-1 text-center">
            <div className="text-3xl font-bold text-green-600">{stats.completedTasks || 0}</div>
            <div className="text-xs font-semibold uppercase text-gray-500 mt-1">Completed</div>
        </div>
        <div className="w-px bg-gray-300"></div>
        <div className="flex-1 text-center">
            <div className={`text-3xl font-bold ${(stats.missedDeadlines || 0) > 0 ? 'text-red-500' : 'text-gray-800'}`}>
                {stats.missedDeadlines || 0}
            </div>
            <div className="text-xs font-semibold uppercase text-gray-500 mt-1">Missed</div>
        </div>
        <div className="w-px bg-gray-300"></div>
        <div className="flex-1 text-center">
            <div className={`text-3xl font-bold ${(stats.warnings || 0) >= 2 ? 'text-red-600 animate-pulse' : (stats.warnings || 0) === 1 ? 'text-yellow-500' : 'text-gray-800'}`}>
                {stats.warnings || 0}
            </div>
            <div className="text-xs font-semibold uppercase text-gray-500 mt-1">Warnings</div>
        </div>
      </div>
    </div>
  );
};
export default AccountabilityStats;
