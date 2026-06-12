import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import loginIllustration from '../assets/login-illustration.png';
import '../styles/Login.css';
import { API_BASE } from '../services/config.js';

const Login = () => {
  // تعريف الحالات (States) لإدارة مدخلات المستخدم وعملية التحميل والأخطاء
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false); // لإظهار أو إخفاء كلمة المرور
  const [loading, setLoading] = useState(false); // لمعرفة ما إذا كانت عملية تسجيل الدخول قيد التنفيذ
  const [error, setError] = useState(''); // لتخزين وعرض رسائل الخطأ
  const navigate = useNavigate(); // دالة للتنقل بين الصفحات

  // دالة معالجة إرسال النموذج (Form Submission)
  const handleSubmit = async (e) => {
    e.preventDefault(); // منع الصفحة من إعادة التحميل الافتراضية
    setLoading(true);
    setError('');

    try {
      // إرسال طلب POST إلى الـ API الخاص بتسجيل الدخول في الخادم
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        // في حال النجاح، نقوم بتخزين الرموز (Tokens) في المتصفح (LocalStorage)
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('refreshToken', data.refreshToken);
        // التوجه إلى صفحة لوحة التحكم
        navigate('/dashboard');
      } else {
        // عرض رسالة الخطأ القادمة من السيرفر
        setError(data.message || 'Login failed');
      }
    } catch (err) {
      // التعامل مع أخطاء الشبكة أو السيرفر المتوقف
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        {/* Left Side - Form */}
        <div className="login-left">
          <div className="login-form-wrapper">
            <img src="/GestMag/LOGO_Gestmag.png" alt="GestMag" className="login-logo" />
            <p className="login-welcome">Welcome back !!</p>
            <h1 className="login-title">Log In</h1>

            <form onSubmit={handleSubmit} className="login-form">
              <div className="form-group">
                <label htmlFor="email">Email</label>
                <div className="input-wrapper">
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="login@gmail.com"
                  />
                </div>
              </div>

              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="password">Password</label>
                  <a href="#" className="forgot-password">forgot Password ?</a>
                </div>
                <div className="input-wrapper password-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••••"
                  />
                  <button
                    type="button"
                    className="toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {error && <div className="error-message">{error}</div>}

              <button type="submit" disabled={loading} className="login-btn">
                {loading ? 'Logging in...' : 'LOGIN'}
                {!loading && (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                )}
              </button>
            </form>

          </div>
        </div>

        {/* Right Side - Illustration */}
        <div className="login-right">
          <img
            src={loginIllustration}
            alt="Person working on laptop"
            className="login-illustration"
          />
        </div>
      </div>
    </div>
  );
};

export default Login;