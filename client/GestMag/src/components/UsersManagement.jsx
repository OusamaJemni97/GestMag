import { useState, useEffect } from 'react';
import '../styles/UsersManagement.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE + '/gestionUsers';

const UsersManagement = () => {
  // حالات تخزين بيانات المستخدمين وحالة التحميل والأخطاء
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // حالات إدارة نافذة الإدخال (Modal) والبيانات المدخلة
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null); // يتم تعيينه عند تعديل مستخدم موجود
  const [formData, setFormData] = useState({ nom: '', prenom: '', email: '', role_id: '' });
  const [roles, setRoles] = useState([]); // حالة تخزين الأدوار المتاحة (مثل: أدمن، مستخدم، إلخ)

  // حالات جديدة لإدارة طلبات تعديل الملف الشخصي
  const [activeTab, setActiveTab] = useState('users'); // 'users' or 'requests'
  const [profileRequests, setProfileRequests] = useState([]);

  // دالة لجلب قائمة المستخدمين من الخادم
  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`${API}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setUsers(data.data || []);
      } else {
        setError(data.message || 'Erreur lors du chargement des utilisateurs');
      }
    } catch (err) {
      setError('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchProfileRequests();
    fetchRoles();
  }, []);

  const fetchRoles = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      // طلب قائمة الأدوار من الخادم لعرضها في القائمة المنسدلة
      const response = await fetch(`${API}/roles`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setRoles(data.data || []);
        // تعيين الدور الأول كقيمة افتراضية للمستخدم الجديد
        if (data.data && data.data.length > 0) {
          setFormData(prev => ({ ...prev, role_id: data.data[0].id }));
        }
      }
    } catch (err) {
      console.error('Error fetching roles:', err);
    }
  };

  const fetchProfileRequests = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/profile-requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) setProfileRequests(data.data || []);
    } catch (err) {
      console.error('Error fetching profile requests:', err);
    }
  };

  const handleApproveRequest = async (id) => {
    if (!window.confirm('Voulez-vous approuver ce changement ?')) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/profile-requests/${id}/approve`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        alert('Demande approuvée !');
        fetchProfileRequests();
        fetchUsers();
      }
    } catch (err) { alert('Erreur lors de l\'approbation'); }
  };

  const handleRejectRequest = async (id) => {
    if (!window.confirm('Voulez-vous rejeter ce changement ?')) return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/profile-requests/${id}/reject`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        alert('Demande rejetée !');
        fetchProfileRequests();
      }
    } catch (err) { alert('Erreur lors du rejet'); }
  };

  const handleOpenModal = (user = null) => {
    if (user) {
      setEditingUser(user);
      // ملاحظة: نحتاج لمعرف الدور (role_id) للتعديل، حالياً نأخذ أول دور متاح كافتراضي أو نبحث عنه
      setFormData({ 
        nom: user.nom, 
        prenom: user.prenom, 
        email: user.email, 
        role_id: roles.length > 0 ? roles[0].id : '' 
      });
    } else {
      setEditingUser(null);
      setFormData({ 
        nom: '', 
        prenom: '', 
        email: '', 
        role_id: roles.length > 0 ? roles[0].id : '' 
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
  };

  // دالة لمعالجة إرسال نموذج إضافة أو تعديل مستخدم
  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('accessToken');
    // تحديد الرابط والطريقة (POST للإضافة، PUT للتعديل)
    const url = editingUser ? `${API}/${editingUser.id}` : `${API}/`;
    const method = editingUser ? 'PUT' : 'POST';

    // تحقق بسيط من المدخلات الأساسية
    if (!formData.nom || !formData.email) {
      alert("Veuillez remplir les champs obligatoires.");
      return;
    }

    try {
      const payload = { ...formData };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (response.ok) {
        // تحديث القائمة وإغلاق النافذة عند النجاح
        fetchUsers();
        handleCloseModal();
        alert(editingUser ? 'Utilisateur mis à jour' : 'Utilisateur créé avec succès');
      } else {
        alert(data.message || 'Erreur lors de l\'enregistrement');
      }
    } catch (err) {
      alert('Erreur réseau : ' + err.message);
    }
  };

  // دالة لتغيير حالة المستخدم (تفعيل أو حظر)
  const handleToggleStatus = async (user) => {
    if (!window.confirm(`Voulez-vous vraiment changer le statut de ${user.nom} ?`)) return;

    const token = localStorage.getItem('accessToken');
    const newStatus = user.statut === 'ACTIF' ? 'INACTIF' : 'ACTIF';

    try {
      const response = await fetch(`${API}/up/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ statut: newStatus })
      });
      if (response.ok) {
        fetchUsers(); // إعادة جلب البيانات لتحديث الجدول
      } else {
        const data = await response.json();
        alert(data.message || "Erreur lors du changement de statut");
      }
    } catch (err) {
      alert('Erreur réseau lors du changement de statut');
    }
  };

  // دالة للحذف المنطقي للمستخدم (Soft Delete)
  const softDeleteUser = async (id) => {
    if (!window.confirm('Voulez-vous vraiment supprimer cet utilisateur ? (Suppression logique)')) return;

    const token = localStorage.getItem('accessToken');
    try {
      const response = await fetch(`${API}/up/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ statut: 'SUPPRIME' }) // تعيين الحالة كمحذوف في قاعدة البيانات
      });
      if (response.ok) {
        fetchUsers();
      } else {
        alert("Erreur lors de la suppression");
      }
    } catch (err) {
      alert('Erreur réseau lors de la suppression');
    }
  };

  if (loading) return <div className="um-loader">Chargement...</div>;
  if (error) return <div className="um-error">{error}</div>;

  const visibleUsers = users.filter(u => u.statut !== 'SUPPRIME');

  return (
    <div className="um-container">
      <div className="um-tabs">
        <button
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          Liste Utilisateurs
        </button>
        <button
          className={`tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          Demandes de modification ({profileRequests.length})
        </button>
      </div>

      {activeTab === 'users' ? (
        <>
          <div className="um-header">
            <h2 className="um-title">Gestion des Utilisateurs</h2>
            <button className="um-add-btn" onClick={() => handleOpenModal()}>
              + Nouvel Utilisateur
            </button>
          </div>

          <div className="um-table-wrapper">
            <table className="um-table">
              {/* Existing User Table Header */}
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nom</th>
                  <th>Prénom</th>
                  <th>Email</th>
                  <th>Statut</th>
                  <th>Rôle</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map(user => (
                  <tr key={user.id}>
                    <td>#{user.id}</td>
                    <td>{user.nom}</td>
                    <td>{user.prenom}</td>
                    <td>{user.email}</td>
                    <td>
                      <span className={`um-badge ${user.statut === 'ACTIF' ? 'badge-actif' : 'badge-inactif'}`}>
                        {user.statut}
                      </span>
                    </td>
                    <td>{user.roles || 'N/A'}</td>
                    <td>
                      <div className="um-actions">
                        <button className="btn-edit" onClick={() => handleOpenModal(user)}>✎</button>
                        <button className="btn-delete" onClick={() => softDeleteUser(user.id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="um-header">
            <h2 className="um-title">Demandes de Mise à jour Profil</h2>
          </div>
          <div className="um-table-wrapper">
            <table className="um-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Informations Actuelles</th>
                  <th>Modifications Proposées</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {profileRequests.map(req => (
                  <tr key={req.id}>
                    <td>#{req.id}</td>
                    <td>
                      <div className="info-cell old">
                        <p>{req.ancien_nom} {req.ancien_prenom}</p>
                        <small>{req.ancien_email}</small>
                      </div>
                    </td>
                    <td>
                      <div className="info-cell new">
                        <p className={req.ancien_nom !== req.nouveau_nom || req.ancien_prenom !== req.nouveau_prenom ? 'diff' : ''}>
                          {req.nouveau_nom} {req.nouveau_prenom}
                        </p>
                        <small className={req.ancien_email !== req.nouvel_email ? 'diff' : ''}>
                          {req.nouvel_email}
                        </small>
                      </div>
                    </td>
                    <td>{new Date(req.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="um-actions">
                        <button className="btn-approve" onClick={() => handleApproveRequest(req.id)}>✓ Approuver</button>
                        <button className="btn-reject" onClick={() => handleRejectRequest(req.id)}>✕ Rejeter</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {profileRequests.length === 0 && (
                  <tr>
                    <td colSpan="5" className="um-empty">Aucune demande en attente</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Existing Modal logic stays below this point */}

      {isModalOpen && (
        <div className="um-modal-overlay">
          <div className="um-modal">
            <div className="um-modal-header">
              <h3>{editingUser ? 'Modifier l\'utilisateur' : 'Créer un utilisateur'}</h3>
              <button className="close-btn" onClick={handleCloseModal}>&times;</button>
            </div>

            <form onSubmit={handleSubmit} className="um-form">
              <div className="form-row">
                <input required type="text" placeholder="Nom" value={formData.nom} onChange={e => setFormData({ ...formData, nom: e.target.value })} />
                <input required type="text" placeholder="Prénom" value={formData.prenom} onChange={e => setFormData({ ...formData, prenom: e.target.value })} />
              </div>

              <input required type="email" placeholder="Adresse email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />

              <div className="form-group">
                <label>Rôle de l'utilisateur</label>
                <select 
                  required 
                  className="um-select"
                  value={formData.role_id} 
                  onChange={e => setFormData({ ...formData, role_id: e.target.value })}
                >
                  <option value="" disabled>Sélectionner un rôle</option>
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>
                      {role.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div className="um-modal-actions">
                <button type="button" className="btn-cancel" onClick={handleCloseModal}>Annuler</button>
                <button type="submit" className="btn-submit">{editingUser ? 'Sauvegarder' : 'Créer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersManagement;
