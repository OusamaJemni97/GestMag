import { useState, useEffect } from 'react';
import '../styles/ProfilePage.css';
import { API_BASE } from '../services/config.js';

const API_PROFILE = API_BASE + '/profile';

const ProfilePage = ({ currentUser }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    nouveau_nom: currentUser?.nom || '',
    nouveau_prenom: currentUser?.prenom || '',
    nouvel_email: currentUser?.email || ''
  });
  // حالة تخزين بيانات تغيير كلمة المرور
  const [passwordData, setPasswordData] = useState({
    ancienMotDePasse: '',
    nouveauMotDePasse: '',
    confirmPassword: ''
  });
  const [message, setMessage] = useState({ text: '', type: '' });
  const [pwdMessage, setPwdMessage] = useState({ text: '', type: '' });
  // حالات لإظهار أو إخفاء كلمات المرور (القديمة، الجديدة، والتأكيد)
  const [showOldPwd, setShowOldPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const fetchMyRequests = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_PROFILE}/my-requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setRequests(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyRequests();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ text: '', type: '' });

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_PROFILE}/update-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: 'success' });
        fetchMyRequests();
      } else {
        setMessage({ text: data.message || 'Erreur lors de l\'envoi', type: 'error' });
      }
    } catch (err) {
      setMessage({ text: 'Erreur réseau', type: 'error' });
    }
  };

  // دالة معالجة تغيير كلمة المرور
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMessage({ text: '', type: '' });

    // التحقق من تطابق كلمتي المرور الجديدتين
    if (passwordData.nouveauMotDePasse !== passwordData.confirmPassword) {
      setPwdMessage({ text: 'Les mots de passe ne correspondent pas', type: 'error' });
      return;
    }

    try {
      const token = localStorage.getItem('accessToken');
      // إرسال طلب تغيير كلمة المرور إلى الخادم
      // Backend Logic: التحقق من كلمة المرور القديمة في قاعدة البيانات ثم تحديثها بكلمة المرور الجديدة بعد تشفيرها
      const res = await fetch(`${API_PROFILE}/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ancienMotDePasse: passwordData.ancienMotDePasse,
          nouveauMotDePasse: passwordData.nouveauMotDePasse
        })
      });

      const data = await res.json();
      if (res.ok) {
        setPwdMessage({ text: 'Mot de passe modifié avec succès', type: 'success' });
        // إفراغ الحقول بعد النجاح
        setPasswordData({ ancienMotDePasse: '', nouveauMotDePasse: '', confirmPassword: '' });
      } else {
        setPwdMessage({ text: data.message || 'Erreur lors de la modification', type: 'error' });
      }
    } catch (err) {
      setPwdMessage({ text: 'Erreur réseau', type: 'error' });
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'EN_ATTENTE': return <span className="status-badge pending">En attente</span>;
      case 'APPROUVE': return <span className="status-badge approved">Approuvé</span>;
      case 'REJETE': return <span className="status-badge rejected">Rejeté</span>;
      default: return null;
    }
  };

  return (
    <div className="profile-container">
      <div className="profile-layout">
        
        <div className="profile-forms-column">
          {/* Form Section */}
          <div className="profile-card profile-form-section">
          <h2 className="section-title">Modifier mon profil</h2>
          <p className="section-desc">
            Vos modifications ne seront effectives qu'après approbation par l'administrateur.
          </p>

          <form onSubmit={handleSubmit} className="profile-form">
            <div className="form-group">
              <label>Nom</label>
              <input 
                type="text" 
                value={formData.nouveau_nom} 
                onChange={(e) => setFormData({...formData, nouveau_nom: e.target.value})}
                placeholder="Votre nouveau nom"
                required
              />
            </div>
            <div className="form-group">
              <label>Prénom</label>
              <input 
                type="text" 
                value={formData.nouveau_prenom} 
                onChange={(e) => setFormData({...formData, nouveau_prenom: e.target.value})}
                placeholder="Votre nouveau prénom"
              />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input 
                type="email" 
                value={formData.nouvel_email} 
                onChange={(e) => setFormData({...formData, nouvel_email: e.target.value})}
                placeholder="Votre nouvel email"
                required
              />
            </div>

            {message.text && (
              <div className={`message-alert ${message.type}`}>
                {message.text}
              </div>
            )}

            <button type="submit" className="submit-btn shadow-neon">
              Envoyer la demande
            </button>
          </form>
        </div>

        {/* Change Password Section */}
        <div className="profile-card profile-form-section">
          <h2 className="section-title">Changer le mot de passe</h2>
          <p className="section-desc">
            Sécurisez votre compte en mettant à jour votre mot de passe.
          </p>

          <form onSubmit={handlePasswordChange} className="profile-form">
            <div className="form-group">
              <label>Ancien mot de passe</label>
              <div className="pwd-input-wrapper">
                <input 
                  type={showOldPwd ? 'text' : 'password'} 
                  value={passwordData.ancienMotDePasse} 
                  onChange={(e) => setPasswordData({...passwordData, ancienMotDePasse: e.target.value})}
                  placeholder="••••••••"
                  required
                />
                <button type="button" className="pwd-toggle" onClick={() => setShowOldPwd(!showOldPwd)}>
                  {showOldPwd ? (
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
            <div className="form-group">
              <label>Nouveau mot de passe</label>
              <div className="pwd-input-wrapper">
                <input 
                  type={showNewPwd ? 'text' : 'password'} 
                  value={passwordData.nouveauMotDePasse} 
                  onChange={(e) => setPasswordData({...passwordData, nouveauMotDePasse: e.target.value})}
                  placeholder="••••••••"
                  required
                />
                <button type="button" className="pwd-toggle" onClick={() => setShowNewPwd(!showNewPwd)}>
                  {showNewPwd ? (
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
            <div className="form-group">
              <label>Confirmer le mot de passe</label>
              <div className="pwd-input-wrapper">
                <input 
                  type={showConfirmPwd ? 'text' : 'password'} 
                  value={passwordData.confirmPassword} 
                  onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                  placeholder="••••••••"
                  required
                />
                <button type="button" className="pwd-toggle" onClick={() => setShowConfirmPwd(!showConfirmPwd)}>
                  {showConfirmPwd ? (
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

            {pwdMessage.text && (
              <div className={`message-alert ${pwdMessage.type}`}>
                {pwdMessage.text}
              </div>
            )}

            <button type="submit" className="submit-btn shadow-purple">
              Changer le mot de passe
            </button>
          </form>
        </div>
        </div>

        {/* History Section */}
        <div className="profile-card profile-history-section">
          <h2 className="section-title">Mes demandes récentes</h2>
          
          <div className="history-list">
            {loading ? (
              <p className="loading-text">Chargement...</p>
            ) : requests.length > 0 ? (
              requests.map(req => (
                <div key={req.id} className="history-item">
                  <div className="history-info">
                    <p className="req-name">{req.nouveau_nom} {req.nouveau_prenom}</p>
                    <p className="req-email">{req.nouvel_email}</p>
                    <p className="req-date">{new Date(req.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="history-status">
                    {getStatusBadge(req.statut)}
                  </div>
                </div>
              ))
            ) : (
              <p className="empty-history">Aucune demande envoyée.</p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default ProfilePage;
