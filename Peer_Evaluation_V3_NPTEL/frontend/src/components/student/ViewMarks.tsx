import { useEffect, useState } from "react";
import axios from "axios";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

interface RecheckMeta {
  attemptsUsed: number;
  attemptsLeft: number;
  maxAttempts: number;
  hasActiveRequest: boolean;
  canRaiseRecheck: boolean;
  nextAttemptNumber: number;
  latestStatus: "open" | "escalated" | "closed" | null;
}

interface Batch {
  _id: string;
  name: string;
}

interface Course {
  _id: string;
  name: string;
  batches: Batch[];
}

interface Evaluator {
  _id: string;
  name: string;
}

interface ExamResult {
  exam: {
    _id: string;
    title: string;
    startTime: string;
    courseName: string;
    batchId?: string;
    batchName?: string;
  };
  averageMarks: string | null;
  marks: number[][];
  feedback: string[];
  evaluators: Evaluator[];
  recheckMeta?: RecheckMeta[];
}

type Props = {
  darkMode: boolean;
};

const ViewMarks = ({ darkMode }: Props) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [allResults, setAllResults] = useState<ExamResult[]>([]);
  const [filteredResults, setFilteredResults] = useState<ExamResult[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("");
  const [selectedBatch, setSelectedBatch] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState<string | null>(null);
  const [raiseTicketMap, setRaiseTicketMap] = useState<{ [key: string]: boolean }>({});
  const [ticketMessages, setTicketMessages] = useState<{ [key: string]: string }>({});
  const [submittingTickets, setSubmittingTickets] = useState<{ [key: string]: boolean }>({});
  const [ticketErrors, setTicketErrors] = useState<{ [key: string]: string }>({});

  const fetchResults = async (token: string | null) => {
    const { data } = await axios.get(`http://localhost:${PORT}/api/student/results`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const results = data?.results || [];
    setAllResults(results);
    return results;
  };

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("token");
        const [coursesRes, results] = await Promise.all([
          axios.get(`http://localhost:${PORT}/api/student/enrolled-courses-batches`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetchResults(token),
        ]);

        setCourses(coursesRes.data.courses || []);
        setFilteredResults(results);
      } catch (err) {
        console.error("Failed to fetch data", err);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, []);

  useEffect(() => {
    if (!selectedCourse && !selectedBatch) {
      setFilteredResults(allResults);
      return;
    }

    const courseName = courses.find(c => c._id === selectedCourse)?.name;
    const results = allResults.filter(r => {
      const matchCourse = courseName ? r.exam.courseName === courseName : true;
      const matchBatch = selectedBatch ? r.exam.batchId === selectedBatch : true;
      return matchCourse && matchBatch;
    });

    setFilteredResults(results);
  }, [selectedCourse, selectedBatch, allResults, courses]);

  const toggleRaiseTicket = (key: string, canToggle = true) => {
    if (!canToggle) return;
    setRaiseTicketMap(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTicketChange = (key: string, message: string) => {
    setTicketMessages(prev => ({ ...prev, [key]: message }));
    setTicketErrors(prev => ({ ...prev, [key]: "" }));
  };

  const submitTicket = async (
    examId: string,
    evaluatorId: string,
    key: string,
    recheckInfo?: RecheckMeta
  ) => {
    const message = ticketMessages[key];
    if (!message.trim()) {
      alert("Please enter a concern message.");
      return;
    }

    if (recheckInfo && !recheckInfo.canRaiseRecheck) {
      const errorMessage = recheckInfo.hasActiveRequest
        ? "A recheck request is already in progress for this evaluator."
        : "You have exhausted all recheck chances for this evaluator.";
      setTicketErrors(prev => ({ ...prev, [key]: errorMessage }));
      return;
    }

    setSubmittingTickets(prev => ({ ...prev, [key]: true }));
    setTicketErrors(prev => ({ ...prev, [key]: "" }));

    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `http://localhost:${PORT}/api/student/raise-ticket`,
        {
          examId,
          evaluatorId,
          message,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      alert("Ticket submitted successfully.");

      setTicketMessages(prev => ({ ...prev, [key]: "" }));
      setTicketErrors(prev => ({ ...prev, [key]: "" }));
      setRaiseTicketMap(prev => ({ ...prev, [key]: false }));

      const latestResults = await fetchResults(token);
      setFilteredResults(latestResults);
    } catch (err) {
      console.error("Failed to raise ticket", err);
      const errorMessage =
        axios.isAxiosError(err) &&
        (err.response?.data?.error || err.response?.data?.message)
          ? err.response?.data?.error || err.response?.data?.message
          : "Ticket submission failed.";

      setTicketErrors(prev => ({ ...prev, [key]: errorMessage }));
      alert(errorMessage);
    } finally {
      setSubmittingTickets(prev => ({ ...prev, [key]: false }));
    }
  };

  return (
    <div className={`p-10 w-full max-w-5xl space-y-8 ${darkMode ? 'bg-gray-900 text-white' : ''}`}>
      <h2 className="text-3xl font-bold mb-4">Your Marks</h2>

      <div className="flex gap-4">
        <select
          className={`border px-4 py-2 rounded-xl ${darkMode ? 'bg-gray-800 text-white border-gray-600' : ''}`}
          value={selectedCourse}
          onChange={(e) => {
            setSelectedCourse(e.target.value);
            setSelectedBatch("");
          }}
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>

        <select
          className={`border px-4 py-2 rounded-xl ${darkMode ? 'bg-gray-800 text-white border-gray-600' : ''}`}
          value={selectedBatch}
          onChange={(e) => setSelectedBatch(e.target.value)}
          disabled={!selectedCourse}
        >
          <option value="">All Batches</option>
          {courses.find((c) => c._id === selectedCourse)?.batches.map((b) => (
            <option key={b._id} value={b._id}>{b.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div>Loading...</div>
      ) : filteredResults.length === 0 ? (
        <div>No results to display</div>
      ) : (
        <div className="space-y-4">
          {filteredResults.map((res) => (
            <div key={res.exam._id} className={`rounded-xl p-6 shadow border ${darkMode ? 'bg-gray-800 border-gray-600' : 'bg-white'}`}>
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-xl font-semibold">{res.exam.title}</div>
                  <div className="text-sm text-gray-400">
                    Course: {res.exam.courseName} | Batch: {res.exam.batchName}
                  </div>
                  <div className="text-sm">Average Marks: {res.averageMarks}</div>
                </div>
                <button
                  className="bg-indigo-600 text-white px-4 py-2 rounded-xl"
                  onClick={() =>
                    setDetailsOpen(detailsOpen === res.exam._id ? null : res.exam._id)
                  }
                >
                  {detailsOpen === res.exam._id ? "Hide Details" : "View Details"}
                </button>
              </div>

              {detailsOpen === res.exam._id && (
                <div className="mt-4 space-y-4">
                  {res.marks.map((markSet, idx) => {
                    const evaluator = res.evaluators?.[idx];
                    const key = `${res.exam._id}-${idx}`;
                    const recheckInfo = res.recheckMeta?.[idx];
                    const canRaiseRecheck = recheckInfo
                      ? recheckInfo.canRaiseRecheck
                      : true;
                    const actionLabel = recheckInfo?.hasActiveRequest
                      ? "Recheck In Progress"
                      : recheckInfo && recheckInfo.attemptsLeft === 0
                        ? "No Chances Left"
                        : raiseTicketMap[key]
                          ? "Cancel"
                          : "Raise Ticket";

                    return (
                      <div key={idx} className={`border rounded-xl px-4 py-3 ${darkMode ? 'bg-gray-700 border-gray-600' : 'bg-gray-50'}`}>
                        <div className="font-medium">Evaluator: {evaluator?.name || `Peer ${idx + 1}`}</div>
                        <div className="text-sm">Marks: {markSet.join(", ")}</div>
                        <div className="text-sm">Feedback: {res.feedback[idx] || "No feedback"}</div>

                        {recheckInfo && (
                          <div className="text-xs mt-1 text-gray-500">
                            Recheck attempts used: {recheckInfo.attemptsUsed}/{recheckInfo.maxAttempts} ({recheckInfo.attemptsLeft} left)
                          </div>
                        )}

                        {recheckInfo?.hasActiveRequest && (
                          <div className="text-xs mt-1 text-amber-600">
                            One recheck request is currently active for this evaluator.
                          </div>
                        )}

                        {recheckInfo && !recheckInfo.hasActiveRequest && recheckInfo.attemptsLeft === 0 && (
                          <div className="text-xs mt-1 text-red-500">
                            You have exhausted all recheck chances for this evaluator.
                          </div>
                        )}

                        <button
                          className={`underline mt-1 text-sm ${canRaiseRecheck ? 'text-blue-400' : 'text-gray-400 cursor-not-allowed'}`}
                          onClick={() => toggleRaiseTicket(key, canRaiseRecheck)}
                          disabled={!canRaiseRecheck && !raiseTicketMap[key]}
                        >
                          {actionLabel}
                        </button>

                        {raiseTicketMap[key] && canRaiseRecheck && (
                          <div className="mt-2">
                            <textarea
                              placeholder="Describe your concern..."
                              className={`w-full border rounded-xl px-3 py-2 text-sm ${darkMode ? 'bg-gray-800 text-white border-gray-600' : ''}`}
                              value={ticketMessages[key] || ""}
                              onChange={e => handleTicketChange(key, e.target.value)}
                            />
                            <button
                              onClick={() => {
                                if (evaluator?._id)
                                  submitTicket(res.exam._id, evaluator._id, key, recheckInfo);
                              }}
                              className="bg-red-600 text-white mt-2 px-4 py-1 rounded-xl text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                              disabled={submittingTickets[key]}
                            >
                              {submittingTickets[key] ? "Submitting..." : "Submit Ticket"}
                            </button>
                          </div>
                        )}

                        {ticketErrors[key] && (
                          <div className="text-xs mt-2 text-red-500">{ticketErrors[key]}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ViewMarks;
