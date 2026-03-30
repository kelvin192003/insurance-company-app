import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  createTestNotification,
  getNotificationPreferences,  // Add this
  updateNotificationPreferences // Add this
} from '../controllers/notificationController';

const router = Router();

// All notification routes require authentication
router.use(authenticate);

// Notification endpoints
router.get('/notifications', getNotifications);
router.get('/notifications/unread/count', getUnreadCount);
router.patch('/notifications/:id/read', markAsRead);
router.patch('/notifications/mark-all-read', markAllAsRead);
router.delete('/notifications/:id', deleteNotification);
router.post('/notifications/test', createTestNotification);

// Notification preferences endpoints
router.get('/notifications/preferences', getNotificationPreferences);
router.put('/notifications/preferences', updateNotificationPreferences);

export default router;