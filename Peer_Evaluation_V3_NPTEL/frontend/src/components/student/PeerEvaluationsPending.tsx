import { useEffect, useState } from "react";
import axios from "axios";
import { FaRegSmileBeam, FaRegPaperPlane } from "react-icons/fa";
import { BsStars } from "react-icons/bs";
import { PiExam } from "react-icons/pi";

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

const pastelColors = [
  "bg-gradient-to-br from-blue-100 to-blue-50",
  "bg-gradient-to-br from-purple-100 to-purple-50",
  "bg-gradient-to-br from-pink-100 to-pink-50",
  "bg-gradient-to-br from-yellow-100 to-yellow-50",
  "bg-gradient-to-br from-green-100 to-green-50",
  "bg-gradient-to-br from-orange-100 to-orange-50",
];

const PeerEvaluationsPending = ({ darkMode }: Props) => {
  const [pending, setPending] = useState<Evaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openEval, setOpenEval] = useState<Evaluation | null>(null);
  const [marks, setMarks] = useState<(number | "")[]>([]);
  const [feedback, setFeedback] = useState("");
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [markErrors, setMarkErrors] = useState<string[]>([]);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [answerKeyUrl, setAnswerKeyUrl] = useState<string | null>(null);

  useEffect(() => {
    const fetchPending = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(
          `http://localhost:${PORT}/api/student/pending-evaluations`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setPending(res.data.evaluations || []);
      } catch (err: any) {
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to fetch pending evaluations"
        );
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
        const res = await fetch(
          `http://localhost:${PORT}/api/student/submission-pdf/${ev.submissionId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (res.ok) {
          const blob = await res.blob();
          setPdfUrl(URL.createObjectURL(blob));
        }
      } catch {}
    }

    if (ev.answerKeyUrl) {
      try {
        const res = await fetch(ev.answerKeyUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const blob = await res.blob();
          setAnswerKeyUrl(URL.createObjectURL(blob));
        }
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

      if (openEval && num > openEval.exam.maxMarks[idx]) {
        newErrors[idx] = "Value greater than max marks";
      } else if (num < 0) {
        newErrors[idx] = "Value cannot be negative";
      } else {
        newErrors[idx] = "";
      }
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
    setMarks([]);
    setFeedback("");
    setSubmitStatus("idle");
    setMarkErrors([]);

    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    if (answerKeyUrl) URL.revokeObjectURL(answerKeyUrl);

    setPdfUrl(null);
    setAnswerKeyUrl(null);
  };

  const handleSubmit = async () => {
    if (!openEval || isSubmitDisabled) return;

    setSubmitStatus("submitting");

    try {
      const token = localStorage.getItem("token");

      await axios.post(
        `http://localhost:${PORT}/api/student/submit-peer-evaluation`,
        {
          evaluationId: openEval._id,
          marks: marks.map((m) => (m === "" ? 0 : m)),
          feedback,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setSubmitStatus("success");
      setPending((prev) => prev.filter((ev) => ev._id !== openEval._id));
      handleCloseModal();
    } catch {
      setSubmitStatus("error");
    }
  };

  return (
    <div
      className={`p-10 w-full max-w-5xl space-y-8 relative ${
        darkMode ? "bg-gray-950 text-white" : "bg-white text-gray-900"
      }`}
    >
      <div className="flex items-center gap-3 mb-4">
        <FaRegSmileBeam className="text-4xl text-blue-400" />
        <h2 className="text-3xl font-bold">Pending Peer Evaluations</h2>
      </div>

      {/* Rest UI continues same as PDF... */}
    </div>
  );
};

export default PeerEvaluationsPending;