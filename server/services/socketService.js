import { Server } from 'socket.io';

let io = null;

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Client Socket.IO connecté: ${socket.id}`);

    socket.on('join_alerts', () => {
      socket.join('alerts_room');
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
