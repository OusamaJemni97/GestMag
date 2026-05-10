import express from 'express';
import { authorize } from '../middleware/roleMiddleware.js';
import { getUsers, getRoles, getUserById, createUser, updateUserStatus, updateUser, changePassword, getAllProfileRequests, approveProfileUpdate, rejectProfileUpdate } from '../controllers/userController.js';
const gestionUsersRoutes = express.Router();

/**
 * مسارات إدارة المستخدمين (User Management Routes)
 * جميع هذه المسارات تتطلب صلاحية 'administrateur' للوصول إليها
 */

// جلب طلبات تعديل الملف الشخصي المعلقة
gestionUsersRoutes.get('/profile-requests', authorize('administrateur'), getAllProfileRequests);

// الموافقة على طلب تعديل الملف الشخصي
gestionUsersRoutes.put('/profile-requests/:id/approve', authorize('administrateur'), approveProfileUpdate);

// رفض طلب تعديل الملف الشخصي
gestionUsersRoutes.put('/profile-requests/:id/reject', authorize('administrateur'), rejectProfileUpdate);

// مسار جلب قائمة المستخدمين - GET /api/gestionUsers/users
gestionUsersRoutes.get('/users', authorize('administrateur'), getUsers);

// مسار جلب قائمة الأدوار - GET /api/gestionUsers/roles
gestionUsersRoutes.get('/roles', authorize('administrateur'), getRoles);

// مسار جلب مستخدم واحد - GET /api/gestionUsers/users/:id
gestionUsersRoutes.get('/users/:id', authorize('administrateur'), getUserById);

// مسار إنشاء مستخدم جديد - POST /api/gestionUsers/
gestionUsersRoutes.post('/', authorize('administrateur'), createUser);

// مسار تحديث حالة مستخدم (ou soft delete) - PUT /api/gestionUsers/up/:id
gestionUsersRoutes.put('/up/:id', authorize('administrateur'), updateUserStatus);

// مسار تحديث بيانات مستخدم - PUT /api/gestionUsers/:id
gestionUsersRoutes.put('/:id', authorize('administrateur'), updateUser);

//تغيير كلمة المرور - PUT /api/gestionUsers/:id/change-password
gestionUsersRoutes.put('/:id/change-password', changePassword);

export default gestionUsersRoutes;