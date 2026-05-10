import express from 'express';
import { requestProfileUpdate, getMyProfileRequests, changePassword } from '../controllers/profileController.js';

const profileRoutes = express.Router();

/**
 * مسارات الملف الشخصي (Profile Routes)
 * هذه المسارات متاحة لجميع المستخدمين المسجلين (بعد التحقق من التوكن)
 */

// مسار إرسال طلب تحديث المعلومات الشخصية - POST /api/profile/update-request
profileRoutes.post('/update-request', requestProfileUpdate);

// مسار جلب قائمة طلبات المستخدم الحالي - GET /api/profile/my-requests
profileRoutes.get('/my-requests', getMyProfileRequests);

// مسار تغيير كلمة المرور - PUT /api/profile/change-password
profileRoutes.put('/change-password', changePassword);

export default profileRoutes;
