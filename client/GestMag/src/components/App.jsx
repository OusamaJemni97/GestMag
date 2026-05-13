import { Routes, Route } from 'react-router-dom';
import Login from './Login.jsx';
import VerifyEmail from './VerifyEmail.jsx';
import Dashboard from './Dashboard.jsx';
import '../styles/App.css';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/" element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
    </Routes>
  );
}

export default App;
