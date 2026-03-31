import { useEffect, useState } from "react";
import { getAnalytics } from "../services/analytics";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

// Fill all missing dates between first and last with count: 0
function fillDateGaps(raw: { _id: string; count: number }[]) {
  if (!raw || raw.length === 0) return [];

  const map: Record<string, number> = {};
  raw.forEach(({ _id, count }) => {
    map[_id] = count;
  });

  const dates = raw.map((d) => new Date(d._id));
  const start = new Date(Math.min(...dates.map((d) => d.getTime())));
  const end = new Date(Math.max(...dates.map((d) => d.getTime())));

  // If only one date, pad 6 days before and after for visual context
  if (start.getTime() === end.getTime()) {
    start.setDate(start.getDate() - 6);
    end.setDate(end.getDate() + 6);
  }

  const result: { date: string; count: number }[] = [];
  const cursor = new Date(start);

  while (cursor <= end) {
    const key = cursor.toISOString().split("T")[0];
    result.push({ date: key, count: map[key] ?? 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  return result;
}

// Format date label: "Mar 20" instead of "2026-03-20"
function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Custom tooltip
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div
        style={{
          background: "white",
          border: "1px solid #ddd6fe",
          borderRadius: "12px",
          padding: "10px 14px",
          fontSize: "13px",
        }}
      >
        <p style={{ color: "#6b7280", marginBottom: 4 }}>{formatDate(label)}</p>
        <p style={{ color: "#7c3aed", fontWeight: 600 }}>
          {payload[0].value} submission{payload[0].value !== 1 ? "s" : ""}
        </p>
      </div>
    );
  }
  return null;
};

export default function Analytics() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    getAnalytics().then(setData);
  }, []);

  if (!data)
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-purple-200 border-t-purple-700 rounded-full animate-spin" />
          <p className="text-purple-700 font-medium">Loading analytics...</p>
        </div>
      </div>
    );

  const overviewData = [
    { name: "Submissions", value: data.totalSubmissions },
    { name: "Evaluations", value: data.totalEvaluations },
    { name: "Avg Score", value: data.avgScore },
  ];

  const timelineData = fillDateGaps(data.submissionsOverTime);
  const maxCount = Math.max(...timelineData.map((d) => d.count), 1);
  const peakDate = timelineData.find((d) => d.count === maxCount)?.date;

  return (
    <div className="min-h-screen bg-purple-50/30 p-4 sm:p-6 lg:p-8">

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-purple-900">
          Student Analytics Dashboard
        </h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">
          Monitor performance, trends, and evaluation quality
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {[
          { label: "Total Submissions", value: data.totalSubmissions, color: "text-purple-800" },
          { label: "Total Evaluations", value: data.totalEvaluations, color: "text-purple-800" },
          { label: "Completion Rate", value: `${data.completionRate}%`, color: "text-purple-800" },
          { label: "Average Score", value: data.avgScore, color: "text-purple-800" },
          { label: "Flagged Evaluations", value: data.flaggedCount, color: "text-red-500" },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl p-4 sm:p-5 border border-purple-100 hover:border-purple-300 hover:shadow-md transition-all duration-200"
          >
            <p className="text-xs sm:text-sm text-gray-500 leading-tight">{card.label}</p>
            <p className={`text-xl sm:text-2xl font-bold mt-1 ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Bar Chart */}
      <div className="mt-6 sm:mt-8 bg-white rounded-2xl p-4 sm:p-6 border border-purple-100">
        <h2 className="text-base sm:text-lg font-semibold text-purple-900 mb-4">
          Overview Chart
        </h2>
        <div className="w-full h-56 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overviewData} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
              <XAxis
                dataKey="name"
                tick={{ fill: "#6b21a8", fontSize: 12 }}
                axisLine={{ stroke: "#ddd6fe" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#9ca3af", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #ddd6fe",
                  fontSize: "13px",
                }}
                cursor={{ fill: "#f3e8ff" }}
              />
              <Bar dataKey="value" fill="#7c3aed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Line Chart — Submissions Over Time */}
      <div className="mt-6 sm:mt-8 bg-white rounded-2xl p-4 sm:p-6 border border-purple-100">

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-purple-900">
              Submissions Over Time
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Daily submission activity — zero-filled for continuous view
            </p>
          </div>
          {peakDate && maxCount > 0 && (
            <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200 rounded-xl px-3 py-1.5 self-start sm:self-auto">
              <span className="text-xs text-purple-500">Peak</span>
              <span className="text-xs font-semibold text-purple-800">
                {formatDate(peakDate)} — {maxCount}
              </span>
            </div>
          )}
        </div>

        {timelineData.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
            No submission data available yet.
          </div>
        ) : (
          <div className="w-full h-64 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={timelineData}
                margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="submissionGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDate}
                  tick={{ fill: "#6b21a8", fontSize: 11 }}
                  axisLine={{ stroke: "#ddd6fe" }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={24}
                />
                <Tooltip content={<CustomTooltip />} />

                {peakDate && maxCount > 1 && (
                  <ReferenceLine
                    x={peakDate}
                    stroke="#c4b5fd"
                    strokeDasharray="4 3"
                    label={{
                      value: "Peak",
                      position: "top",
                      fill: "#7c3aed",
                      fontSize: 11,
                    }}
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  dot={(props: any) => {
                    const { cx, cy, payload } = props;
                    if (payload.count === 0) return <g key={`dot-${cx}-${cy}`} />;
                    return (
                      <circle
                        key={`dot-${cx}-${cy}`}
                        cx={cx}
                        cy={cy}
                        r={5}
                        fill="#7c3aed"
                        stroke="white"
                        strokeWidth={2}
                      />
                    );
                  }}
                  activeDot={{ r: 7, fill: "#5b21b6", stroke: "white", strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Top Performers */}
      <div className="mt-6 sm:mt-8 bg-white rounded-2xl p-4 sm:p-6 border border-purple-100">
        <h2 className="text-base sm:text-lg font-semibold text-purple-900 mb-4 flex items-center gap-2">
          Top Performers
        </h2>

        {data.topPerformers.length === 0 ? (
          <p className="text-gray-400 text-sm">No performers data available yet.</p>
        ) : (
          <div className="space-y-2 sm:space-y-3">
            {data.topPerformers.map((user: any, index: number) => (
              <div
                key={user._id}
                className="flex justify-between items-center bg-purple-50 hover:bg-purple-100 transition-colors duration-150 p-3 sm:p-4 rounded-xl border border-purple-100"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-xs sm:text-sm font-bold
                      ${index === 0 ? "bg-yellow-100 text-yellow-700" :
                        index === 1 ? "bg-gray-100 text-gray-600" :
                        index === 2 ? "bg-orange-100 text-orange-600" :
                        "bg-purple-100 text-purple-700"}`}
                  >
                    #{index + 1}
                  </span>
                  <span className="text-sm sm:text-base text-gray-700">
                    User ID:{" "}
                    <span className="font-medium text-purple-800">
                      {user._id.slice(-6)}
                    </span>
                  </span>
                </div>
                <span className="text-sm sm:text-base font-semibold text-green-600 bg-green-50 px-2 py-1 rounded-lg border border-green-100">
                  {user.avgScore.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Anomaly Detection */}
      <div className="mt-6 sm:mt-8 mb-8 bg-white rounded-2xl p-4 sm:p-6 border border-purple-100">
        <h2 className="text-base sm:text-lg font-semibold text-red-600 mb-4 flex items-center gap-2">
           Anomaly Detection
        </h2>

        {data.anomalies.length === 0 ? (
          <div className="flex items-center gap-2 text-gray-500 text-sm">
            <span className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center text-green-600 text-xs">✓</span>
            No anomalies detected
          </div>
        ) : (
          <div className="space-y-2 sm:space-y-3">
            {data.anomalies.map((item: any, index: number) => (
              <div
                key={index}
                className="flex flex-col sm:flex-row sm:justify-between sm:items-center bg-red-50 p-3 sm:p-4 rounded-xl border border-red-200 gap-2 sm:gap-0"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-xs sm:text-sm text-gray-600">
                    Evaluator:{" "}
                    <span className="font-medium text-gray-800">
                      {item.evaluator.slice(-6)}
                    </span>
                  </span>
                  <span className="text-xs sm:text-sm text-gray-600">
                    Evaluatee:{" "}
                    <span className="font-medium text-gray-800">
                      {item.evaluatee.slice(-6)}
                    </span>
                  </span>
                </div>
                <span className="self-start sm:self-auto font-bold text-red-600 bg-red-100 px-3 py-1 rounded-lg text-sm">
                  {item.avgMarks.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
