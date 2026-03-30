import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import http from 'http'; // Add this import
import { initDatabase } from './config/database';
import authRoutes from './routes/authRoutes';
import applicationRoutes from './routes/applicationRoutes';
import { verifyEmailConnection } from './services/emailService';
import notificationRoutes from './routes/notificationRoutes';
import { initWebSocket } from './services/websocket'; // Add this import

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server
const server = http.createServer(app);

// Middleware
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api', notificationRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

const startServer = async () => {
  try {
    // Initialize database
    await initDatabase();
    console.log('✅ Database connected successfully');
    
    // Verify email service (non-blocking)
    verifyEmailConnection().catch(() => {});
    
    // Initialize WebSocket
    initWebSocket(server);
    console.log('✅ WebSocket server initialized');
    
    // Start server
    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`🔌 WebSocket server ready for real-time notifications`);
    });
  } catch (error) {
    console.error('❌ Server startup failed:', error);
    process.exit(1);
  }
};

startServer();