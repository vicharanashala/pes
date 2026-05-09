import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ProfileMenu from '../components/User/ProfileMenu';
import '../styles/Student/StudentDashboard.css';
import EnrolledCoursesSection from '../components/Student/EnrolledCoursesSection';
import EnrollmentRequestSection from '../components/Student/EnrollmentRequestSection';
import StudentExamsTab from '../components/Student/StudentExamsTab';
import EvaluationsTable from '../components/Student/EvaluationTable';
import ResultsTable from '../components/Student/ResultsTable';
import PeerResultOverlay from '../components/Student/PeerResultOverlay';
import StudentExamHistoryOverlay from '../components/Student/StudentExamHistoryOverlay';
import TAPanel from '../components/TA/TAPanel';
import TAEvalOverlay from '../components/TA/TAEvalOverlay';
import { containerStyle, sidebarStyle, mainStyle, contentStyle, sidebarToggleBtnStyle, buttonStyle, sectionHeading } from '../styles/Student/StudentDashboard.js'
import { FaBook, FaClipboardList, FaLaptopCode } from 'react-icons/fa';
import { showMessage } from '../utils/Message';

export default function StudentDashboard() {
  const [activeTab, setActiveTab] = useState('home');
  const [user, setUser] = useState({ name: '', email: '', role: '', isTA: false });
  const [editMode, setEditMode] = useState(false);
  const [newName, setNewName] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [taBatchInfo, setTaBatchInfo] = useState(null);
  const [selectedTABatch, setSelectedTABatch] = useState('');
  const [dashboardStats, setDashboardStats] = useState({ courses: 0, pendingEvaluations: 0, activeExams: 0 });
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [availableBatches, setAvailableBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [studentBatches, setStudentBatches] = useState([]);
  const [selectedBatchForExam, setSelectedBatchForExam] = useState('');
  const [batchExams, setBatchExams] = useState([]);
  const [examFileMap, setExamFileMap] = useState({});
  const [selectedExam, setSelectedExam] = useState('');
  const [evaluationExams, setEvaluationExams] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [selectedEvaluation, setSelectedEvaluation] = useState(null);
  const [showTAManageOverlay, setShowTAManageOverlay] = useState(false);
  const [manageTAData, setManageTAData] = useState(null);
  const [pendingEnrollments, setPendingEnrollments] = useState([]);
  const [flaggedEvaluations, setFlaggedEvaluations] = useState([]);
  const [selectedTAExam, setSelectedTAExam] = useState("");
  const [showTAEvalOverlay, setShowTAEvalOverlay] = useState(false);
  const [selectedTAEvaluation, setSelectedTAEvaluation] = useState(null);
  const [resultsBatches, setResultsBatches] = useState([]);
  const [selectedResultsBatch, setSelectedResultsBatch] = useState("");
  const [resultExams, setResultExams] = useState([]);
  const [isPeerResultOverlayOpen, setIsPeerResultOverlayOpen] = useState(false);
  const [selectedExamForPeerResult, setSelectedExamForPeerResult] = useState(null);
  const [peerResultsForExam, setPeerResultsForExam] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState({});
  const fileInputRefs = useRef({});
  const [examHistoryOverlayOpen, setExamHistoryOverlayOpen] = useState(false);
  const [completedExams, setCompletedExams] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.background = '';
    document.body.style.margin = '0';
    document.body.style.minHeight = '100vh';
    return () => {
      document.body.style.margin = '';
      document.body.style.minHeight = '';
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return navigate('/login');

    fetch('http://localhost:5000/api/auth/profile', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(res => res.json())
      .then(data => {
        if (data?._id) setUser(data);
        else navigate('/login');
      })
      .catch(() => navigate('/login'));
  }, [navigate]);

  useEffect(() => {
    fetchTABatchInfo();
  }, [user.isTA]);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    navigate('/login');
  };

  useEffect(() => {
    if (activeTab !== 'home') return;
    fetchDashboardStats();
  }, [activeTab]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch('http://localhost:5000/api/student/enrolled-courses', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => setEnrolledCourses(Array.isArray(data) ? data : []))
      .catch(() => setEnrolledCourses([]));
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch('http://localhost:5000/api/student/available-courses', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => setAvailableCourses(Array.isArray(data) ? data : []))
      .catch(() => setAvailableCourses([]));
  }, []);

  useEffect(() => {
    if (!selectedCourse) {
      setAvailableBatches([]);
      setSelectedBatch('');
      return;
    }
    const token = localStorage.getItem('token');
    fetch(`http://localhost:5000/api/student/course-batches/${selectedCourse}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => setAvailableBatches(Array.isArray(data) ? data : []))
      .catch(() => setAvailableBatches([]));
  }, [selectedCourse]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch('http://localhost:5000/api/student/enrolled-batches', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => setStudentBatches(Array.isArray(data) ? data : []))
      .catch(() => setStudentBatches([]));
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    let url = 'http://localhost:5000/api/student/all-exams';
    if (selectedBatchForExam) url += `?batchId=${selectedBatchForExam}`;
    fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => setBatchExams(Array.isArray(data) ? data : []))
      .catch(() => setBatchExams([]));
  }, [selectedBatchForExam]);

  useEffect(() => {
    if (activeTab !== 'evaluation') return;
    fetchEvaluations();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'result') {
      fetchResultsBatches();
    }
  }, [activeTab]);

  useEffect(() => {
    if (selectedResultsBatch) {
      fetchResultExams();
    }
  }, [selectedResultsBatch]);

  const fetchDashboardStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/student/dashboard-stats', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (
        typeof data === 'object' &&
        data !== null &&
        'coursesEnrolled' in data &&
        'pendingEvaluations' in data &&
        'activeExams' in data
      ) {
        setDashboardStats({
          courses: data.coursesEnrolled,
          pendingEvaluations: data.pendingEvaluations,
          activeExams: data.activeExams,
        });
      } else {
        console.error('Invalid dashboard stats response:', data);
        setDashboardStats({ courses: 0, pendingEvaluations: 0, activeExams: 0 });
      }
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
      setDashboardStats({ courses: 0, pendingEvaluations: 0, activeExams: 0 });
    }
  };

  const fetchTABatchInfo = async () => {
    const token = localStorage.getItem('token');
    if (!token || !user.isTA) return;
    try {
      const res = await fetch('http://localhost:5000/api/ta/my-batches', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (res.ok && data) {
        setTaBatchInfo(Array.isArray(data) ? data : [data]);
      }
    } catch (error) {
      console.error("Failed to fetch TA batch info:", error);
    }
  };

  const fetchEvaluations = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    let url = 'http://localhost:5000/api/student/evaluations';

    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (Array.isArray(data)) {
        setEvaluations(data);

        const uniqueExams = data.reduce((acc, evaluation) => {
          if (!acc.some(exam => exam.examId === evaluation.examId)) {
            acc.push({ examId: evaluation.examId, name: evaluation.examName, courseName: evaluation.courseName, batchName: evaluation.batchId });
          }
          return acc;
        }, []);

        setEvaluationExams(uniqueExams);
      } else {
        setEvaluations([]);
        setEvaluationExams([]);
      }
    } catch (error) {
      console.error('Failed to fetch evaluations:', error);
      setEvaluations([]);
      setEvaluationExams([]);
    }
  };

  const fetchResultsBatches = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const response = await fetch('http://localhost:5000/api/student/results-batches', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (Array.isArray(data)) {
        setResultsBatches(data);
      }
    } catch (error) {
      showMessage(error.message, 'error');
    }
  };

  const fetchResultExams = async () => {
    const token = localStorage.getItem('token');
    if (!token || !selectedResultsBatch) return;
    try {
      const response = await fetch(`http://localhost:5000/api/student/result-batch-exams/${selectedResultsBatch}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (Array.isArray(data)) {
        setResultExams(data);
      }
    } catch (error) {
      showMessage(error.message, 'error');
    }
  };

  const handleEnrollmentRequest = async (e) => {
    e.preventDefault();
    if (!selectedCourse || !selectedBatch) {
      showMessage('Please select both course and batch.');
      return;
    }
    const token = localStorage.getItem('token');
    try {
      const response = await fetch('http://localhost:5000/api/student/request-enrollment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ courseId: selectedCourse, batchId: selectedBatch }),
      });
      const data = await response.json();
      if (response.ok) {
        showMessage(data.message, 'success');
      } else {
        showMessage(data.message || 'Failed to send enrollment request.', 'error');
      }
    } catch (error) {
      showMessage('Failed to send enrollment request.', 'error');
    }
    setSelectedCourse('');
    setSelectedBatch('');
  };

  const handleExamFileChange = (examId, file) => {
    setExamFileMap(prev => ({ ...prev, [examId]: file }));
  };

  const handleExamFileUpload = async (examId) => {
    const file = examFileMap[examId];
    if (!file) return;
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('examId', examId);

    try {
      const response = await fetch('http://localhost:5000/api/student/upload-exam-document', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (response.ok) {
        showMessage(data.message, 'success');
      }
      else if (response.status === 409) {
        showMessage(data.message, 'info');
      } else {
        showMessage(data.message || 'Upload failed!', 'error');
      }
    } catch {
      showMessage('Upload failed!', 'error');
    }
    setExamFileMap(prev => ({ ...prev, [examId]: null }));
    if (fileInputRefs.current[examId]) {
      fileInputRefs.current[examId].value = "";
    }
  };

  const handleEvaluateClick = (evaluation) => {
    setSelectedEvaluation(evaluation);
    setIsOverlayOpen(true);
  };

  const closeEvalOverlay = () => {
    setIsOverlayOpen(false);
    setSelectedEvaluation(null);
  };

  const handleEvaluationSubmit = async (e, selectedEvaluation) => {
    e.preventDefault();
    const token = localStorage.getItem('token');

    const marks = [];
    const feedback = [];

    Array.from(e.target.elements).forEach((element) => {
      if (element.type === "number" && element.placeholder === "Marks") {
        marks.push(Number(element.value));
      }
      if (element.type === "text" && element.placeholder === "Feedback") {
        feedback.push(element.value);
      }
    });

    const totalMarks = marks.reduce((sum, mark) => sum + mark, 0);

    if (totalMarks > selectedEvaluation.examTotalMarks) {
      showMessage(`The total marks ${totalMarks} exceed the allowed maximum ${selectedEvaluation.examTotalMarks} marks. Please check the marks.`, "error");
      return;
    }

    const evaluationData = {
      evaluationId: selectedEvaluation.evaluationId,
      examId: selectedEvaluation?.examId,
      marks,
      feedback,
    };

    try {
      const response = await fetch("http://localhost:5000/api/student/submit-evaluation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(evaluationData),
      });

      const data = await response.json();

      if (response.ok) {
        showMessage(data.message || "Evaluation submitted successfully!", "success");
        closeEvalOverlay();
        fetchEvaluations();
      } else {
        showMessage(data.message || "Failed to submit evaluation!", "error");
      }
    } catch (error) {
      showMessage("Error submitting evaluation!", "error");
    }
  };

  const handleTAManageClick = async (assignment) => {
    setManageTAData(assignment);
    setShowTAManageOverlay(true);
    const enrollmentsData = await fetchTAPendingEnrollments(assignment.batch_id);
    setPendingEnrollments(enrollmentsData);
    const evaluationsData = await fetchTAFlaggedEvaluations(assignment.batch_id);
    setFlaggedEvaluations(evaluationsData);
  };

  const closeTAManageOverlay = () => {
    setShowTAManageOverlay(false);
    setManageTAData(null);
    setPendingEnrollments([]);
    setFlaggedEvaluations([]);
  };

  const fetchTAPendingEnrollments = async (batchId) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch(
        `http://localhost:5000/api/ta/pending_enrollments/${batchId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const data = await res.json();
      if (res.ok && data) {
        return Array.isArray(data) ? data : [data];
      }
    } catch (error) {
      console.error("Failed to fetch pending enrollments:", error);
    }
    return [];
  };

  const fetchTAFlaggedEvaluations = async (batchId) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch(
        `http://localhost:5000/api/ta/flagged_evaluations/${batchId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      const data = await res.json();
      if (res.ok && data) {
        return Array.isArray(data) ? data : [data];
      }
    } catch (error) {
      console.error("Failed to fetch flagged evaluations:", error);
    }
    return [];
  };

  const acceptEnrollment = async (enrollmentId) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `http://localhost:5000/api/ta/accept/${enrollmentId}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      const data = await res.json();
      if (res.ok) {
        showMessage(data.message, "success");
        const updatedEnrollments = await fetchTAPendingEnrollments(manageTAData.batch_id);
        setPendingEnrollments(updatedEnrollments);
      } else {
        showMessage(data.message || "Failed to accept enrollment.", "error");
      }
    } catch (error) {
      showMessage(error.message, "error");
    }
  };

  const declineEnrollment = async (enrollmentId) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `http://localhost:5000/api/ta/decline/${enrollmentId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      const data = await res.json();
      if (res.ok) {
        showMessage(data.message, "success");
        const updatedEnrollments = await fetchTAPendingEnrollments(manageTAData.batch_id);
        setPendingEnrollments(updatedEnrollments);
      }
    } catch (error) {
      showMessage(error.message, "error");
    }
  };

  const TAEditEval = async (evaluation) => {
    setSelectedTAEvaluation(evaluation);
    setShowTAEvalOverlay(true);
  };

  const TAFlagEval = async (evaluation) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/ta/flag-evaluation/${evaluation._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });

      const data = await response.json();

      if (response.ok) {
        showMessage(data.message, "success");
        if (manageTAData?.batch_id) {
          const evaluationsData = await fetchTAFlaggedEvaluations(manageTAData.batch_id);
          setFlaggedEvaluations(evaluationsData);
        }
      } else {
        showMessage(data.message, "error");
      }
    } catch (error) {
      showMessage(error.message, "error");
    }
  };

  const TADelEval = async (evaluation) => {
    try {
      const token = localStorage.getItem('token');

      if (evaluation?.eval_status === 'pending') {
        showMessage("Cannot remove/reject pending evaluations!", "error");
        return;
      }
      const response = await fetch(`http://localhost:5000/api/ta/remove-evaluation/${evaluation._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });

      const data = await response.json();

      if (response.ok) {
        showMessage(data.message, "success");
        if (manageTAData?.batch_id) {
          const evaluationsData = await fetchTAFlaggedEvaluations(manageTAData.batch_id);
          setFlaggedEvaluations(evaluationsData);
        }
      } else {
        showMessage(data.message, "error");
      }
    } catch (error) {
      showMessage("Error rejecting evaluation!", "error");
    }
  };

  const closeTAEvalOverlay = () => {
    setShowTAEvalOverlay(false);
    setSelectedTAEvaluation(null);
  };

  const handleTAEvaluationUpdate = async (updateData) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/ta/update-evaluation/${updateData.evaluationId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          score: updateData.score,
          feedback: updateData.feedback,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        showMessage(data.message || "Evaluation updated successfully!", "success");
        closeTAEvalOverlay();
        if (manageTAData?.batch_id) {
          const evaluationsData = await fetchTAFlaggedEvaluations(manageTAData.batch_id);
          setFlaggedEvaluations(evaluationsData);
        }
      } else {
        showMessage(data.message || "Failed to update evaluation!", "error");
      }
    } catch (error) {
      showMessage(error.message, "error");
    }
  };

  const handleViewPeerResults = async (exam) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const response = await fetch(`http://localhost:5000/api/student/peer-result-evals/${exam._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (Array.isArray(data)) {
        setPeerResultsForExam(data);
        setSelectedExamForPeerResult(exam);
        setIsPeerResultOverlayOpen(true);
      }
    } catch (error) {
      showMessage(error.message, 'error');
    }
  };

  const closePeerResultOverlay = () => {
    setIsPeerResultOverlayOpen(false);
    setSelectedExamForPeerResult(null);
    setPeerResultsForExam([]);
  };

  const handleRaiseTicket = async (evaluationId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/student/raise-ticket/${evaluationId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      const data = await response.json();
      
      if (response.ok) {
        showMessage(data.message, 'success');
        if (selectedExamForPeerResult) {
          handleViewPeerResults(selectedExamForPeerResult);
        }
      } else if (response.status === 409) {
        showMessage(data.message, 'info');
      } else {
        showMessage(data.message, 'error');
      }
    } catch (error) {
      showMessage('Failed to raise ticket!', 'error');
    }
  };

  const handleExamHistory = async () => {
    await fetchCompletedExams();
    setExamHistoryOverlayOpen(true);
  };

  const fetchCompletedExams = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/student/completed-exams', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (Array.isArray(data)) {
        setCompletedExams(data);
      } else {
        setCompletedExams([]);
      }
    } catch (error) {
      setCompletedExams([]);
    }
  };

  const handleSidebarToggle = () => setSidebarOpen(open => !open);

const handleProfileUpdate = async () => {
  try {
    const token = localStorage.getItem("token");
    
    // Log for debugging
    console.log("Sending to backend:", { name: formData.name, phone: formData.phone });

    const response = await fetch("http://localhost:5000/api/auth/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: formData.name,
        phone: formData.phone,
      }),
    });

    const data = await response.json();
    console.log("Backend Response:", data);

    if (response.ok) {
      // ✅ SUCCESS: Update local state so UI refreshes immediately
      setUser((prevUser) => ({
        ...prevUser,
        name: data.name,   // Use data from backend response
        phone: data.phone, // Use data from backend response
      }));

      setEditMode(false);
      
      // Use your existing message helper if you prefer it over alert()
      if (typeof showMessage === "function") {
        showMessage("Profile updated successfully!", "success");
      } else {
        alert("Profile updated successfully!");
      }

    } else {
      // ❌ FAILURE: Show the error from the backend (like "Name cannot be empty")
      const errorMsg = data.message || "Update failed";
      if (typeof showMessage === "function") {
        showMessage(errorMsg, "error");
      } else {
        alert(errorMsg);
      }
    }
  } catch (error) {
    console.error("Update Error:", error);
    if (typeof showMessage === "function") {
      showMessage("Failed to update profile", "error");
    }
  }
};
    const [formData, setFormData] = useState({
  name: user?.name || "",
  phone: user?.phone || ""
});

return (
    <div
      className={`student-dashboard-bg${sidebarOpen ? ' sidebar-open' : ''}`}
      style={{
        minHeight: '100vh',
        width: '100%',
        background: 'linear-gradient(135deg, #ece9f7 0%, #c3cfe2 100%)',
        display: 'flex',
        flexDirection: 'row',
        position: 'relative',
        boxSizing: 'border-box',
        overflowX: 'hidden',
        scrollbarWidth: 'thin',
        scrollbarColor: ' #4b3c70 transparent',
      }}
    >
      {/* Profile Icon Dropdown Top Right */}
      <div style={{
        position: 'absolute',
        top: 24,
        right: 'clamp(10px, 5%, 36px)',
        zIndex: 999,
        display: 'flex',
        alignItems: 'center',
      }}>
        <ProfileMenu user={user} onLogout={logout} onProfile={() => setActiveTab('profile')} />
      </div>

      {/* Sidebar Toggle Button */}
      <button
        className="sidebar-toggle-btn"
        style={{
          position: 'fixed',
          top: '1rem',
          left: '1rem',
          zIndex: 1001,
          background: '#4b3c70',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          padding: '0.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.3rem',
          alignItems: 'center',
        }}
        onClick={handleSidebarToggle}
        aria-label="Toggle sidebar"
      >
        <span style={{ width: '25px', height: '3px', background: 'white', borderRadius: '2px' }}></span>
        <span style={{ width: '25px', height: '3px', background: 'white', borderRadius: '2px' }}></span>
        <span style={{ width: '25px', height: '3px', background: 'white', borderRadius: '2px' }}></span>
      </button>

      {/* Sidebar (collapsible) */}
      <div
        className={`student-dashboard-sidebar${sidebarOpen ? ' open' : ' collapsed'}`}
        style={{
          ...sidebarStyle,
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 1000,
          width: sidebarOpen ? '250px' : '60px',
          minWidth: sidebarOpen ? '250px' : '60px',
          transition: 'width 0.3s ease',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        <h2 style={{ 
          fontSize: sidebarOpen ? '1.4rem' : '0', 
          fontWeight: 'bold', 
          margin: '20px 0',
          textAlign: 'center',
          overflow: 'hidden', 
          whiteSpace: 'nowrap',
          color: 'white' 
        }}>Student Panel</h2>
        {sidebarOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', padding: '0 10px' }}>
            <button onClick={() => setActiveTab('home')} style={buttonStyle(activeTab === 'home')}>🏠 Home</button>
            <button onClick={() => setActiveTab('course')} style={buttonStyle(activeTab === 'course')}>📚 Courses & Enrollment</button>
            <button onClick={() => setActiveTab('exam')} style={buttonStyle(activeTab === 'exam')}>📋 Exams</button>
            <button onClick={() => setActiveTab('evaluation')} style={buttonStyle(activeTab === 'evaluation')}>📝 Evaluations</button>
            <button onClick={() => setActiveTab('result')} style={buttonStyle(activeTab === 'result')}>📊 Results</button>
            {user.isTA && (
              <button onClick={() => setActiveTab('ta')} style={buttonStyle(activeTab === 'ta')}>🧑‍🏫 TA Panel</button>
            )}
            <button onClick={logout} style={{ marginTop: '20px', ...buttonStyle(false), background: '#ff4d4d' }}>🚪 Logout</button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main
        className={`student-dashboard-main${sidebarOpen ? ' sidebar-open' : ''}`}
        style={{
          ...mainStyle,
          flex: 1,
          marginLeft: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: '100%',
          padding: '1rem',
          minHeight: '100vh',
          overflowY: 'auto', // FIXED: Enables vertical scrollbars for the whole page
        }}
      >
        <div className="student-dashboard-content" style={{
          ...contentStyle,
          background: 'rgba(255,255,255,0.92)',
          boxShadow: '0 8px 32px rgba(60,60,120,0.18)',
          border: '1.5px solid #e3e6f0',
          width: '100%',
          maxWidth: '1200px',
          height: 'auto',
          minHeight: '80vh',
          margin: '60px auto 20px auto',
          display: 'block',
          padding: 'clamp(1rem, 5vw, 3rem)',
          boxSizing: 'border-box',
          overflowX: 'auto', // FIXED: Enables horizontal scrollbars for overflow content
          borderRadius: '15px',
          scrollbarWidth: 'thin',
          scrollbarColor: ' #4b3c70 transparent',
        }}>
          {activeTab === 'home' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', color: '#3f3d56' }}>
              <h2 style={{ ...sectionHeading, textAlign: 'center', marginBottom: '2rem', fontSize: 'clamp(1.2rem, 4vw, 2rem)' }}>
                Welcome to the Student Dashboard
              </h2>
              <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '20px', width: '100%' }}>
                {/* Courses Enrolled Card */}
                <div style={{ textAlign: 'center', padding: '1.5rem', borderRadius: '12px', background: 'linear-gradient(135deg, #667eea, #764ba2)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '220px', color: '#fff' }}>
                  <FaBook size={40} style={{ marginBottom: '0.5rem' }} />
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Courses Enrolled</h3>
                  <p style={{ fontWeight: 'bold', fontSize: '1.5rem' }}> {dashboardStats.courses} </p>
                </div>
                {/* Pending Evaluations Card */}
                <div style={{ textAlign: 'center', padding: '1.5rem', borderRadius: '12px', background: 'linear-gradient(135deg, #32cd32, #125e12)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '220px', color: '#fff' }}>
                  <FaClipboardList size={40} style={{ marginBottom: '0.5rem' }} />
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Pending Evaluations</h3>
                  <p style={{ fontWeight: 'bold', fontSize: '1.5rem' }}> {dashboardStats.pendingEvaluations} </p>
                </div>
                {/* Active Exams Card */}
                <div style={{ textAlign: 'center', padding: '1.5rem', borderRadius: '12px', background: 'linear-gradient(135deg, #43cea2, #185a9d)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '220px', color: '#fff' }}>
                  <FaLaptopCode size={40} style={{ marginBottom: '0.5rem' }} />
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Active Exams</h3>
                  <p style={{ fontWeight: 'bold', fontSize: '1.5rem' }}> {dashboardStats.activeExams} </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start', // FIXED: Ensures left alignment for all text/labels
              color: '#2d3559',
              width: '100%',
              position: 'relative'
            }}>
              <h2 style={{ fontSize: '2rem', marginBottom: '2rem' }}>Profile</h2>

              {!editMode && (
                <>
                  <div style={{ marginBottom: '1rem', fontSize: '1.1rem', textAlign: 'left' }}>
                    <strong>Name:</strong> {user.name}
                  </div>
                  <div style={{ marginBottom: '1rem', fontSize: '1.1rem', textAlign: 'left' }}>
                    <strong>Phone Number:</strong> {user.phone || "Not added"}
                  </div>
                  <div style={{ marginBottom: '1rem', fontSize: '1.1rem', textAlign: 'left', wordBreak: 'break-all' }}>
                    <strong>Email:</strong> {user.email}
                  </div>
                  <div style={{ marginBottom: '2rem', fontSize: '1.1rem', textAlign: 'left' }}>
                    <strong>Role:</strong> {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                  </div>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => {
                        setEditMode(true);
                        setFormData({ name: user.name, phone: user.phone || "" });
                      }}
                      style={{ padding: '8px 16px', background: '#4b3c70', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                    >
                      Edit Profile
                    </button>
                    <button
                      onClick={() => navigate('/change-password')}
                      style={{ padding: '8px 16px', background: '#5c5470', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                    >
                      Change Password
                    </button>
                  </div>
                </>
              )}

              {editMode && (
                <div style={{
                  marginTop: '1rem',
                  padding: '20px',
                  background: '#f8f9fc',
                  borderRadius: '10px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                  width: '100%',
                  maxWidth: '320px'
                }}>
                  <div style={{ marginBottom: '12px' }}>
                    <label style={{ fontSize: '0.9rem', fontWeight: '600', display: 'block', textAlign: 'left' }}>Name</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ fontSize: '0.9rem', fontWeight: '600', display: 'block', textAlign: 'left' }}>Phone Number</label>
                    <input
                      type="text"
                      value={formData.phone}
                      maxLength={10}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (!/^\d*$/.test(value)) return;
                        setFormData({ ...formData, phone: value });
                      }}
                      placeholder="Enter 10-digit number"
                      style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={handleProfileUpdate} style={{ flex: 1, padding: '8px', background: '#4b3c70', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Save</button>
                    <button onClick={() => setEditMode(false)} style={{ flex: 1, padding: '8px', background: '#ccc', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'course' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#2d3559', width: '100%' }}>
              <h2 style={{ ...sectionHeading, marginTop: 0, marginBottom: '2rem', textAlign: 'center', color: ' #4b3c70', width: '100%' }}>
                Courses & Enrollment
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'center', width: '100%' }}>
                <EnrolledCoursesSection enrolledCourses={enrolledCourses} />
                <EnrollmentRequestSection
                  availableCourses={availableCourses}
                  selectedCourse={selectedCourse}
                  setSelectedCourse={setSelectedCourse}
                  availableBatches={availableBatches}
                  selectedBatch={selectedBatch}
                  setSelectedBatch={setSelectedBatch}
                  handleEnrollmentRequest={handleEnrollmentRequest}
                />
              </div>
            </div>
          )}
          
          {activeTab === 'exam' && (
            <StudentExamsTab
              sectionHeading={sectionHeading}
              studentBatches={studentBatches}
              selectedBatchForExam={selectedBatchForExam}
              setSelectedBatchForExam={setSelectedBatchForExam}
              batchExams={batchExams}
              fileInputRefs={fileInputRefs}
              handleExamFileChange={handleExamFileChange}
              handleExamFileUpload={handleExamFileUpload}
              examFileMap={examFileMap}
              handleExamHistory={handleExamHistory}
            />
          )}

          {activeTab === 'evaluation' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#2d3559', width: '100%' }}>
              <h2 style={{ ...sectionHeading, marginTop: 0, marginBottom: '2rem', color: '#3f3d56' }}>Evaluations</h2>
              <div style={{ width: '100%', overflowX: 'auto' }}>
                <EvaluationsTable
                  evaluations={evaluations}
                  evaluationExams={evaluationExams}
                  selectedExam={selectedExam}
                  setSelectedExam={setSelectedExam}
                  isOverlayOpen={isOverlayOpen}
                  selectedEvaluation={selectedEvaluation}
                  handleEvaluateClick={handleEvaluateClick}
                  closeEvalOverlay={closeEvalOverlay}
                  handleEvaluationSubmit={handleEvaluationSubmit}
                />
              </div>
            </div>
          )}

          {activeTab === 'result' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#2d3559', width: '100%' }}>
              <h2 style={{ ...sectionHeading, marginTop: 0, marginBottom: '2rem', color: '#3f3d56' }}>Results</h2>
              <div style={{ width: '100%', overflowX: 'auto' }}>
                <ResultsTable
                  resultBatches={resultsBatches}
                  selectedResultBatch={selectedResultsBatch}
                  setSelectedResultBatch={setSelectedResultBatch}
                  resultExams={resultExams}
                  handleViewPeerResults={handleViewPeerResults}
                />
              </div>
            </div>
          )}

          {activeTab === 'ta' && user.isTA && (
            <TAPanel
              taBatchInfo={taBatchInfo}
              selectedTABatch={selectedTABatch}
              setSelectedTABatch={setSelectedTABatch}
              sectionHeading={sectionHeading}
              handleTAManageClick={handleTAManageClick}
              showTAManageOverlay={showTAManageOverlay}
              closeTAManageOverlay={closeTAManageOverlay}
              manageTAData={manageTAData}
              pendingEnrollments={pendingEnrollments}
              flaggedEvaluations={flaggedEvaluations}
              acceptEnrollment={acceptEnrollment}
              declineEnrollment={declineEnrollment}
              selectedTAExam={selectedTAExam}
              setSelectedTAExam={setSelectedTAExam}
              TAEditEval={TAEditEval}
              TAFlagEval={TAFlagEval}
              TADelEval={TADelEval}
            />
          )}
        </div>
      </main>

      {/* Overlays */}
      {showTAEvalOverlay && (
        <TAEvalOverlay
          isTAOverlayOpen={showTAEvalOverlay}
          selectedTAEvaluation={selectedTAEvaluation}
          closeTAEvalOverlay={closeTAEvalOverlay}
          handleTAEvaluationUpdate={handleTAEvaluationUpdate}
        />
      )}
      
      <PeerResultOverlay
        isPeerResultOverlayOpen={isPeerResultOverlayOpen}
        closePeerResultOverlay={closePeerResultOverlay}
        selectedExamForPeerResult={selectedExamForPeerResult}
        peerResultsForExam={peerResultsForExam}
        loadingTickets={loadingTickets}
        setLoadingTickets={setLoadingTickets}
        handleRaiseTicket={handleRaiseTicket}
      />

      {examHistoryOverlayOpen && (
        <StudentExamHistoryOverlay
          examHistoryOverlayOpen={examHistoryOverlayOpen}
          examHistoryOverlayClose={() => setExamHistoryOverlayOpen(false)}
          completedExams={completedExams}
        />
      )}
    </div>
  );
}