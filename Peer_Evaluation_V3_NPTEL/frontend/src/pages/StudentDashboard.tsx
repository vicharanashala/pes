import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    FiMenu, FiLogOut, FiHome, FiBook, FiUsers, FiCheckCircle, FiUploadCloud, FiUser, FiSun, FiMoon, FiBell
} from 'react-icons/fi';
import { motion } from "framer-motion";
import axios from 'axios';
import { useQuery } from '@tanstack/react-query';

import ProfileSection from "../components/student/ProfileSection";
import CourseList from "../components/student/CourseList";
import CourseExams from "../components/student/CourseExams";
import ViewMarks from "../components/student/ViewMarks";
import DashboardOverview from "../components/student/DashboardOverview";
import PeerEvaluationsPending from "../components/student/PeerEvaluationsPending";
import EnrollmentSection from "../components/student/EnrollmentSection";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const lightPalette = {
    'bg-primary': '#FFFBF6', 'bg-secondary': '#FFFAF2',
    'accent-bright-yellow': '#FFD700', 'accent-light-yellow': '#FFECB3', 'accent-pink': '#FF8DA1',
    'accent-lilac': '#C8A2C8', 'accent-purple': '#800080', 'accent-light-purple': '#DDA0DD',
    'sidebar-bg': '#E6E6FA', 'text-dark': '#4B0082', 'text-muted': '#A9A9A9',
    'text-sidebar-dark': '#4B0082', 'border-soft': '#F0E6EF',
    'shadow-light': 'rgba(128, 0, 128, 0.04)', 'shadow-medium': 'rgba(128, 0, 128, 0.08)', 'shadow-strong': 'rgba(128, 0, 128, 0.15)',
    'white': '#FFFFFF'
};

const darkPalette = {
    'bg-primary': '#1A1A2E', 'bg-secondary': '#16213E',
    'accent-bright-yellow': '#FFEB3B', 'accent-light-yellow': '#FFEE58', 'accent-pink': '#EC407A',
    'accent-lilac': '#9C27B0', 'accent-purple': '#6A1B9A', 'accent-light-purple': '#8E24AA',
    'sidebar-bg': '#0F3460', 'text-dark': '#E0E0E0', 'text-muted': '#B0BEC5',
    'text-sidebar-dark': '#E0E0E0', 'border-soft': '#3F51B5',
    'shadow-light': 'rgba(0, 0, 0, 0.2)', 'shadow-medium': 'rgba(0, 0, 0, 0.4)', 'shadow-strong': 'rgba(0, 0, 0, 0.6)',
    'white': '#FFFFFF'
};

const getColors = (isDarkMode: Boolean) => isDarkMode ? darkPalette : lightPalette;

type NotificationItem = {
    _id: string;
    message: string;
    read: boolean;
    status: 'unread' | 'read' | 'dismissed';
    createdAt: string;
    relatedResource?: {
        type: string;
        id: string;
    };
};

const StudentDashboard = () => {
    const [token] = useState(localStorage.getItem('token'));
    const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

    const [activeMenu, setActiveMenu] = useState('dashboard');
    const [darkMode, setDarkMode] = useState(false);
    const [showSidebar, setShowSidebar] = useState(true);
    const [logoutDialog, setLogoutDialog] = useState(false);
    const [showProfilePopup, setShowProfilePopup] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [profileData, setProfileData] = useState({ name: "", email: "", role: "", isTA: false });
    const [warningPopup, setWarningPopup] = useState<NotificationItem | null>(null);

    const navigate = useNavigate();
    const location = useLocation();
    const currentPalette = getColors(darkMode);

    useEffect(() => {
        if (darkMode) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
    }, [darkMode]);

    const { data: notifications = [], refetch: refetchNotifications } = useQuery<NotificationItem[]>({
        queryKey: ['notifications'],
        queryFn: async () => {
            const { data } = await axios.get(`http://localhost:${PORT}/api/notifications`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return data.notifications || [];
        },
        enabled: !!token,
        refetchInterval: 30000 // Poll every 30 seconds
    });
    const unreadCount = notifications.filter((n) => !n.read).length;

    const markAsRead = async (id: string) => {
        await axios.put(`http://localhost:${PORT}/api/notifications/read`, { id }, {
            headers: { Authorization: `Bearer ${token}` }
        });
        refetchNotifications();
    };

    const dismissNotification = async (id: string) => {
        await axios.put(`http://localhost:${PORT}/api/notifications/dismiss`, { id }, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (warningPopup?._id === id) {
            setWarningPopup(null);
        }
        refetchNotifications();
    };

    useEffect(() => {
        if (!token) navigate('/');
        else {
            axios.get(`http://localhost:${PORT}/api/student/profile`, {
                headers: { Authorization: `Bearer ${token}` },
            }).then(res => setProfileData(res.data)).catch(console.error);
        }
    }, [token, navigate]);

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const tab = params.get('tab');
        if (tab === 'peerEvaluation') {
            setActiveMenu('peerEvaluation');
            setSelectedCourseId(null);
        }
    }, [location.search]);

    useEffect(() => {
        const missedDeadlineNotification = notifications.find(
            (notification) =>
                notification.status === 'unread' &&
                typeof notification.message === 'string' &&
                notification.message.includes('missed the evaluation deadline')
        );

        if (missedDeadlineNotification) {
            setWarningPopup(missedDeadlineNotification);
        } else if (warningPopup && !notifications.some((notification) => notification._id === warningPopup._id)) {
            setWarningPopup(null);
        }
    }, [notifications, warningPopup]);

    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    const renderContent = () => {
        switch (activeMenu) {
            case 'dashboard': return <DashboardOverview darkMode={darkMode} />;
            case 'courses':
                return selectedCourseId ? (
                    <CourseExams
                        courseId={selectedCourseId}
                        onBack={() => setSelectedCourseId(null)}
                        darkMode={darkMode}
                    />
                ) : (
                    <CourseList onSelectCourse={(id: string) => setSelectedCourseId(id)} darkMode={darkMode} />
                );
            case 'enrollment': return <EnrollmentSection darkMode={darkMode} />;
            case 'peerEvaluation': return <PeerEvaluationsPending darkMode={darkMode} />;
            case 'viewMarks': return <ViewMarks darkMode={darkMode} />;
            case 'profile': return <ProfileSection darkMode={darkMode} />;
            default: return <p className="text-center" style={{ color: currentPalette['text-muted'] }}>Select a menu</p>;
        }
    };

    return (
        <div className="flex h-screen overflow-hidden" style={{ backgroundColor: currentPalette['bg-primary'] }}>
            {/* Sidebar */}
            <motion.div className={`flex flex-col justify-between py-6 px-4 rounded-r-3xl shadow-xl z-20 overflow-hidden ${showSidebar ? 'w-64' : 'w-20'}`} style={{ backgroundColor: currentPalette['sidebar-bg'] }}>
                <button onClick={() => setShowSidebar(!showSidebar)} className="self-start mb-6 p-2 rounded-full border-2" style={{ borderColor: currentPalette['accent-lilac'] }}>
                    <FiMenu className="text-2xl" style={{ color: currentPalette['text-sidebar-dark'] }} />
                </button>
                <div className="flex-1 flex flex-col items-center">
                    <h2 className={`font-bold mb-10 mt-4 ${showSidebar ? 'text-2xl' : 'text-lg'}`} style={{ color: currentPalette['text-sidebar-dark'] }}>
                        {showSidebar ? 'Student Panel' : 'SP'}
                    </h2>
                    <ul className="space-y-3 w-full">
                        {/* ...existing code... */}
                        {[
                            { key: 'dashboard', icon: FiHome, label: 'Dashboard' },
                            { key: 'courses', icon: FiBook, label: 'Courses' },
                            { key: 'enrollment', icon: FiUploadCloud, label: 'Enrollment' },
                            { key: 'peerEvaluation', icon: FiUsers, label: 'Peer Evaluation' },
                            { key: 'viewMarks', icon: FiCheckCircle, label: 'View Marks' },
                            { key: 'profile', icon: FiUser, label: 'Profile' },
                        ].map(({ key, icon: Icon, label }) => (
                            <li key={key} onClick={() => { setActiveMenu(key); setSelectedCourseId(null); }}
                                className="cursor-pointer flex items-center px-4 py-2 rounded-lg transition-all duration-200"
                                style={{ color: currentPalette['text-sidebar-dark'] }}>
                                <Icon className={`${showSidebar ? 'mr-3 text-xl' : 'text-3xl'}`} />
                                {showSidebar && <span className="font-medium whitespace-nowrap">{label}</span>}
                            </li>
                        ))}
                    </ul>
                </div>
                <button onClick={() => setLogoutDialog(true)} className="flex items-center justify-center gap-2 mt-auto hover:opacity-80" style={{ color: currentPalette['text-sidebar-dark'] }}>
                    <FiLogOut className={`${showSidebar ? 'mr-3 text-xl' : 'text-3xl'}`} />
                    {showSidebar && <span className="font-medium whitespace-nowrap">Logout</span>}
                </button>
            </motion.div>

            {/* Main Content + Top Bar */}
            <div className="flex-1 overflow-y-auto p-6 relative">
                {warningPopup && (
                    <div
                        className="fixed top-24 right-6 z-50 w-96 max-w-[calc(100vw-2rem)] rounded-2xl border p-4 shadow-xl"
                        style={{
                            backgroundColor: darkMode ? '#3a1010' : '#fff4f4',
                            borderColor: darkMode ? '#b91c1c' : '#fca5a5',
                            color: darkMode ? '#fee2e2' : '#7f1d1d',
                        }}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider mb-1">Warning</p>
                                <p className="text-sm font-semibold">{warningPopup.message}</p>
                                <p className="text-xs mt-2 opacity-80">
                                    {new Date(warningPopup.createdAt).toLocaleString()}
                                </p>
                            </div>
                            <button
                                onClick={() => markAsRead(warningPopup._id)}
                                className="px-3 py-1 rounded-lg text-xs font-semibold"
                                style={{
                                    backgroundColor: darkMode ? '#7f1d1d' : '#fecaca',
                                    color: darkMode ? '#fee2e2' : '#7f1d1d',
                                }}
                            >
                                Mark as read
                            </button>
                        </div>
                    </div>
                )}
                {/* Top Right Profile & Notifications Icon */}
                <div className="absolute top-6 right-6 flex items-center gap-4 z-40">
                    
                    {/* Notifications Dropdown */}
                    <div className="relative">
                        <button
                            onClick={() => { setShowNotifications(!showNotifications); setShowProfilePopup(false); }}
                            className="relative h-12 w-12 rounded-full flex items-center justify-center shadow-md border-2"
                            style={{ backgroundColor: currentPalette['bg-secondary'], color: currentPalette['text-dark'], borderColor: currentPalette['border-soft'] }}
                        >
                            <FiBell className="w-6 h-6" />
                            {unreadCount > 0 && (
                                <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full animate-bounce">
                                    {unreadCount}
                                </span>
                            )}
                        </button>
                        {showNotifications && (
                            <div className="absolute right-0 mt-3 w-80 max-h-96 overflow-y-auto rounded-xl shadow-lg z-50 border"
                                 style={{ backgroundColor: currentPalette['bg-secondary'], color: currentPalette['text-dark'], borderColor: currentPalette['border-soft'] }}>
                                <div className="p-4 border-b flex justify-between items-center" style={{ borderColor: currentPalette['border-soft'] }}>
                                    <h3 className="font-bold text-lg">Notifications</h3>
                                    <button onClick={() => setShowNotifications(false)} className="text-gray-500 hover:text-gray-700">✕</button>
                                </div>
                                <div className="p-2">
                                    {notifications.length === 0 ? (
                                        <p className="text-center text-sm py-4 italic" style={{ color: currentPalette['text-muted'] }}>No notifications</p>
                                    ) : (
                                        notifications.map((n) => (
                                            <div key={n._id} onClick={() => !n.read && markAsRead(n._id)}
                                                 className={`p-3 border-b transition-colors ${n.read ? 'opacity-80' : 'cursor-pointer bg-red-50 hover:bg-red-100'}`}
                                                 style={{ borderColor: currentPalette['border-soft'] }}>
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span
                                                                className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
                                                                style={{
                                                                    backgroundColor: n.status === 'unread'
                                                                        ? (darkMode ? '#7f1d1d' : '#fee2e2')
                                                                        : (darkMode ? '#1e3a8a' : '#dbeafe'),
                                                                    color: n.status === 'unread'
                                                                        ? (darkMode ? '#fee2e2' : '#991b1b')
                                                                        : (darkMode ? '#dbeafe' : '#1d4ed8'),
                                                                }}
                                                            >
                                                                {n.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-sm font-medium" style={{ color: n.read ? currentPalette['text-dark'] : '#b91c1c' }}>{n.message}</p>
                                                        <p className="text-xs pt-1" style={{ color: currentPalette['text-muted'] }}>
                                                            {new Date(n.createdAt).toLocaleString()}
                                                        </p>
                                                    </div>
                                                    {n.status === 'read' && (
                                                        <button
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                dismissNotification(n._id);
                                                            }}
                                                            className="px-2 py-1 rounded-md text-xs font-semibold"
                                                            style={{
                                                                backgroundColor: darkMode ? '#1f2937' : '#eef2ff',
                                                                color: darkMode ? '#e5e7eb' : '#4338ca',
                                                            }}
                                                        >
                                                            Dismiss
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Profile Icon */}
                    <div className="relative">
                        <button
                            onClick={() => { setShowProfilePopup(!showProfilePopup); setShowNotifications(false); }}
                            className="h-12 w-12 rounded-full flex items-center justify-center shadow-md border-2"
                            style={{ backgroundColor: currentPalette['accent-lilac'], color: currentPalette.white, borderColor: currentPalette['accent-purple'] }}
                            title="Profile"
                        >
                            <FiUser className="w-6 h-6" />
                        </button>
                        {showProfilePopup && (
                            <div
                                className="absolute right-0 mt-3 w-80 p-4 rounded-b-3xl shadow-lg z-50"
                                style={{
                                    backgroundColor: currentPalette['bg-secondary'],
                                    borderTopLeftRadius: 0,
                                    borderTopRightRadius: 0,
                                    boxShadow: `0 4px 14px ${currentPalette['shadow-medium']}`,
                                    color: currentPalette['text-dark'],
                                }}
                            >
                                <div className="flex justify-between items-center mb-2">
                                    <h2 className="text-xl font-bold">Profile Info</h2>
                                    <button
                                        onClick={() => setShowProfilePopup(false)}
                                        className="text-xl px-2 py-1 rounded-full"
                                        style={{ backgroundColor: currentPalette['accent-pink'], color: currentPalette.white }}
                                    >
                                        ×
                                    </button>
                                </div>
                                <div className="space-y-2 mb-4">
                                    <p><strong>Name:</strong> {profileData.name}</p>
                                    <p><strong>Email:</strong> {profileData.email}</p>
                                    <p><strong>Role:</strong> {profileData.role}</p>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <button
                                        onClick={() => { setActiveMenu('profile'); setSelectedCourseId(null); setShowProfilePopup(false); }}
                                        className="px-4 py-2 rounded-lg font-semibold shadow-md"
                                        style={{ backgroundColor: currentPalette['accent-lilac'], color: currentPalette['accent-purple'] }}
                                    >
                                        Go to Profile
                                    </button>
                                    {profileData.isTA && (
                                        <button
                                            onClick={() => { navigate('/ta'); setShowProfilePopup(false); }}
                                            className="px-4 py-2 rounded-lg font-semibold shadow-md"
                                            style={{ backgroundColor: currentPalette['accent-purple'], color: currentPalette.white }}
                                        >
                                            Go to TA Dashboard
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                <div className="w-full max-w-7xl mx-auto">
                    {renderContent()}
                </div>
            </div>

            {/* Logout Dialog */}
            {logoutDialog && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="p-6 rounded-lg shadow-xl w-80 text-center"
                        style={{ backgroundColor: currentPalette['bg-secondary'], color: currentPalette['text-dark'], boxShadow: `0 8px 25px ${currentPalette['shadow-strong']}` }}>
                        <p className="text-lg font-semibold mb-4">Confirm Logout?</p>
                        <div className="flex justify-around">
                            <button onClick={() => setLogoutDialog(false)} className="px-4 py-2 rounded" style={{ backgroundColor: currentPalette['accent-light-yellow'], color: '#000' }}>Cancel</button>
                            <button onClick={handleLogout} className="px-4 py-2 rounded" style={{ backgroundColor: currentPalette['accent-purple'], color: currentPalette.white }}>Logout</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Dark Mode Toggle */}
            <div className="fixed bottom-6 right-6 z-50">
                <button onClick={() => setDarkMode(!darkMode)} className="h-12 w-12 rounded-full flex items-center justify-center shadow-md"
                    style={{ backgroundColor: darkMode ? currentPalette['accent-purple'] : currentPalette['accent-lilac'], color: 'white' }}>
                    {darkMode ? <FiMoon className="w-6 h-6" /> : <FiSun className="w-6 h-6" />}
                </button>
            </div>
        </div>
    );
};

export default StudentDashboard;
