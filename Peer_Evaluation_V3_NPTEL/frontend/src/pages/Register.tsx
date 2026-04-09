import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { FiMoon, FiSun } from 'react-icons/fi';
import axios from 'axios';

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const currentPalette = {
  'accent-purple': '#7c3aed',
  'accent-lilac': '#c4b5fd'
};

type DialogBoxProps = {
  show: boolean;
  message: string;
  type?: 'success' | 'error';
  onClose: () => void;
};

const DialogBox = ({ show, message, type = 'success', onClose }: DialogBoxProps) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-xl px-8 py-8 flex flex-col items-center min-w-[320px]">
        <div className={`text-lg font-semibold mb-2 ${type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
          {message}
        </div>
        <button onClick={onClose} className="bg-purple-700 text-white px-4 py-2 rounded mt-4">
          OK
        </button>
      </div>
    </div>
  );
};

export default function Register() {
  const [darkMode, setDarkMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMsg, setShowMsg] = useState(false);
  const [msgContent, setMsgContent] = useState('');
  const [msgType, setMsgType] = useState<'success' | 'error'>('success');

  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const showMessage = (message: string, type: 'success' | 'error' = 'success') => {
    setMsgContent(message);
    setMsgType(type);
    setShowMsg(true);
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      return showMessage('Passwords do not match', 'error');
    }

    try {
      setIsSubmitting(true);
      showMessage('Registering...');

      const res = await axios.post(
        `http://localhost:${PORT}/api/auth/register`,
        {
          name,
          email,
          password,
          role
        }
      );

      showMessage(res.data.message || 'Registered successfully', 'success');

      setTimeout(() => {
        navigate('/login');
      }, 2000);

    } catch (err: any) {
      console.error(err);
      showMessage(err?.response?.data?.message || 'Registration failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center ${darkMode ? 'dark bg-gray-900' : 'bg-gradient-to-br from-pink-100 to-purple-200'}`}>
      
      <DialogBox show={showMsg} message={msgContent} type={msgType} onClose={() => setShowMsg(false)} />

      <div className="bg-white dark:bg-gray-800 p-8 rounded-xl shadow-lg w-full max-w-md">
        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800 dark:text-white">
          Create Account
        </h2>

        <form onSubmit={handleRegister} className="space-y-4">
          <input
            type="text"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full p-2 border rounded"
            required
          />

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-2 border rounded"
            required
          />

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-2 border rounded pr-10"
              required
            />
            <span onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-2 cursor-pointer">
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </span>
          </div>

          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full p-2 border rounded pr-10"
              required
            />
            <span onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-2 top-2 cursor-pointer">
              {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
            </span>
          </div>

          <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full p-2 border rounded">
            <option value="student">Student</option>
            <option value="teacher">Professor</option>
          </select>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-purple-500 text-white py-2 rounded hover:bg-purple-600"
          >
            {isSubmitting ? 'Registering...' : 'Register'}
          </button>
        </form>

        <p className="text-center mt-4 text-sm">
          Already have an account? <Link to="/login" className="text-purple-600">Login</Link>
        </p>
      </div>

      <button
        onClick={() => setDarkMode(!darkMode)}
        className="fixed bottom-6 right-6 bg-purple-500 text-white p-3 rounded-full"
      >
        {darkMode ? <FiMoon /> : <FiSun />}
      </button>
    </div>
  );
}