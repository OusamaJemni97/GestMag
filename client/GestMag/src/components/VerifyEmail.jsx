import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import '../styles/VerifyEmail.css';
import { API_BASE } from '../services/config.js';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  // استخراج رمز التحقق (Token) من رابط الصفحة
  const token = searchParams.get('token');
  const navigate = useNavigate();

  // حالات الصفحة: الانتظار، النجاح، أو الفشل مع الرسالة المصاحبة
  const [status, setStatus] = useState('loading'); // 'loading', 'success', 'error'
  const [message, setMessage] = useState('Vérification de votre compte en cours...');

  useEffect(() => {
    // إذا لم يوجد رمز في الرابط، يعتبر الرابط غير صالح
    if (!token) {
      setStatus('error');
      setMessage('Lien de vérification invalide ou expiré.');
      return;
    }

    // دالة لاستدعاء الـ API الخاص بتوثيق الإيميل في الخادم
    const verify = async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/verify-email/${token}`);
        const data = await response.json();

        if (response.ok) {
          // في حال نجاح التوثيق، نعرض رسالة نجاح ونوجه المستخدم لصفحة الدخول بعد 3 ثواني
          setStatus('success');
          setMessage(data.message || 'Compte vérifié avec succès !');
          setTimeout(() => navigate('/login'), 3000);
        } else {
          // في حال فشل التوثيق (رمز خاطئ أو منتهي مثلاً)
          setStatus('error');
          setMessage(data.message || 'Erreur lors de la vérification.');
        }
      } catch (err) {
        // التعامل مع أخطاء الانقطاع عن السيرفر
        setStatus('error');
        setMessage('Erreur réseau. Veuillez réessayer.');
      }
    };

    verify();
  }, [token, navigate]);

  return (
    <div className="register-container">
      <div className="register-box" style={{ textAlign: 'center' }}>
        <h2 className="register-title">Vérification de l'E-mail</h2>

        {status === 'loading' && (
          <div style={{ margin: '30px 0' }}>
            <div className="dash-spinner" style={{ margin: '0 auto', borderColor: '#e5e5f0', borderTopColor: '#7c3aed' }}></div>
            <p className="register-subtitle" style={{ marginTop: '15px' }}>{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="register-alert success" style={{ margin: '30px 0' }}>
            <span style={{ fontSize: '30px', display: 'block', marginBottom: '10px' }}>✅</span>
            {message}
            <p style={{ marginTop: '10px', fontSize: '12px' }}>Redirection vers la connexion...</p>
          </div>
        )}

        {status === 'error' && (
          <div className="register-alert error" style={{ margin: '30px 0' }}>
            <span style={{ fontSize: '30px', display: 'block', marginBottom: '10px' }}>❌</span>
            {message}
          </div>
        )}

        {status === 'error' && (
          <button onClick={() => navigate('/login')} className="register-btn" style={{ width: '100%' }}>
            Retour à l'accueil
          </button>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
