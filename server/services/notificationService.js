// server/services/notificationService.js
import db from '../config/db.js';
import { getIO } from './socketService.js';

export const createNotification = async (type, message, reference = null) => {
  try {
    const [result] = await db.promise().query(
      'INSERT INTO notifications (type, message, reference_type, reference_id) VALUES (?, ?, ?, ?)',
      [type, message, reference?.type || null, reference?.id || null]
    );

    const notification = {
      id: result.insertId,
      type,
      message,
      reference_type: reference?.type || null,
      reference_id: reference?.id || null,
      created_at: new Date(),
      read_at: null,
    };

    const io = getIO();
    if (io) {
      io.to('notifications_room').emit('new_notification', notification);
    }

    return result.insertId;
  } catch (error) {
    console.error('❌ Error creating notification:', error);
    return null;
  }
};

export const markAsRead = async (id) => {
  const [result] = await db.promise().query(
    "UPDATE notifications SET read_at = NOW() WHERE id = ? AND read_at IS NULL",
    [id]
  );
  return result.affectedRows;
};

export const markAllAsRead = async () => {
  const [result] = await db.promise().query(
    "UPDATE notifications SET read_at = NOW() WHERE read_at IS NULL"
  );
  return result.affectedRows;
};

export const getNotifications = async ({ page = 1, limit = 20, type = null } = {}) => {
  let query = 'SELECT * FROM notifications';
  const params = [];
  const conditions = [];

  if (type) {
    conditions.push('type = ?');
    params.push(type);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY created_at DESC';

  const offset = (page - 1) * limit;
  query += ' LIMIT ? OFFSET ?';
  params.push(Number(limit), offset);

  const [rows] = await db.promise().query(query, params);
  return rows;
};

export const getUnreadCount = async () => {
  const [rows] = await db.promise().query(
    "SELECT COUNT(*) as count FROM notifications WHERE read_at IS NULL"
  );
  return rows[0].count;
};
