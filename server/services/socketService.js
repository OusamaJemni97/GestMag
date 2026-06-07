import { Server } from 'socket.io';

let io = null;

export const initSocket = (server) => {
  const corsOrigins = process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',') : ['http://localhost:5173', 'http://localhost:3000'];
  io = new Server(server, {
    cors: {
      origin: corsOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Client Socket.IO connecté: ${socket.id}`);

    socket.on('join_alerts', () => {
      socket.join('alerts_room');
    });

    socket.on('join_updates', () => {
      socket.join('updates_room');
    });

    socket.on('join_notifications', () => {
      socket.join('notifications_room');
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Client Socket.IO déconnecté: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => io;

export const emitLowStockAlert = (alerts) => {
  if (io) {
    io.to('alerts_room').emit('new_low_stock_alert', alerts);
    console.log(`📡 Émis new_low_stock_alert (${alerts.length} alerte(s))`);
  }
};

export const emitStockUpdated = (productId, newQuantity) => {
  if (io) {
    io.to('updates_room').emit('stock_updated', { productId, newQuantity, timestamp: Date.now() });
  }
};

export const emitMovementCreated = (movement) => {
  if (io) {
    io.to('updates_room').emit('movement_created', { movement, timestamp: Date.now() });
  }
};

export const emitDemandeUpdated = (demandeId, statut) => {
  if (io) {
    io.to('updates_room').emit('demande_updated', { demandeId, statut, timestamp: Date.now() });
  }
};
