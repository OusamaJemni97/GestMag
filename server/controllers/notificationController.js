// server/controllers/notificationController.js
import { getNotifications, getUnreadCount, markAsRead, markAllAsRead } from '../services/notificationService.js';

export const list = async (req, res) => {
  try {
    const { page, limit, type } = req.query;
    const notifications = await getNotifications({ page, limit, type, userId: req.user.id });
    const total = await getUnreadCount(req.user.id);
    res.json({ success: true, data: notifications, total });
  } catch (error) {
    console.error('❌ Error listing notifications:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

export const unreadCount = async (req, res) => {
  try {
    const count = await getUnreadCount(req.user.id);
    res.json({ success: true, count });
  } catch (error) {
    console.error('❌ Error getting unread count:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

export const read = async (req, res) => {
  try {
    const { id } = req.params;
    const affected = await markAsRead(id, req.user.id);
    res.json({ success: true, affectedRows: affected });
  } catch (error) {
    console.error('❌ Error marking notification as read:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

export const readAll = async (req, res) => {
  try {
    const affected = await markAllAsRead(req.user.id);
    res.json({ success: true, affectedRows: affected });
  } catch (error) {
    console.error('❌ Error marking all as read:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};
