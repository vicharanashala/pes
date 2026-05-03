import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiMenu,
  FiLogOut,
  FiHome,
  FiBook,
  FiUsers,
  FiCheckCircle,
  FiUploadCloud,
  FiUser,
  FiSun,
  FiMoon,
} from "react-icons/fi";
import { motion } from "framer-motion";
import axios from "axios";

import ProfileSection from "../components/student/ProfileSection";
import CourseList from "../components/student/CourseList";
import CourseExams from "../components/student/CourseExams";
import ViewMarks from "../components/student/ViewMarks";
import DashboardOverview from "../components/student/DashboardOverview";
import PeerEvaluationsPending from "../components/student/PeerEvaluationsPending";
import EnrollmentSection from "../components/student/EnrollmentSection";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const lightPalette = {
  "bg-primary": "#FFFBF6",
  "bg-secondary": "#FFFAF2",
  "accent-bright-yellow": "#FFD700",
  "accent-light-yellow": "#FFECB3",
  "accent-pink": "#FF8DA1",
  "accent-lilac": "#C8A2C8",
  "accent-purple": "#800080",
  "accent-light-purple": "#DDA0DD",
  "sidebar-bg": "#E6E6FA",
  "text-dark": "#4B0082",
  "text-muted": "#A9A9A9",
  "text-sidebar-dark": "#4B0082",
  "border-soft": "#F0E6EF",
  "shadow-light": "rgba(128,0,128,0.04)",
  "shadow-medium": "rgba(128,0,128,0.08)",
  "shadow-strong": "rgba(128,0,128,0.15)",
  white: "#FFFFFF",
};

const darkPalette = {
  "bg-primary": "#1A1A2E",
  "bg-secondary": "#16213E",
  "accent-bright-yellow": "#FFEB3B",
  "accent-light-yellow": "#FFEE58",
  "accent-pink": "#EC407A",
  "accent-lilac": "#9C27B0",
  "accent-purple": "#6A1B9A",
  "accent-light-purple": "#8E24AA",
  "sidebar-bg": "#0F3460",
  "text-dark": "#E0E0E0",
  "text-muted": "#B0BEC5",
  "text-sidebar-dark": "#E0E0E0",
  "border-soft": "#3F51B5",
  "shadow-light": "rgba(0,0,0,0.2)",
  "shadow-medium": "rgba(0,0,0,0.4)",
  "shadow-strong": "rgba(0,0,0,0.6)",
  white: "#FFFFFF",
};

const getColors = (isDarkMode: boolean) =>
  isDarkMode ? darkPalette : lightPalette;

const StudentDashboard = () => {
  const [token] = useState(localStorage.getItem("token"));
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [darkMode, setDarkMode] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [logoutDialog, setLogoutDialog] = useState(false);
  const [showProfilePopup, setShowProfilePopup] = useState(false);
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    role: "",
    isTA: false,
  });

  const navigate = useNavigate();
  const currentPalette = getColors(darkMode);

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  }, [darkMode]);

  useEffect(() => {
    if (!token) navigate("/");
    else {
      axios
        .get(`http://localhost:${PORT}/api/student/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => setProfileData(res.data))
        .catch(console.error);
    }
  }, [token, navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const renderContent = () => {
    switch (activeMenu) {
      case "dashboard":
        return <DashboardOverview darkMode={darkMode} />;

      case "courses":
        return selectedCourseId ? (
          <CourseExams
            courseId={selectedCourseId}
            onBack={() => setSelectedCourseId(null)}
            darkMode={darkMode}
          />
        ) : (
          <CourseList
            onSelectCourse={(id: string) => setSelectedCourseId(id)}
            darkMode={darkMode}
          />
        );

      case "enrollment":
        return <EnrollmentSection darkMode={darkMode} />;

      case "peerEvaluation":
        return <PeerEvaluationsPending darkMode={darkMode} />;

      case "viewMarks":
        return <ViewMarks darkMode={darkMode} />;

      case "profile":
        return <ProfileSection darkMode={darkMode} />;

      default:
        return (
          <p
            className="text-center"
            style={{ color: currentPalette["text-muted"] }}
          >
            Select a menu
          </p>
        );
    }
  };

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ backgroundColor: currentPalette["bg-primary"] }}
    >
      {/* Sidebar */}
      <motion.div
        className={`flex flex-col justify-between py-6 px-4 rounded-r-3xl shadow-xl z-20 ${
          showSidebar ? "w-64" : "w-20"
        }`}
        style={{ backgroundColor: currentPalette["sidebar-bg"] }}
      >
        <button
          onClick={() => setShowSidebar(!showSidebar)}
          className="self-start mb-6 p-2 rounded-full border-2"
          style={{ borderColor: currentPalette["accent-lilac"] }}
        >
          <FiMenu
            className="text-2xl"
            style={{ color: currentPalette["text-sidebar-dark"] }}
          />
        </button>

        <div className="flex-1 flex flex-col items-center">
          <h2
            className={`font-bold mb-10 mt-4 ${
              showSidebar ? "text-2xl" : "text-lg"
            }`}
            style={{ color: currentPalette["text-sidebar-dark"] }}
          >
            {showSidebar ? "Student Panel" : "SP"}
          </h2>

          <ul className="space-y-3 w-full">
            {[
              { key: "dashboard", icon: FiHome, label: "Dashboard" },
              { key: "courses", icon: FiBook, label: "Courses" },
              { key: "enrollment", icon: FiUploadCloud, label: "Enrollment" },
              { key: "peerEvaluation", icon: FiUsers, label: "Peer Evaluation" },
              { key: "viewMarks", icon: FiCheckCircle, label: "View Marks" },
              { key: "profile", icon: FiUser, label: "Profile" },
            ].map(({ key, icon: Icon, label }) => (
              <li
                key={key}
                onClick={() => {
                  setActiveMenu(key);
                  setSelectedCourseId(null);
                }}
                className="cursor-pointer flex items-center px-4 py-2 rounded-lg"
                style={{ color: currentPalette["text-sidebar-dark"] }}
              >
                <Icon className={`${showSidebar ? "mr-3 text-xl" : "text-3xl"}`} />
                {showSidebar && <span>{label}</span>}
              </li>
            ))}
          </ul>
        </div>

        <button
          onClick={() => setLogoutDialog(true)}
          className="flex items-center justify-center gap-2 mt-auto"
          style={{ color: currentPalette["text-sidebar-dark"] }}
        >
          <FiLogOut className={`${showSidebar ? "mr-3 text-xl" : "text-3xl"}`} />
          {showSidebar && <span>Logout</span>}
        </button>
      </motion.div>

      {/* Main */}
      <div className="flex-1 overflow-y-auto p-6 relative">
        <div className="w-full max-w-7xl mx-auto">{renderContent()}</div>
      </div>

      {/* Dark Mode Toggle */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="h-12 w-12 rounded-full flex items-center justify-center shadow-md"
          style={{
            backgroundColor: darkMode
              ? currentPalette["accent-purple"]
              : currentPalette["accent-lilac"],
            color: "white",
          }}
        >
          {darkMode ? <FiMoon /> : <FiSun />}
        </button>
      </div>
    </div>
  );
};

export default StudentDashboard;