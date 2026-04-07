import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { pool } from '../config/database';
import { sendNotification } from '../services/websocket';

// Helper function to create notification
export const createNotification = async (
  userId: number,
  title: string,
  message: string,
  type: 'info' | 'success' | 'warning' | 'error' = 'info',
  link: string | null = null,
  metadata: any = null,
  preferenceKey: string = 'app_submission'
) => {
  try {
    // Check user preferences before creating notification
    const prefRows = await pool.query(
      `SELECT enabled, in_app_enabled, email_enabled 
       FROM notification_preferences 
       WHERE user_id = $1 AND preference_key = $2`,
      [userId, preferenceKey]
    );
    
    const preferences = prefRows.rows[0];
    
    // If preferences exist and notifications are disabled, don't create
    if (preferences && !preferences.enabled) {
      console.log(`Notification skipped for user ${userId} - preference disabled`);
      return null;
    }
    
    // Determine if in-app notification should be created
    const shouldCreateInApp = !preferences || preferences.in_app_enabled;
    
    let notificationId = null;
    
    // Create in-app notification if enabled
    if (shouldCreateInApp) {
      const result = await pool.query(
        `INSERT INTO notifications (user_id, title, message, type, link, metadata) 
         VALUES ($1, $2, $3, $4, $5, $6) 
         RETURNING id`,
        [userId, title, message, type, link, metadata ? JSON.stringify(metadata) : null]
      );
      
      notificationId = result.rows[0].id;
      
      // Get the created notification
      const newNotification = await pool.query(
        `SELECT id, title, message, type, is_read as "isRead", created_at as "createdAt", link, metadata 
         FROM notifications WHERE id = $1`,
        [notificationId]
      );
      
      const notification = newNotification.rows[0];
      
      // Send real-time notification via WebSocket
      await sendNotification(userId, notification);
    }
    
    // Send email if enabled
    const shouldSendEmail = preferences ? preferences.email_enabled : true;
    if (shouldSendEmail) {
      console.log(`Email notification would be sent to user ${userId} for: ${title}`);
    }
    
    return notificationId;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
};

// Get user notification preferences
export const getNotificationPreferences = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const preferences = await pool.query(
      `SELECT preference_key as id, 
              preference_key as type,
              enabled, 
              email_enabled as email, 
              in_app_enabled as "inApp"
       FROM notification_preferences 
       WHERE user_id = $1`,
      [userId]
    );

    // Map to friendly names
    const friendlyNames: { [key: string]: string } = {
      'app_submission': 'Application Submission',
      'app_approval': 'Application Approval',
      'app_rejection': 'Application Rejection',
      'new_user': 'New User Registration',
      'system_update': 'System Updates',
      'reminders': 'Reminders'
    };

    const formattedPreferences = preferences.rows.map(pref => ({
      id: pref.id,
      type: friendlyNames[pref.type] || pref.type,
      enabled: pref.enabled === true,
      email: pref.email === true,
      inApp: pref.inApp === true
    }));

    res.json({ preferences: formattedPreferences });
  } catch (error) {
    console.error('Error fetching notification preferences:', error);
    res.status(500).json({ error: 'Failed to fetch preferences' });
  }
};

// Update notification preferences
export const updateNotificationPreferences = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { preferences } = req.body;
    
    if (!preferences || !Array.isArray(preferences)) {
      return res.status(400).json({ error: 'Invalid preferences data' });
    }

    // Map display names back to keys
    const keyMap: { [key: string]: string } = {
      'Application Submission': 'app_submission',
      'Application Approval': 'app_approval',
      'Application Rejection': 'app_rejection',
      'New User Registration': 'new_user',
      'System Updates': 'system_update',
      'Reminders': 'reminders'
    };

    // Update each preference
    for (const pref of preferences) {
      const preferenceKey = keyMap[pref.type] || pref.id;
      
      await pool.query(
        `UPDATE notification_preferences 
         SET enabled = $1, 
             email_enabled = $2, 
             in_app_enabled = $3,
             updated_at = NOW()
         WHERE user_id = $4 AND preference_key = $5`,
        [
          pref.enabled || false,
          pref.email || false,
          pref.inApp || false,
          userId,
          preferenceKey
        ]
      );
    }

    res.json({ success: true, message: 'Preferences updated successfully' });
  } catch (error) {
    console.error('Error updating notification preferences:', error);
    res.status(500).json({ error: 'Failed to update preferences' });
  }
};

// Get unread count
export const getUnreadCount = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await pool.query(
      `SELECT COUNT(*) as count 
       FROM notifications 
       WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    );

    const count = parseInt(result.rows[0]?.count) || 0;
    res.json({ count });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ error: 'Failed to fetch unread count' });
  }
};

// Get all notifications
export const getNotifications = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const notifications = await pool.query(
      `SELECT id, title, message, type, is_read as "isRead", created_at as "createdAt", link, metadata 
       FROM notifications 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT 50`,
      [userId]
    );

    res.json({ notifications: notifications.rows });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
};

// Mark as read
export const markAsRead = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    await pool.query(
      `UPDATE notifications 
       SET is_read = TRUE, read_at = NOW() 
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark as read' });
  }
};

// Mark all as read
export const markAllAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    await pool.query(
      `UPDATE notifications 
       SET is_read = TRUE, read_at = NOW() 
       WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error marking all as read:', error);
    res.status(500).json({ error: 'Failed to mark all as read' });
  }
};

// Delete notification
export const deleteNotification = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    await pool.query(
      `DELETE FROM notifications WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
};

// Test notification
export const createTestNotification = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    await createNotification(
      userId,
      'Test Notification',
      'This is a test notification to verify the system is working',
      'info',
      '/admin/dashboard',
      null,
      'system_update'
    );

    res.json({ success: true, message: 'Test notification created' });
  } catch (error) {
    console.error('Error creating test notification:', error);
    res.status(500).json({ error: 'Failed to create test notification' });
  }
};