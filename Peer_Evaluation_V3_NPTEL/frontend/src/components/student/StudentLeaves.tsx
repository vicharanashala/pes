import { useState, useEffect } from "react";
import axios from "axios";
import { FiCalendar, FiClock, FiCheckSquare, FiAlertCircle } from "react-icons/fi";
import { motion } from "framer-motion";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

interface Exam {
  _id: string;
  title: string;
  course: { name: string; code: string };
  batch: { name: string };
  endTime: string;
}

interface StudentLeavesProps {
  darkMode: boolean;
}

const StudentLeaves = ({ darkMode }: StudentLeavesProps) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });
  const [extraEvalsCount, setExtraEvalsCount] = useState<number | null>(null);

  const token = localStorage.getItem("token");

  const colors = darkMode
    ? { text: "text-gray-200", bgCard: "bg-[#2D3748]", border: "border-gray-600", inputBg: "bg-[#1A202C]", title: "text-gray-100", highlight: "bg-[#6A1B9A]" }
    : { text: "text-gray-800", bgCard: "bg-white", border: "border-gray-200", inputBg: "bg-gray-50", title: "text-[#4B0082]", highlight: "bg-[#C8A2C8]" };

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const res = await axios.get(`http://localhost:${PORT}/api/student/exams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setExams(res.data.exams || []);
      } catch (err) {
        console.error("Failed to fetch exams", err);
      }
    };
    fetchExams();
  }, [token]);

  useEffect(() => {
    if (selectedExamId) {
      checkExtraEvals();
    } else {
      setExtraEvalsCount(null);
    }
  }, [selectedExamId]);

  const checkExtraEvals = async () => {
    try {
      const res = await axios.get(`http://localhost:${PORT}/api/student/extra-evaluations`, {
        params: { examId: selectedExamId },
        headers: { Authorization: `Bearer ${token}` }
      });
      setExtraEvalsCount(res.data.availableExtraPapers || 0);
    } catch (err) {
      console.error(err);
      setExtraEvalsCount(0);
    }
  };

  const submitLeaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId || !reason) {
      setMessage({ text: "Please select an exam and provide a reason.", type: "error" });
      return;
    }

    setLoading(true);
    setMessage({ text: "", type: "" });

    try {
      const res = await axios.post(
        `http://localhost:${PORT}/api/student/leave-request`,
        { examId: selectedExamId, reason },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage({ text: res.data.message || "Leave request submitted successfully.", type: "success" });
      setReason("");
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || "Failed to submit leave request.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const claimExtraEvaluation = async () => {
    setLoading(true);
    setMessage({ text: "", type: "" });
    try {
      const res = await axios.post(
        `http://localhost:${PORT}/api/student/claim-extra`,
        { examId: selectedExamId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage({ text: res.data.message || "Successfully claimed an extra paper.", type: "success" });
      checkExtraEvals();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || "Failed to claim extra evaluation.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto space-y-6 flex flex-col pt-4">
      <h1 className={`text-3xl font-bold mb-6 ${colors.title}`}>Leaves & Extra Evals</h1>

      <div className={`p-6 rounded-2xl shadow-lg border ${colors.bgCard} ${colors.border}`}>
        <h2 className={`text-xl font-semibold mb-4 flex items-center ${colors.text}`}>
          <FiCalendar className="mr-2" /> Request Leave for Evaluation
        </h2>

        {message.text && (
          <div className={`p-4 mb-4 rounded-lg flex items-center ${message.type === "error" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>
            {message.type === "error" ? <FiAlertCircle className="mr-2" /> : <FiCheckSquare className="mr-2" />}
            {message.text}
          </div>
        )}

        <form onSubmit={submitLeaveRequest} className="space-y-4">
          <div>
            <label className={`block mb-1 font-medium ${colors.text}`}>Select Exam</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className={`w-full p-3 rounded-xl border appearance-none focus:outline-none focus:ring-2 focus:ring-[#C8A2C8] ${colors.inputBg} ${colors.border} ${colors.text}`}
            >
              <option value="">-- Choose an Exam --</option>
              {exams.map((exam) => (
                <option key={exam._id} value={exam._id}>
                  {exam.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={`block mb-1 font-medium ${colors.text}`}>Reason for Leave</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Provide a valid reason for missing the peer evaluation..."
              className={`w-full p-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#C8A2C8] ${colors.inputBg} ${colors.border} ${colors.text}`}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`px-6 py-3 rounded-xl text-white font-bold transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 ${colors.highlight}`}
          >
            {loading ? "Submitting..." : "Submit Request"}
          </button>
        </form>
      </div>

      <div className={`p-6 rounded-2xl shadow-lg border ${colors.bgCard} ${colors.border}`}>
        <h2 className={`text-xl font-semibold mb-4 flex items-center ${colors.text}`}>
          <FiClock className="mr-2" /> Claim Extra Evaluations (Incentivised)
        </h2>
        {!selectedExamId ? (
          <p className="text-gray-500 italic">Select an exam first to see available extra grading tasks.</p>
        ) : (
          <div className="flex flex-col items-start gap-4">
            <div className={`text-lg font-medium ${colors.text}`}>
              Available Extra Papers Pool:
              <span className={`ml-2 text-2xl font-bold ${extraEvalsCount && extraEvalsCount > 0 ? "text-green-500" : "text-gray-400"}`}>
                {extraEvalsCount !== null ? extraEvalsCount : "Loading..."}
              </span>
            </div>
            
            <button
              onClick={claimExtraEvaluation}
              disabled={loading || !extraEvalsCount || extraEvalsCount === 0}
              className={`px-6 py-3 rounded-xl font-bold transition-all shadow-md active:scale-95 disabled:opacity-50
                ${extraEvalsCount && extraEvalsCount > 0 
                  ? "bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-white" 
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"}`}
            >
              <span className="flex items-center gap-2">
                 Claim 1 Extra Paper
              </span>
            </button>
            <p className="text-sm text-gray-400">Claiming extra papers gives you bonus incentivization points.</p>
          </div>
        )}
      </div>

    </motion.div>
  );
};

export default StudentLeaves;
