import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import OrganizerPortal from './pages/OrganizerPortal';
import StudentPortal from './pages/StudentPortal';
import VerificationPage from './pages/VerificationPage';

function App() {
  return (
    <Router>
      <div className="min-h-screen font-sans">
        <nav className="bg-white shadow p-4">
          <div className="container mx-auto flex justify-between">
            <h1 className="text-xl font-bold text-indigo-600">Proof of Attendance</h1>
            <div className="space-x-4">
              <Link to="/" className="text-gray-600 hover:text-indigo-600">Student</Link>
              <Link to="/organizer" className="text-gray-600 hover:text-indigo-600">Organizer</Link>
              <Link to="/verify" className="text-gray-600 hover:text-indigo-600">Verify</Link>
            </div>
          </div>
        </nav>
        <div className="container mx-auto p-4">
          <Routes>
            <Route path="/" element={<StudentPortal />} />
            <Route path="/organizer" element={<OrganizerPortal />} />
            <Route path="/verify" element={<VerificationPage />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;
