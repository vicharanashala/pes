import { useState, useEffect } from "react";
import axios from "axios";
import { FiUserCheck } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";

const PORT = import.meta.env.VITE_BACKEND_PORT || 5000;

const palette = {
  'bg-secondary': '#FFFAF2',
  'sidebar-bg': '#E6E6FA',
  'border-soft': '#F0E6EF',
  'text-dark': '#4B0082',
  'text-muted': '#A9A9A9',
  'text-sidebar-dark': '#4B0082',
};

const ManageRoles = () => {
  const [coursesWithBatches, setCoursesWithBatches] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("");
  const [selectedBatch, setSelectedBatch] = useState<string>("");
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [tas, setTAs] = useState<any[]>([]);
  const [showTAs, setShowTAs] = useState<boolean>(false);

  // 🔥 Create TA
  const [taEmail, setTaEmail] = useState("");

  // 🔥 All TAs table
  const [allTAs, setAllTAs] = useState<any[]>([]);

  useEffect(() => {
    axios
      .get(`http://localhost:${PORT}/api/teacher/courses`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      .then((res) => setCoursesWithBatches(res.data.courses));
  }, []);

  useEffect(() => {
    if (!selectedBatch) return;

    axios
      .get(`http://localhost:${PORT}/api/teacher/ta-candidates/${selectedCourse}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      .then((res) => setStudents(res.data.students));

    axios
      .get(`http://localhost:${PORT}/api/teacher/batch/${selectedBatch}/ta`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      .then((res) => setTAs(res.data.ta || []))
      .catch(() => setTAs([]));
  }, [selectedCourse]);

  // 🔥 Fetch all TAs
  useEffect(() => {
    fetchAllTAs();
  }, []);

  const fetchAllTAs = async () => {
    try {
      const res = await axios.get(`http://localhost:${PORT}/api/auth/all-tas`);
      setAllTAs(res.data.tas);
    } catch {
      setAllTAs([]);
    }
  };

  // 🔥 Create TA
  const handleCreateTA = async () => {
    try {
      const res = await axios.post(
        `http://localhost:${PORT}/api/auth/add-ta`,
        { email: taEmail }
      );
      alert(res.data.message);
      setTaEmail("");
      fetchAllTAs();
    } catch (err: any) {
      alert(err.response?.data?.message || "Error");
    }
  };

  // 🔥 Assign TA
  const handleAssignTA = async () => {
    try {
      const res = await axios.post(
        `http://localhost:${PORT}/api/teacher/batch/${selectedBatch}/assign-ta`,
        { studentId: selectedStudent },
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );
      setMessage(res.data.message);

      const taRes = await axios.get(
        `http://localhost:${PORT}/api/teacher/batch/${selectedBatch}/ta`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );
      setTAs(taRes.data.ta || []);
    } catch (err: any) {
      setMessage(err.response?.data?.message);
    }
  };

  // 🔥 Remove TA from batch
  const handleRemoveTA = async (taId: string) => {
    try {
      await axios.delete(
        `http://localhost:${PORT}/api/teacher/batch/${selectedBatch}/remove-ta/${taId}`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );
      fetchAllTAs();
    } catch {
      setMessage("Error removing TA");
    }
  };

  // 🔥 Delete TA completely
  const handleDeleteTA = async (id: string) => {
    try {
      await axios.delete(`http://localhost:${PORT}/api/auth/delete-ta/${id}`);
      fetchAllTAs();
    } catch {
      setMessage("Delete failed");
    }
  };

  return (
    <div className="flex flex-col items-center w-full pt-10 pb-6">

      {/* CREATE TA */}
      <div className="w-full max-w-lg mb-6">
        <input
          type="email"
          placeholder="Enter TA Email"
          value={taEmail}
          onChange={(e) => setTaEmail(e.target.value)}
          className="border p-2 w-full mb-2"
        />
        <button onClick={handleCreateTA} className="bg-purple-500 text-white px-4 py-2 rounded">
          Add TA
        </button>
      </div>

      {/* ASSIGN TA */}
      <div className="w-full max-w-lg mb-6">
        <select
          onChange={(e) => {
            const [c, b] = e.target.value.split("|");
            setSelectedCourse(c);
            setSelectedBatch(b);
          }}
          className="border p-2 w-full"
        >
          <option>Select Course & Batch</option>
          {coursesWithBatches.flatMap((course) =>
            course.batches.map((batch: any) => (
              <option key={batch._id} value={`${course._id}|${batch._id}`}>
                {course.name} - {batch.name}
              </option>
            ))
          )}
        </select>

        <select
          onChange={(e) => setSelectedStudent(e.target.value)}
          className="border p-2 w-full mt-2"
        >
          <option>Select Student</option>
          {students.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>

        <button onClick={handleAssignTA} className="bg-green-500 text-white px-4 py-2 mt-2 rounded">
          Assign TA
        </button>
      </div>

      {/* ALL TAs TABLE */}
      <div className="w-full max-w-4xl">
        <h2 className="text-xl font-bold mb-3">All TAs</h2>

        <table className="w-full border">
          <thead>
            <tr className="bg-purple-200">
              <th>Name</th>
              <th>Email</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {allTAs.map((ta) => (
              <tr key={ta._id} className="text-center border">
                <td>{ta.name}</td>
                <td>{ta.email}</td>
                <td>
                  <button
                    onClick={() => handleDeleteTA(ta._id)}
                    className="bg-red-500 text-white px-2 py-1 rounded"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {message && <p className="mt-4">{message}</p>}
    </div>
  );
};

export default ManageRoles;