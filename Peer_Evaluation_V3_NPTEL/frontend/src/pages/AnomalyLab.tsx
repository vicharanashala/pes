import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { FiArrowLeft, FiPlay, FiRefreshCw, FiSearch, FiShield, FiUser, FiAlertTriangle, FiCheckCircle } from "react-icons/fi";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const presets = [
  { label: "Balanced", marks: "5,5,5,5" },
  { label: "Suspicious", marks: "1,1,1,10" },
  { label: "Very Uneven", marks: "0,0,0,10" },
  { label: "Longer Pattern", marks: "0,0,0,0,0,10" },
];

const prettyJson = (value: unknown) => JSON.stringify(value, null, 2);

const parseMarks = (values: string[]) => values.map((value) => Number(value.trim()));

export default function AnomalyLab() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role") || "student";
  const userName = localStorage.getItem("userName") || "User";

  const [evaluationId, setEvaluationId] = useState("69dcb0f5e3e4248309fad04c");
  const [markCount, setMarkCount] = useState(4);
  const [marks, setMarks] = useState<string[]>(["1", "1", "1", "10"]);
  const [feedback, setFeedback] = useState("testing anomaly");
  const [loading, setLoading] = useState(false);
  const [responseData, setResponseData] = useState<any>(null);
  const [errorData, setErrorData] = useState<any>(null);
  const [statusData, setStatusData] = useState<any>(null);

  useEffect(() => {
    if (!token) navigate("/login");
  }, [token, navigate]);

  useEffect(() => {
    setMarks((current) => {
      if (markCount === current.length) return current;

      if (markCount > current.length) {
        return [...current, ...Array(markCount - current.length).fill("0")];
      }

      return current.slice(0, markCount);
    });
  }, [markCount]);

  const parsedMarks = useMemo(() => parseMarks(marks), [marks]);

  const headers = token
    ? {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      }
    : { "Content-Type": "application/json" };

  const runRequest = async (fn: () => Promise<any>) => {
    setLoading(true);
    setErrorData(null);
    try {
      const result = await fn();
      return result;
    } catch (err: any) {
      setErrorData({
        status: err?.response?.status,
        data: err?.response?.data || err?.message || "Request failed",
      });
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    const result = await runRequest(() =>
      axios.post(
        `http://localhost:${PORT}/api/student/dev/reset-evaluation`,
        { evaluationId },
        { headers }
      )
    );
    if (result) setResponseData(result.data);
  };

  const syncLengthRequest = async () =>
      axios.post(
        `http://localhost:${PORT}/api/student/dev/sync-evaluation-length`,
        {
          evaluationId,
          length: markCount,
        },
        { headers }
      );

  const handleSubmit = async () => {
    setLoading(true);
    setErrorData(null);

    try {
      const syncResult = await syncLengthRequest();

      const syncedCount = syncResult.data?.numQuestions;
      if (typeof syncedCount === "number" && syncedCount > 0) {
        setMarkCount(syncedCount);
      }

      const marksPayload = parseMarks(marks);
      const submitResult = await axios.post(
        `http://localhost:${PORT}/api/student/submit-peer-evaluation`,
        {
          evaluationId,
          marks: marksPayload,
          feedback,
        },
        { headers }
      );

      setResponseData({
        sync: syncResult.data,
        submit: submitResult.data,
      });
    } catch (err: any) {
      setErrorData({
        status: err?.response?.status,
        data: err?.response?.data || err?.message || "Request failed",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStatus = async () => {
    const result = await runRequest(() =>
      axios.get(
        `http://localhost:${PORT}/api/student/evaluation-status/${evaluationId}`,
        { headers }
      )
    );
    if (result) {
      setStatusData(result.data);
      const expectedCount = result.data?.evaluation?.exam?.numQuestions;
      if (typeof expectedCount === "number" && expectedCount > 0) {
        setMarkCount(expectedCount);
        const existingMarks = Array.isArray(result.data?.evaluation?.marks)
          ? result.data.evaluation.marks.map((mark: number) => String(mark))
          : [];
        setMarks(
          Array.from({ length: expectedCount }, (_, index) => existingMarks[index] ?? "0")
        );
      }
    }
  };

  const applyPreset = (presetMarks: string) => {
    const values = presetMarks.split(",").map((item) => item.trim());
    setMarkCount(values.length);
    setMarks(values);
  };

  const updateMark = (index: number, value: string) => {
    setMarks((current) => {
      const next = [...current];
      next[index] = value;
      return next;
    });
  };

  const isAdmin = role === "admin";

  return (
    <div className="min-h-screen relative overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(124,58,237,0.18),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(236,72,153,0.14),_transparent_24%),linear-gradient(135deg,_#fffaf2_0%,_#fef3c7_100%)] text-slate-900">
      <div className="absolute inset-0 pointer-events-none opacity-60">
        <div className="absolute -top-24 left-8 h-72 w-72 rounded-full bg-violet-300/40 blur-3xl" />
        <div className="absolute top-24 right-0 h-80 w-80 rounded-full bg-pink-300/30 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-96 w-96 rounded-full bg-amber-200/35 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between gap-4 rounded-3xl border border-white/60 bg-white/70 px-5 py-4 shadow-xl backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/dashboard")}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-200 bg-white text-violet-700 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <FiArrowLeft className="text-xl" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-violet-500">Testing Console</p>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Anomaly Lab</h1>
            </div>
          </div>

          <div className="hidden items-center gap-3 rounded-2xl bg-slate-900 px-4 py-2 text-white md:flex">
            {isAdmin ? <FiShield className="text-lg" /> : <FiUser className="text-lg" />}
            <div className="text-sm">
              <div className="font-semibold">{userName}</div>
              <div className="opacity-80 capitalize">{role} mode</div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-700">Step 1: Reset</span>
              <span className="rounded-full bg-pink-100 px-3 py-1 text-sm font-semibold text-pink-700">Step 2: Submit</span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-700">Step 3: Verify</span>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <label className="space-y-2 md:col-span-2">
                <span className="text-sm font-semibold text-slate-700">Evaluation ID</span>
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <FiSearch className="text-slate-400" />
                  <input
                    value={evaluationId}
                    onChange={(e) => setEvaluationId(e.target.value)}
                    className="w-full bg-transparent text-sm outline-none"
                    placeholder="Paste evaluation id"
                  />
                </div>
              </label>

              <label className="space-y-2 md:col-span-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-700">Mark Length</span>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Count</span>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={markCount}
                      onChange={(e) => setMarkCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-20 bg-transparent text-sm font-semibold outline-none"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  If you click Check Status, this lab will sync to the evaluation's expected length.
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {marks.map((mark, index) => (
                    <label key={index} className="space-y-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Q{index + 1}</span>
                      <input
                        type="number"
                        value={mark}
                        onChange={(e) => updateMark(index, e.target.value)}
                        className="w-full bg-transparent text-sm outline-none"
                        placeholder="Marks"
                      />
                    </label>
                  ))}
                </div>
                <p className="text-xs text-slate-500">Parsed as numbers: [{parsedMarks.join(", ")}]</p>
              </label>

              <label className="space-y-2 md:col-span-2">
                <span className="text-sm font-semibold text-slate-700">Feedback</span>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400"
                  placeholder="Optional feedback"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={handleReset}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-2xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FiRefreshCw /> Reset
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FiPlay /> Submit
              </button>
              <button
                onClick={() => {
                  setMarkCount(4);
                  setMarks(["1", "1", "1", "10"]);
                }}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reset Marks UI
              </button>
              <button
                onClick={handleCheckStatus}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-2xl bg-pink-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FiCheckCircle /> Check Status
              </button>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => applyPreset(preset.marks)}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Preset</div>
                  <div className="mt-1 font-bold text-slate-900">{preset.label}</div>
                  <div className="text-xs text-slate-500">{preset.marks}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[2rem] border border-white/70 bg-slate-950 p-6 text-white shadow-2xl">
              <div className="mb-4 flex items-center gap-3">
                <FiAlertTriangle className="text-2xl text-amber-300" />
                <h2 className="text-xl font-bold">How to test</h2>
              </div>
              <ol className="space-y-3 text-sm leading-6 text-slate-200">
                <li>1. Click Reset to make the evaluation pending again.</li>
                <li>2. Click one preset or type your own marks.</li>
                <li>3. Click Submit and inspect the anomaly response.</li>
                <li>4. Click Check Status to view stored flags.</li>
                <li>5. Log in as admin and repeat Check Status to confirm admin access.</li>
              </ol>
            </div>

            <div className="rounded-[2rem] border border-violet-100 bg-white/80 p-6 shadow-2xl backdrop-blur-xl">
              <div className="mb-3 flex items-center gap-2 text-violet-700">
                <FiCheckCircle />
                <h2 className="text-lg font-bold">Submit response</h2>
              </div>
              <pre className="max-h-72 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-5 text-emerald-200">
                {responseData ? prettyJson(responseData) : "No submit/reset response yet."}
              </pre>
            </div>

            <div className="rounded-[2rem] border border-amber-100 bg-white/80 p-6 shadow-2xl backdrop-blur-xl">
              <div className="mb-3 flex items-center gap-2 text-amber-700">
                <FiShield />
                <h2 className="text-lg font-bold">Status response</h2>
              </div>
              <pre className="max-h-72 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-5 text-amber-200">
                {statusData ? prettyJson(statusData) : "No status response yet."}
              </pre>
            </div>

            <div className="rounded-[2rem] border border-rose-100 bg-white/80 p-6 shadow-2xl backdrop-blur-xl">
              <div className="mb-3 flex items-center gap-2 text-rose-700">
                <FiAlertTriangle />
                <h2 className="text-lg font-bold">Errors</h2>
              </div>
              <pre className="max-h-64 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs leading-5 text-rose-200">
                {errorData ? prettyJson(errorData) : "No errors yet."}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
