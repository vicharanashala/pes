# Peer Evaluation System (v3_NPTEL)

An intelligent peer-to-peer evaluation platform with built-in quality control, multi-role authentication, and anomaly detection. 

## Features
* **Role-Based Workflows**: Student, TA, Teacher interfaces.
* **Bulk vs Portal Modes**: Support for QR-encoded printable answer sheets and digital portal uploads.
* **Automated Peer Assignment**: Fair $K$-size peer distribution avoiding self-evaluation.
* **Anomaly Engine**: Advanced Outlier/Z-score computation for highlighting problematic grading.

## Technologies Used
- **Frontend**: React (Vite), TailwindCSS, Chart abstractions.
- **Backend**: Node.js, Express, TS-Node.
- **Database**: MongoDB (Mongoose).
- **Security**: JWT-based auth, BCrypt.

## Initial Setup

1. **Clone & Install Dependencies**
```bash
# Frontend
cd frontend
npm install

# Backend
cd backend
npm install
```

2. **Environment Variables**
In the `/backend` folder, copy `.env.example` to `.env` and fill in your details:
```env
PORT=5000
MONGO_URI=mongodb+srv://<user>:<pwd>@<cluster>.mongodb.net/peer_eval_v3?retryWrites=true&w=majority
JWT_SECRET=super_secret_jwt_key
```

3. **Start the Application**
```bash
# In backend terminal
npm run dev

# In frontend terminal
npm run dev
```

## Available Dashboards

- `/login` : General JWT login interface.
- `/dashboard` : Student portal to upload and evaluate peers.
- `/teacher` : Create assignments and view distribution analytics.
- `/ta` : Resolution center for Z-score flagged assignments.
