import { Routes, Route } from 'react-router-dom';
import Login from './Login.jsx';
import VerifyEmail from './VerifyEmail.jsx';
import Dashboard from './Dashboard.jsx';
import '../styles/App.css';

function App() {
  return (
    // تعريف المسارات الخاصة بالتطبيق باستخدام react-router-dom
    <Routes>
      // مسار صفحة تسجيل الدخول
      <Route path="/login" element={<Login />} />
      // مسار صفحة تفعيل البريد الإلكتروني (يستقبل التوكن في الرابط)
      <Route path="/verify-email" element={<VerifyEmail />} />
      // المسار الرئيسي: يوجه المستخدم لصفحة تسجيل الدخول افتراضياً
      <Route path="/" element={<Login />} />
      // مسار لوحة التحكم الرئيسية
      <Route path="/dashboard" element={<Dashboard />} />
    </Routes>
  );
}

export default App;
