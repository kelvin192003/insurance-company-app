import { api } from './api';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  createdAt: string;
  link?: string;
  metadata?: Record<string, any>;
}

class NotificationService {
  private listeners: ((notifications: Notification[]) => void)[] = [];
  private pollingInterval: NodeJS.Timeout | null = null;
  private currentNotifications: Notification[] = [];

  // Fetch notifications from API
  async fetchNotifications(): Promise<Notification[]> {
    try {
      const response = await api.getNotifications();
      return response.notifications || [];
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      return [];
    }
  }

  // Subscribe to notification updates
  subscribe(callback: (notifications: Notification[]) => void): () => void {
    this.listeners.push(callback);
    // Send current notifications immediately if we have them
    if (this.currentNotifications.length > 0) {
      callback(this.currentNotifications);
    }
    return () => {
      this.listeners = this.listeners.filter(listener => listener !== callback);
    };
  }

  // Notify all subscribers
  private notifySubscribers(notifications: Notification[]) {
    this.currentNotifications = notifications;
    this.listeners.forEach(listener => listener(notifications));
  }

  // Refresh notifications
  async refreshNotifications() {
    const notifications = await this.fetchNotifications();
    this.notifySubscribers(notifications);
  }

  // Start polling for new notifications
  startPolling(intervalMs: number = 30000) {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
    }
    
    // Initial fetch
    this.refreshNotifications();
    
    // Polling
    this.pollingInterval = setInterval(() => {
      this.refreshNotifications();
    }, intervalMs);
  }

  // Stop polling
  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  // Mark notification as read
  async markAsRead(notificationId: string): Promise<void> {
    try {
      await api.markNotificationAsRead(notificationId);
      await this.refreshNotifications();
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      throw error;
    }
  }

  // Mark all as read
  async markAllAsRead(): Promise<void> {
    try {
      await api.markAllNotificationsAsRead();
      await this.refreshNotifications();
    } catch (error) {
      console.error('Failed to mark all as read:', error);
      throw error;
    }
  }

  // Delete notification
  async deleteNotification(notificationId: string): Promise<void> {
    try {
      await api.deleteNotification(notificationId);
      await this.refreshNotifications();
    } catch (error) {
      console.error('Failed to delete notification:', error);
      throw error;
    }
  }

  // Get current notifications (sync)
  getCurrentNotifications(): Notification[] {
    return this.currentNotifications;
  }
}

// Create a single instance for the whole app
export const notificationService = new NotificationService();