import { Server } from 'socket.io';
import http from 'http';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database';

let io: Server;

export const initWebSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true
    }
  });

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error'));
      }
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
      socket.data.userId = decoded.id;
      socket.data.userRole = decoded.role;
      next();
    } catch (err) {
      console.error('WebSocket auth error:', err);
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.data.userId} (${socket.data.userRole})`);
    
    // Join user's personal room for targeted notifications
    socket.join(`user_${socket.data.userId}`);
    
    // Send initial unread count
    sendUnreadCount(socket.data.userId);
    
    socket.on('disconnect', () => {
      console.log(`🔌 User disconnected: ${socket.data.userId}`);
    });
    
    socket.on('mark-read', async (notificationId) => {
      try {
        await pool.query(
          'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = $1 AND user_id = $2',
          [notificationId, socket.data.userId]
        );
        sendUnreadCount(socket.data.userId);
      } catch (error) {
        console.error('Error marking read via socket:', error);
      }
    });
  });
  
  return io;
};

// Function to send unread count to user
const sendUnreadCount = async (userId: number) => {
  try {
    const result = await pool.query(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [userId]
    );
    const count = parseInt(result.rows[0]?.count) || 0;
    io.to(`user_${userId}`).emit('unread_count', { count });
  } catch (error) {
    console.error('Error sending unread count:', error);
  }
};

// Function to send notification to user in real-time
export const sendNotification = async (userId: number, notification: any) => {
  try {
    io.to(`user_${userId}`).emit('new_notification', notification);
    sendUnreadCount(userId);
    console.log(`📡 Real-time notification sent to user ${userId}`);
  } catch (error) {
    console.error('Error sending real-time notification:', error);
  }
};

export const getIO = () => io;