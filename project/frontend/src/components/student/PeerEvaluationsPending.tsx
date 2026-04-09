import { useEffect, useState } from "react";
import axios from "axios";
import { FaRegSmileBeam, FaRegPaperPlane, FaFlag } from "react-icons/fa";
import { BsStars } from "react-icons/bs";
import { PiExam } from "react-icons/pi";
import { MdWarningAmber, MdCheckCircle, MdClose } from "react-icons/md";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

type Props = {
  darkMode: boolean;
};

interface Evaluation {
  _id: string;
  exam: {
    _id: string;
    title: string;
    numQuestions: number;
    maxMarks: number[];
    questions: string[];
  };
  submissionId: string | null;
  pdfUrl: string | null;
  answerKeyUrl?: string | null;
}

interface FlagResult {
  message: string;
  status: "reassigned" | "no_one_available";
  reassignedTo: { name: string; email: string } | null;
}

const pastelColors = [
  "bg-gradient-to-br from-blue-100 to-blue-50",
  "bg-gradient-to-br from-purple-100 to-purple-50",
  "bg-gradient-to-br from-pink-100 to-pink-50",
  "bg-gradient-to-br from-yellow-100 to-yellow-50",
  "bg-gradient-to-br from-green-100 to-green-50",
  "bg-gradient-to-br from-orange-100 to-orange-50",
];

// ── FlagModal ────────────────────────────────────────────────────────────────
interface FlagModalProps {
  evalId: string;
  examTitle: string;
  darkMode: boolean;
  onClose: () => void;
  onFlagged: (evalId: string, result: FlagResult) => void;
}

const FlagModal = ({ evalId, examTitle, darkMode, onClose, onFlagged }: FlagModalProps) => {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!reason.trim()) {
      setError("Please describe why you are unsure before raising a flag.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(
        `http://localhost:${PORT}/api/student/reviewer-flag`,
        { evaluationId: evalId, reason: reason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      onFlagged(evalId, res.data as FlagResult);
    } catch (err: any) {
      setError(err.response?.data?.error || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center backdrop-blur-sm bg-black/50">
      <div className={`rounded-2xl shadow-2xl p-8 w-full max-w-md relative ${darkMode ? "bg-gray-900 text-white" : "bg-white text-gray-900"}`}>
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
          <MdClose size={22} />
        </button>
        <div className="flex items-center gap-3 mb-4">
          <FaFlag className="text-amber-500 text-2xl" />
          <h2 className="text-xl font-bold">Flag This Evaluation</h2>
        </div>
        <p className={`text-sm mb-4 ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
          You are flagging your assignment to evaluate <span className="font-semibold">"{examTitle}"</span>.
          Explain why you are unsure — the system will reassign it to another available peer, or escalate to a TA if no one is available.
        </p>
        <textarea
          className={`w-full rounded-xl border px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-amber-400 ${darkMode ? "bg-gray-800 text-white border-gray-600 placeholder-gray-400" : "bg-gray-50 text-gray-900 border-gray-300 placeholder-gray-400"}`}
          rows={5}
          placeholder="e.g. I cannot read the handwriting on Question 3, or I'm unfamiliar with the technique used..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {error && (
          <div className="mt-3 flex items-center gap-2 text-red-500 text-sm">
            <MdWarningAmber /> {error}
          </div>
        )}
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-300">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className={`px-5 py-2 rounded-xl text-sm font-semibold text-white flex items-center gap-2 transition ${submitting ? "bg-amber-300 cursor-not-allowed" : "bg-amber-500 hover:bg-amber-600"}`}
          >
            <FaFlag />
            {submitting ? "Raising Flag…" : "Raise Flag & Reassign"}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── FlagResultBanner ─────────────────────────────────────────────────────────
interface FlagResultBannerProps {
  result: FlagResult;
  onDismiss: () => void;
}

const FlagResultBanner = ({ result, onDismiss }: FlagResultBannerProps) => {
  const isReassigned = result.status === "reassigned";
  return (
    <div className={`fixed top-6 right-6 z-[70] max-w-sm rounded-2xl shadow-2xl p-5 border ${isReassigned ? "bg-green-50 border-green-300 text-green-800" : "bg-amber-50 border-amber-300 text-amber-800"}`}>
      <div className="flex items-start gap-3">
        {isReassigned
          ? <MdCheckCircle size={24} className="text-green-500 mt-0.5 shrink-0" />
          : <MdWarningAmber size={24} className="text-amber-500 mt-0.5 shrink-0" />
        }
        <div>
          <p className="font-semibold text-sm">{result.message}</p>
          {result.reassignedTo && (
            <p className="text-xs mt-1 opacity-80">
              New reviewer: {result.reassignedTo.name} ({result.reassignedTo.email})
            </p>
          )}
        </div>
        <button onClick={onDismiss} className="ml-auto text-gray-400 hover:text-gray-600 shrink-0">
          <MdClose size={18} />
        </button>
      </div>
    </div>
  );
};

// ── Main ─────────────────────────────────────────────────────────────────────
const PeerEvaluationsPending = ({ darkMode }: Props) => {
  const [pending, setPending] = useState<Evaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [openEval, setOpenEval] = useState<Evaluation | null>(null);
  const [marks, setMarks] = useState<(number | "")[]>([]);
  const [feedback, setFeedback] = useState("");
  const [submitStatus, setSubmitStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [markErrors, setMarkErrors] = useState<string[]>([]);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [answerKeyUrl, setAnswerKeyUrl] = useState<string | null>(null);

  const [flaggingEval, setFlaggingEval] = useState<Evaluation | null>(null);
  const [flagResult, setFlagResult] = useState<FlagResult | null>(null);

  useEffect(() => {
    const fetchPending = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(`http://localhost:${PORT}/api/student/pending-evaluations`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setPending(res.data.evaluations || []);
      } catch (err: any) {
        setError(err.response?.data?.error || err.response?.data?.message || "Failed to fetch pending evaluations");
      } finally {
        setLoading(false);
      }
    };
    fetchPending();
  }, []);


  const openEvaluation = async (ev: Evaluation) => {
    setOpenEval(ev);
    setMarks(Array(ev.exam.numQuestions).fill(""));
    setFeedback("");
    setSubmitStatus("idle");
    setMarkErrors(Array(ev.exam.numQuestions).fill(""));
    setPdfUrl(null);
    setAnswerKeyUrl(null);
    const token = localStorage.getItem("token");
    if (ev.submissionId) {
      try {
        const res = await fetch(`http://localhost:${PORT}/api/student/submission-pdf/${ev.submissionId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) setPdfUrl(URL.createObjectURL(await res.blob()));
      } catch {}
    }
    if (ev.answerKeyUrl) {
      try {
        const fullUrl = `http://localhost:${PORT}${ev.answerKeyUrl}`;
        const res = await fetch(fullUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setAnswerKeyUrl(URL.createObjectURL(await res.blob()));
      } catch {}
    }
  };

  const handleMarkChange = (idx: number, value: string) => {
    const newMarks = [...marks];
    const newErrors = [...markErrors];
    if (value === "") {
      newMarks[idx] = "";
      newErrors[idx] = "Please enter a value";
    } else {
      const num = Number(value);
      newMarks[idx] = num;
      newErrors[idx] = openEval && num > openEval.exam.maxMarks[idx]
        ? "Value greater than max marks"
        : num < 0 ? "Value cannot be negative" : "";
    }
    setMarks(newMarks);
    setMarkErrors(newErrors);
  };

  const isSubmitDisabled =
    submitStatus === "submitting" ||
    !openEval ||
    marks.length !== openEval.exam.numQuestions ||
    marks.some((m) => m === "" || typeof m !== "number") ||
    markErrors.some((e) => e);

  const handleCloseModal = () => {
    setOpenEval(null);
    setMarks([]); setFeedback(""); setSubmitStatus("idle"); setMarkErrors([]);
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    if (answerKeyUrl) URL.revokeObjectURL(answerKeyUrl);
    setPdfUrl(null); setAnswerKeyUrl(null);
  };

  const handleSubmit = async () => {
    if (!openEval || isSubmitDisabled) return;
    setSubmitStatus("submitting");
    try {
      const token = localStorage.getItem("token");
      await axios.post(`http://localhost:${PORT}/api/student/submit-peer-evaluation`, {
        evaluationId: openEval._id,
        marks: marks.map((m) => (m === "" ? 0 : m)),
        feedback,
      }, { headers: { Authorization: `Bearer ${token}` } });
      setSubmitStatus("success");
      setPending((prev) => prev.filter((ev) => ev._id !== openEval._id));
      handleCloseModal();
    } catch { setSubmitStatus("error"); }
  };

  const handleFlagClick = (ev: Evaluation) => {
    if (openEval?._id === ev._id) handleCloseModal();
    setFlaggingEval(ev);
  };

  const handleFlagged = (evalId: string, result: FlagResult) => {
    setFlaggingEval(null);
    setFlagResult(result);
    setPending((prev) => prev.filter((ev) => ev._id !== evalId));
    setTimeout(() => setFlagResult(null), 8000);
  };

  return (
    <div className={`p-10 w-full max-w-5xl space-y-8 relative ${darkMode ? "bg-gray-950 text-white" : "bg-white text-gray-900"}`}>
      <div className="flex items-center gap-3 mb-4">
        <FaRegSmileBeam className="text-4xl text-blue-400" />
        <h2 className="text-3xl font-bold">Pending Peer Evaluations</h2>
      </div>

      {/* Info banner */}
      <div className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2 ${darkMode ? "bg-amber-900/30 border-amber-700 text-amber-200" : "bg-amber-50 border-amber-200 text-amber-800"}`}>
        <FaFlag className="mt-0.5 shrink-0 text-amber-500" />
        <span>
          <strong>Unsure how to grade?</strong> Click <span className="font-semibold">"Flag &amp; Reassign"</span> on any card.
          The system will reassign the evaluation to another available peer, or escalate to a TA if no one else is available.
        </span>
      </div>

      {loading ? (
        <div className="flex flex-col items-center">
          <BsStars className="text-5xl text-blue-400 animate-spin mb-4" />
          <div className="rounded-2xl shadow p-6 text-lg font-semibold bg-opacity-50">Loading your pending evaluations…</div>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center">
          <div className="rounded-2xl shadow p-6 text-red-500 font-semibold bg-opacity-50">{error}</div>
        </div>
      ) : pending.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-gray-400">
          <BsStars className="text-5xl mb-3" />
          <p className="text-lg font-medium">No pending evaluations — you're all caught up!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {pending.map((ev, i) => (
            <div key={ev._id} className={`rounded-2xl shadow p-6 border hover:shadow-xl transition relative ${darkMode ? "bg-gray-800 border-gray-700" : pastelColors[i % pastelColors.length]}`}>
              <div className="absolute -top-5 -right-5">
                <PiExam className="text-5xl text-blue-200 opacity-60" />
              </div>
              <div>
                <div className="font-semibold text-xl mb-2 flex items-center gap-2">
                  <BsStars className="text-blue-400" /> {ev.exam.title}
                </div>
                <div className="mb-3">
                  <span className="font-medium">Questions:</span> {ev.exam.numQuestions}
                </div>
              </div>
              <div className="flex flex-wrap gap-3 mt-2">
                <button
                  className="bg-gradient-to-r from-blue-400 to-purple-400 text-white px-4 py-2 rounded-xl hover:from-blue-500 hover:to-purple-500 transition font-bold shadow text-sm"
                  onClick={() => openEvaluation(ev)}
                >
                  Start Evaluation
                </button>
                <button
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition shadow ${darkMode ? "border-amber-500 text-amber-400 hover:bg-amber-900/40" : "border-amber-400 text-amber-600 hover:bg-amber-50"}`}
                  onClick={() => handleFlagClick(ev)}
                  title="Raise a flag if you are unsure how to grade this submission"
                >
                  <FaFlag className="text-amber-500" /> Flag &amp; Reassign
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Grading modal */}
      {openEval && (
        <div className={`fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center ${darkMode ? "bg-black/80" : "bg-white/40"}`}>
          <div className={`rounded-2xl shadow-xl w-[90vw] max-h-[90vh] overflow-auto p-6 flex gap-6 ${darkMode ? "bg-gray-900 text-white" : "bg-white text-black"}`}>
            <div className="w-3/5 h-[650px] grid grid-cols-2 gap-2">
              <div className="border rounded-xl overflow-hidden relative">
                <div className="text-xs text-center py-1 font-semibold bg-gray-100 dark:bg-gray-800">Student Submission</div>
                {pdfUrl ? <iframe src={pdfUrl} title="Student PDF" className="w-full h-full" /> : <div className="text-gray-500 p-4">No submission available</div>}
              </div>
              <div className="border rounded-xl overflow-hidden relative">
                <div className="text-xs text-center py-1 font-semibold bg-gray-100 dark:bg-gray-800">Answer Key</div>
                {answerKeyUrl ? <iframe src={answerKeyUrl} title="Answer Key" className="w-full h-full" /> : <div className="text-gray-500 p-4">No answer key available</div>}
              </div>
            </div>
            <div className="w-2/5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold text-indigo-500">Evaluate: {openEval.exam.title}</h3>
                <button
                  onClick={() => { handleCloseModal(); setFlaggingEval(openEval); }}
                  className="flex items-center gap-1 text-sm text-amber-500 hover:text-amber-600 border border-amber-400 rounded-lg px-3 py-1 transition"
                  title="Unsure? Flag this evaluation for reassignment"
                >
                  <FaFlag size={12} /> Unsure?
                </button>
              </div>
              {Array.from({ length: openEval.exam.numQuestions }).map((_, idx) => (
                <div key={idx} className="space-y-1">
                  <label className="block font-medium">Q{idx + 1} (Max: {openEval.exam.maxMarks[idx]})</label>
                  <input
                    type="number"
                    className="w-full px-4 py-2 border rounded-xl bg-white text-black"
                    value={marks[idx]}
                    onChange={(e) => handleMarkChange(idx, e.target.value)}
                    placeholder="Enter marks"
                    min={0}
                    max={openEval.exam.maxMarks[idx]}
                  />
                  {markErrors[idx] && <p className="text-red-500 text-sm">{markErrors[idx]}</p>}
                </div>
              ))}
              <div className="space-y-1">
                <label className="block font-medium">Feedback</label>
                <textarea
                  className={`w-full px-4 py-2 border rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors ${darkMode ? "bg-gray-800 text-white border-gray-600 placeholder-gray-400" : "bg-white text-black border-gray-300 placeholder-gray-500"}`}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Write feedback for your peer"
                  rows={4}
                />
              </div>
              <div className="flex flex-wrap gap-4 justify-end mt-6">
                <button onClick={handleCloseModal} className="bg-gray-300 text-gray-800 px-4 py-2 rounded-xl text-sm font-semibold">Cancel</button>
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitDisabled}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold text-white flex items-center gap-2 ${isSubmitDisabled ? "bg-indigo-300 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"}`}
                >
                  <FaRegPaperPlane /> Submit Evaluation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {flaggingEval && (
        <FlagModal
          evalId={flaggingEval._id}
          examTitle={flaggingEval.exam.title}
          darkMode={darkMode}
          onClose={() => setFlaggingEval(null)}
          onFlagged={handleFlagged}
        />
      )}

      {flagResult && <FlagResultBanner result={flagResult} onDismiss={() => setFlagResult(null)} />}
    </div>
  );
};

export default PeerEvaluationsPending;
