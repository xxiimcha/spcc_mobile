import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export interface NotificationData {
  title: string;
  body: string;
  data?: any;
  scheduleId?: string;
  type?: "schedule_change" | "new_schedule" | "reminder" | "urgent";
}

export interface ScheduleNotification extends NotificationData {
  scheduleId: string;
  professorId: string;
  subject: string;
  room?: string;
  startTime: string;
  endTime: string;
  date: string;
}

class NotificationService {
  private expoPushToken: string | null = null;

  /**
   * Initialize notification service and request permissions
   */
  async initialize(): Promise<boolean> {
    try {
      const token = await this.registerForPushNotificationsAsync();
      if (token) {
        this.expoPushToken = token;
        await this.saveTokenToStorage(token);
        await this.sendTokenToServer(token);
        return true;
      }
      return false;
    } catch (error) {
      console.error("Failed to initialize notifications:", error);
      return false;
    }
  }

  /**
   * Register for push notifications and get Expo push token
   */
  private async registerForPushNotificationsAsync(): Promise<string | null> {
    if (!Device.isDevice) {
      console.warn("Push notifications only work on physical devices");
      return null;
    }

    // Check existing permissions
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    // Request permissions if not granted
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.warn("Push notification permissions not granted");
      return null;
    }

    // Get Expo push token
    try {
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId;
      if (!projectId) {
        throw new Error("Project ID not found in app configuration");
      }

      const token = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      // Configure notification channels for Android
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("schedule-updates", {
          name: "Schedule Updates",
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });

        await Notifications.setNotificationChannelAsync(
          "urgent-notifications",
          {
            name: "Urgent Notifications",
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#FF0000",
            sound: "default",
          }
        );

        await Notifications.setNotificationChannelAsync("reminders", {
          name: "Schedule Reminders",
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#0066CC",
        });
      }

      return token.data;
    } catch (error) {
      console.error("Failed to get push token:", error);
      return null;
    }
  }

  /**
   * Save token to local storage
   */
  private async saveTokenToStorage(token: string): Promise<void> {
    try {
      await AsyncStorage.setItem("expoPushToken", token);
    } catch (error) {
      console.error("Failed to save push token:", error);
    }
  }

  /**
   * Send token to server for push notifications
   */
  private async sendTokenToServer(token: string): Promise<void> {
    try {
      const professorId = await AsyncStorage.getItem("professorId");
      if (!professorId) {
        console.warn("Professor ID not found, cannot register token");
        return;
      }

      // Send to your backend API
      const response = await fetch(
        "http://localhost/spcc_database/register_push_token.php",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            professor_id: professorId,
            push_token: token,
            device_type: Platform.OS,
          }),
        }
      );

      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message);
      }

      console.log("Push token registered successfully");
    } catch (error) {
      console.error("Failed to register push token with server:", error);
    }
  }

  /**
   * Schedule a local notification
   */
  async scheduleLocalNotification(
    notification: NotificationData,
    trigger: Notifications.NotificationTriggerInput
  ): Promise<string> {
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: notification.title,
          body: notification.body,
          data: notification.data,
          sound: notification.type === "urgent" ? "default" : undefined,
        },
        trigger,
      });

      return notificationId;
    } catch (error) {
      console.error("Failed to schedule notification:", error);
      throw error;
    }
  }

  /**
   * Schedule reminder for upcoming class
   */
  async scheduleClassReminder(
    scheduleNotification: ScheduleNotification,
    minutesBefore: number = 15
  ): Promise<string> {
    const classDateTime = new Date(
      `${scheduleNotification.date}T${scheduleNotification.startTime}`
    );
    const reminderTime = new Date(
      classDateTime.getTime() - minutesBefore * 60 * 1000
    );

    // Don't schedule if reminder time is in the past
    if (reminderTime <= new Date()) {
      throw new Error("Reminder time is in the past");
    }

    const notification: NotificationData = {
      title: `Class Starting Soon`,
      body: `${
        scheduleNotification.subject
      } starts in ${minutesBefore} minutes${
        scheduleNotification.room ? ` in ${scheduleNotification.room}` : ""
      }`,
      data: {
        scheduleId: scheduleNotification.scheduleId,
        type: "reminder",
        startTime: scheduleNotification.startTime,
        subject: scheduleNotification.subject,
      },
      type: "reminder",
    };

    return this.scheduleLocalNotification(notification, {
      date: reminderTime,
      channelId: "reminders",
    });
  }

  /**
   * Schedule daily schedule notifications
   */
  async scheduleDailyScheduleReminder(
    hour: number = 6,
    minute: number = 0
  ): Promise<string> {
    const notification: NotificationData = {
      title: "Daily Schedule",
      body: "Check your schedule for today",
      data: {
        type: "daily_reminder",
      },
      type: "reminder",
    };

    return this.scheduleLocalNotification(notification, {
      hour,
      minute,
      repeats: true,
      channelId: "reminders",
    });
  }

  /**
   * Cancel a scheduled notification
   */
  async cancelNotification(notificationId: string): Promise<void> {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch (error) {
      console.error("Failed to cancel notification:", error);
    }
  }

  /**
   * Cancel all scheduled notifications
   */
  async cancelAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch (error) {
      console.error("Failed to cancel all notifications:", error);
    }
  }

  /**
   * Get all scheduled notifications
   */
  async getScheduledNotifications(): Promise<
    Notifications.NotificationRequest[]
  > {
    try {
      return await Notifications.getAllScheduledNotificationsAsync();
    } catch (error) {
      console.error("Failed to get scheduled notifications:", error);
      return [];
    }
  }

  /**
   * Handle notification received while app is foregrounded
   */
  addNotificationReceivedListener(
    listener: (notification: Notifications.Notification) => void
  ): Notifications.Subscription {
    return Notifications.addNotificationReceivedListener(listener);
  }

  /**
   * Handle notification response (user tapped notification)
   */
  addNotificationResponseReceivedListener(
    listener: (response: Notifications.NotificationResponse) => void
  ): Notifications.Subscription {
    return Notifications.addNotificationResponseReceivedListener(listener);
  }

  /**
   * Get current push token
   */
  getPushToken(): string | null {
    return this.expoPushToken;
  }

  /**
   * Update notification preferences
   */
  async updateNotificationPreferences(preferences: {
    classReminders: boolean;
    scheduleChanges: boolean;
    dailyReminder: boolean;
    reminderMinutes: number;
  }): Promise<void> {
    try {
      await AsyncStorage.setItem(
        "notificationPreferences",
        JSON.stringify(preferences)
      );

      // If daily reminder is disabled, cancel it
      if (!preferences.dailyReminder) {
        const scheduled = await this.getScheduledNotifications();
        const dailyReminders = scheduled.filter(
          (n) => n.content.data?.type === "daily_reminder"
        );

        for (const reminder of dailyReminders) {
          await this.cancelNotification(reminder.identifier);
        }
      } else {
        // Schedule new daily reminder
        await this.scheduleDailyScheduleReminder();
      }
    } catch (error) {
      console.error("Failed to update notification preferences:", error);
    }
  }

  /**
   * Get notification preferences
   */
  async getNotificationPreferences(): Promise<{
    classReminders: boolean;
    scheduleChanges: boolean;
    dailyReminder: boolean;
    reminderMinutes: number;
  }> {
    try {
      const preferences = await AsyncStorage.getItem("notificationPreferences");
      if (preferences) {
        return JSON.parse(preferences);
      }
    } catch (error) {
      console.error("Failed to get notification preferences:", error);
    }

    // Default preferences
    return {
      classReminders: true,
      scheduleChanges: true,
      dailyReminder: true,
      reminderMinutes: 15,
    };
  }

  /**
   * Test notification (for debugging)
   */
  async sendTestNotification(): Promise<void> {
    const notification: NotificationData = {
      title: "Test Notification",
      body: "This is a test notification from SPCC Schedule App",
      data: {
        type: "test",
      },
    };

    await this.scheduleLocalNotification(notification, {
      seconds: 2,
    });
  }
}

// Export singleton instance
export const notificationService = new NotificationService();
export default notificationService;
