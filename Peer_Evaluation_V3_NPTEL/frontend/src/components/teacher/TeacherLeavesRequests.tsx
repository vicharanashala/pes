import { useState, useEffect } from "react";
import axios from "axios";
import { FiCheckCircle, FiXCircle, FiInbox } from "react-icons/fi";
import { motion } from "framer-motion";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

interface Exam {
  _id: string;
  title: string;
  course: { name: string; code: string };
  batch: { name: string };
}

interface LeaveRequest {
  _id: string;
  student: { name: string; email: string };
  reason: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
}

const TeacherLeavesRequests = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const res = await axios.get(`http://localhost:${PORT}/api/teacher/exams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setExams(res.data.exams || []);
      } catch (err) {
        console.error("Failed to fetch teacher exams", err);
      }
    };
    fetchExams();
  }, [token]);

  useEffect(() => {
    if (selectedExamId) {
      fetchLeaves();
    } else {
      setLeaves([]);
    }
  }, [selectedExamId]);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`http://localhost:${PORT}/api/teacher/leave-requests`, {
        params: { examId: selectedExamId },
        headers: { Authorization: `Bearer ${token}` }
      });
      setLeaves(res.data.leaves || []);
    } catch (err) {
      console.error(err);
      setLeaves([]);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (leaveRequestId: string, status: "approved" | "rejected") => {
    try {
      await axios.post(
        `http://localhost:${PORT}/api/teacher/review-leave`,
        { leaveRequestId, status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // Refresh list
      fetchLeaves();
    } catch (err) {
      console.error("Failed to review leave limit", err);
      alert("Failed to update status.");
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h1 className="text-3xl font-bold text-[#4B0082] flex items-center">
          <FiInbox className="mr-3 text-4xl" /> Leave Requests
        </h1>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <label className="block mb-2 font-medium text-gray-700">Select Exam to view Leave Requests:</label>
        <select
          value={selectedExamId}
          onChange={(e) => setSelectedExamId(e.target.value)}
          className="w-full max-w-md p-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C8A2C8]"
        >
          <option value="">-- Choose an Exam --</option>
          {exams.map((exam) => (
            <option key={exam._id} value={exam._id}>
              {exam.title || "Unnamed Exam"}
            </option>
          ))}
        </select>
      </div>

      {selectedExamId && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading requests...</div>
          ) : leaves.length === 0 ? (
            <div className="p-8 text-center text-gray-500 italic">No leave requests found for this exam.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-[#4B0082] border-b">
                    <th className="px-6 py-4 font-semibold">Student</th>
                    <th className="px-6 py-4 font-semibold">Reason</th>
                    <th className="px-6 py-4 font-semibold">Date</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                    <th className="px-6 py-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.map((leave) => (
                    <tr key={leave._id} className="border-b hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{leave.student?.name || "Unknown"}</div>
                        <div className="text-sm text-gray-500">{leave.student?.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-700 max-w-xs truncate" title={leave.reason}>{leave.reason}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(leave.requestedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
                          ${leave.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 
                            leave.status === 'approved' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {leave.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {leave.status === 'pending' && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleReview(leave._id, 'approved')}
                              className="p-2 bg-green-100 text-green-700 rounded-full hover:bg-green-200 transition-colors"
                              title="Approve"
                            >
                              <FiCheckCircle className="text-xl" />
                            </button>
                            <button
                              onClick={() => handleReview(leave._id, 'rejected')}
                              className="p-2 bg-red-100 text-red-700 rounded-full hover:bg-red-200 transition-colors"
                              title="Reject"
                            >
                              <FiXCircle className="text-xl" />
                            </button>
                          </div>
                        )}
                        {leave.status !== 'pending' && <span className="text-gray-400 text-sm">Reviewed</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default TeacherLeavesRequests;
