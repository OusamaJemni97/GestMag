import { io } from 'socket.io-client';
import { SOCKET_URL } from './config.js';

let socket = null;

export const connectSocket = () => {
  if (socket?.connected) return socket;

  socket = io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    console.log('🔌 Socket.IO connecté');
    socket.emit('join_alerts');
    socket.emit('join_updates');
    socket.emit('join_notifications');
  });

  socket.on('disconnect', () => {
    console.log('🔌 Socket.IO déconnecté');
  });

  socket.on('connect_error', (err) => {
    console.warn('⚠️ Socket.IO erreur de connexion:', err.message);
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const getSocket = () => socket;
