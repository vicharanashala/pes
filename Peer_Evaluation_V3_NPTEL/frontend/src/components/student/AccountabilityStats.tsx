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

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 mb-6 flex gap-6 mt-4">
      {/* Fallback to stats fields or their defaults */}
      <div className="flex-1 text-center">
        <div className="text-3xl font-bold text-green-600">{stats.completedTasks || 0}</div>
        <div className="text-xs font-semibold uppercase text-gray-500 mt-1">Completed</div>
      </div>
      <div className="w-px bg-gray-200"></div>
      <div className="flex-1 text-center">
        <div className={`text-3xl font-bold ${(stats.missedDeadlines || 0) > 0 ? 'text-red-500' : 'text-gray-800'}`}>
            {stats.missedDeadlines || 0}
        </div>
        <div className="text-xs font-semibold uppercase text-gray-500 mt-1">Missed</div>
      </div>
      <div className="w-px bg-gray-200"></div>
      <div className="flex-1 text-center">
        <div className={`text-3xl font-bold ${(stats.warnings || 0) > 0 ? 'text-yellow-500' : 'text-gray-800'}`}>
            {stats.warnings || 0}
        </div>
        <div className="text-xs font-semibold uppercase text-gray-500 mt-1">Warnings</div>
      </div>
      {stats.isRestricted && (
        <>
          <div className="w-px bg-gray-200"></div>
          <div className="flex-1 text-center flex flex-col justify-center items-center">
            <span className="bg-red-100 text-red-700 text-xs font-bold px-3 py-1 rounded-full uppercase border border-red-200">
                Restricted
            </span>
          </div>
        </>
      )}
    </div>
  );
};
export default AccountabilityStats;
