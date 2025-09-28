import NetInfo from "@react-native-community/netinfo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  offlineStorageService,
  OfflineSchedule,
  OfflineProfessor,
} from "./offlineStorageService";
import { scheduleService } from "./scheduleService";

export interface SyncResult {
  success: boolean;
  syncedItems: number;
  failedItems: number;
  errors: string[];
}

export interface SyncConfig {
  autoSync: boolean;
  syncInterval: number; // in minutes
  retryAttempts: number;
  batchSize: number;
}

class SyncService {
  private isOnline = false;
  private syncInProgress = false;
  private syncConfig: SyncConfig = {
    autoSync: true,
    syncInterval: 15, // 15 minutes
    retryAttempts: 3,
    batchSize: 50,
  };
  private syncTimer: NodeJS.Timeout | null = null;

  /**
   * Initialize sync service
   */
  async initialize(): Promise<void> {
    try {
      // Initialize offline storage
      await offlineStorageService.initialize();

      // Set up network monitoring
      this.setupNetworkMonitoring();

      // Load sync configuration
      await this.loadSyncConfig();

      // Start auto-sync if enabled
      if (this.syncConfig.autoSync) {
        this.startAutoSync();
      }

      console.log("Sync service initialized successfully");
    } catch (error) {
      console.error("Failed to initialize sync service:", error);
      throw error;
    }
  }

  /**
   * Set up network monitoring
   */
  private setupNetworkMonitoring(): void {
    NetInfo.addEventListener((state) => {
      const wasOnline = this.isOnline;
      this.isOnline = state.isConnected === true;

      // Store online status
      AsyncStorage.setItem("isOnline", this.isOnline.toString());

      // Trigger sync when coming back online
      if (!wasOnline && this.isOnline) {
        console.log("Device is back online, triggering sync...");
        this.syncAll();
      }

      if (!this.isOnline) {
        console.log("Device is offline, using cached data");
      }
    });
  }

  /**
   * Load sync configuration from storage
   */
  private async loadSyncConfig(): Promise<void> {
    try {
      const configString = await AsyncStorage.getItem("syncConfig");
      if (configString) {
        this.syncConfig = { ...this.syncConfig, ...JSON.parse(configString) };
      }
    } catch (error) {
      console.error("Failed to load sync config:", error);
    }
  }

  /**
   * Save sync configuration
   */
  async updateSyncConfig(config: Partial<SyncConfig>): Promise<void> {
    try {
      this.syncConfig = { ...this.syncConfig, ...config };
      await AsyncStorage.setItem("syncConfig", JSON.stringify(this.syncConfig));

      // Restart auto-sync with new config
      if (this.syncConfig.autoSync) {
        this.startAutoSync();
      } else {
        this.stopAutoSync();
      }
    } catch (error) {
      console.error("Failed to update sync config:", error);
    }
  }

  /**
   * Start automatic synchronization
   */
  private startAutoSync(): void {
    this.stopAutoSync(); // Clear any existing timer

    this.syncTimer = setInterval(() => {
      if (this.isOnline && !this.syncInProgress) {
        this.syncAll();
      }
    }, this.syncConfig.syncInterval * 60 * 1000);
  }

  /**
   * Stop automatic synchronization
   */
  private stopAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Perform full synchronization
   */
  async syncAll(professorId?: string): Promise<SyncResult> {
    if (this.syncInProgress) {
      return {
        success: false,
        syncedItems: 0,
        failedItems: 0,
        errors: ["Sync already in progress"],
      };
    }

    if (!this.isOnline) {
      return {
        success: false,
        syncedItems: 0,
        failedItems: 0,
        errors: ["Device is offline"],
      };
    }

    this.syncInProgress = true;
    let totalSynced = 0;
    let totalFailed = 0;
    const errors: string[] = [];

    try {
      // Get professor ID if not provided
      if (!professorId) {
        professorId = await AsyncStorage.getItem("professorId");
        if (!professorId) {
          throw new Error("Professor ID not found");
        }
      }

      // 1. Sync schedules from server
      console.log("Syncing schedules from server...");
      const scheduleResult = await this.syncSchedulesFromServer(professorId);
      totalSynced += scheduleResult.syncedItems;
      totalFailed += scheduleResult.failedItems;
      errors.push(...scheduleResult.errors);

      // 2. Sync professor profile
      console.log("Syncing professor profile...");
      const profileResult = await this.syncProfessorProfile(professorId);
      totalSynced += profileResult.syncedItems;
      totalFailed += profileResult.failedItems;
      errors.push(...profileResult.errors);

      // 3. Upload pending changes
      console.log("Uploading pending changes...");
      const uploadResult = await this.uploadPendingChanges();
      totalSynced += uploadResult.syncedItems;
      totalFailed += uploadResult.failedItems;
      errors.push(...uploadResult.errors);

      // Update last sync time
      await AsyncStorage.setItem("lastFullSync", new Date().toISOString());

      console.log(
        `Sync completed: ${totalSynced} synced, ${totalFailed} failed`
      );

      return {
        success: totalFailed === 0,
        syncedItems: totalSynced,
        failedItems: totalFailed,
        errors,
      };
    } catch (error) {
      console.error("Sync failed:", error);
      return {
        success: false,
        syncedItems: totalSynced,
        failedItems: totalFailed + 1,
        errors: [...errors, (error as Error).message],
      };
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Sync schedules from server
   */
  private async syncSchedulesFromServer(
    professorId: string
  ): Promise<SyncResult> {
    try {
      // Get date range for sync (current month + next month)
      const now = new Date();
      const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      const endDate = new Date(now.getFullYear(), now.getMonth() + 2, 0);

      // Fetch schedules from server
      const schedules = await scheduleService.getProfessorSchedulesForDateRange(
        professorId,
        startDate.toISOString().split("T")[0],
        endDate.toISOString().split("T")[0]
      );

      // Convert to offline format
      const offlineSchedules: OfflineSchedule[] = schedules.map((schedule) => ({
        id: schedule.id,
        professorId: schedule.professorId,
        subject: schedule.subject,
        courseCode: schedule.courseCode,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        dayOfWeek: schedule.dayOfWeek,
        date: schedule.date,
        semester: schedule.semester,
        academicYear: schedule.academicYear,
        room: schedule.room,
        syncStatus: "synced",
        lastModified: new Date().toISOString(),
        isDeleted: false,
      }));

      // Store in offline database
      await offlineStorageService.storeSchedules(offlineSchedules);

      return {
        success: true,
        syncedItems: offlineSchedules.length,
        failedItems: 0,
        errors: [],
      };
    } catch (error) {
      console.error("Failed to sync schedules from server:", error);
      return {
        success: false,
        syncedItems: 0,
        failedItems: 1,
        errors: [(error as Error).message],
      };
    }
  }

  /**
   * Sync professor profile
   */
  private async syncProfessorProfile(professorId: string): Promise<SyncResult> {
    try {
      // This would call your actual professor API
      // For now, we'll use mock data or existing profile
      const existingProfile = await offlineStorageService.getProfessorProfile(
        professorId
      );

      if (!existingProfile) {
        // Create a basic profile if none exists
        const basicProfile: OfflineProfessor = {
          id: professorId,
          name: "Professor", // This should come from API
          email: "",
          department: "",
          employeeId: professorId,
          lastModified: new Date().toISOString(),
        };

        await offlineStorageService.storeProfessorProfile(basicProfile);
      }

      return {
        success: true,
        syncedItems: 1,
        failedItems: 0,
        errors: [],
      };
    } catch (error) {
      console.error("Failed to sync professor profile:", error);
      return {
        success: false,
        syncedItems: 0,
        failedItems: 1,
        errors: [(error as Error).message],
      };
    }
  }

  /**
   * Upload pending changes to server
   */
  private async uploadPendingChanges(): Promise<SyncResult> {
    try {
      const pendingItems = await offlineStorageService.getPendingSyncItems();
      let syncedCount = 0;
      let failedCount = 0;
      const errors: string[] = [];

      // Process schedules in batches
      for (
        let i = 0;
        i < pendingItems.schedules.length;
        i += this.syncConfig.batchSize
      ) {
        const batch = pendingItems.schedules.slice(
          i,
          i + this.syncConfig.batchSize
        );

        for (const schedule of batch) {
          try {
            await this.uploadScheduleToServer(schedule);
            await offlineStorageService.markScheduleForSync(
              schedule.id,
              "pending"
            );
            syncedCount++;
          } catch (error) {
            await offlineStorageService.markScheduleForSync(
              schedule.id,
              "failed"
            );
            failedCount++;
            errors.push(
              `Failed to sync schedule ${schedule.id}: ${
                (error as Error).message
              }`
            );
          }
        }
      }

      return {
        success: failedCount === 0,
        syncedItems: syncedCount,
        failedItems: failedCount,
        errors,
      };
    } catch (error) {
      console.error("Failed to upload pending changes:", error);
      return {
        success: false,
        syncedItems: 0,
        failedItems: 1,
        errors: [(error as Error).message],
      };
    }
  }

  /**
   * Upload individual schedule to server
   */
  private async uploadScheduleToServer(
    schedule: OfflineSchedule
  ): Promise<void> {
    // This would implement the actual API call to upload schedule changes
    // For now, we'll simulate success
    await new Promise((resolve) => setTimeout(resolve, 100));

    // In a real implementation, you would:
    // 1. Convert OfflineSchedule to server format
    // 2. Make API call to update/create schedule
    // 3. Handle response and errors

    console.log(`Uploaded schedule ${schedule.id} to server`);
  }

  /**
   * Force sync specific schedule
   */
  async forceSyncSchedule(scheduleId: string): Promise<boolean> {
    if (!this.isOnline) {
      console.log("Cannot force sync: device is offline");
      return false;
    }

    try {
      // Mark for sync and trigger upload
      await offlineStorageService.markScheduleForSync(scheduleId, "pending");

      const result = await this.uploadPendingChanges();
      return result.success;
    } catch (error) {
      console.error("Failed to force sync schedule:", error);
      return false;
    }
  }

  /**
   * Get schedules (online or offline)
   */
  async getSchedules(
    professorId: string,
    date: string
  ): Promise<OfflineSchedule[]> {
    try {
      if (this.isOnline) {
        // Try to get fresh data from server
        try {
          const onlineSchedules =
            await scheduleService.getProfessorSchedulesForDay(
              professorId,
              date
            );

          // Convert and store offline
          const offlineSchedules: OfflineSchedule[] = onlineSchedules.map(
            (schedule) => ({
              id: schedule.id,
              professorId: schedule.professorId,
              subject: schedule.subject,
              courseCode: schedule.courseCode,
              startTime: schedule.startTime,
              endTime: schedule.endTime,
              dayOfWeek: schedule.dayOfWeek,
              date: schedule.date,
              semester: schedule.semester,
              academicYear: schedule.academicYear,
              room: schedule.room,
              syncStatus: "synced",
              lastModified: new Date().toISOString(),
              isDeleted: false,
            })
          );

          await offlineStorageService.storeSchedules(offlineSchedules);
          return offlineSchedules;
        } catch (error) {
          console.log(
            "Failed to fetch from server, falling back to offline data"
          );
        }
      }

      // Get from offline storage
      return await offlineStorageService.getSchedulesForDate(professorId, date);
    } catch (error) {
      console.error("Failed to get schedules:", error);
      return [];
    }
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<{
    isOnline: boolean;
    syncInProgress: boolean;
    lastSyncTime: string | null;
    pendingChanges: number;
    failedSyncs: number;
  }> {
    const offlineStatus = await offlineStorageService.getSyncStatus();
    const lastSyncTime = await AsyncStorage.getItem("lastFullSync");

    return {
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      lastSyncTime,
      pendingChanges: offlineStatus.pendingChanges,
      failedSyncs: offlineStatus.failedSyncs,
    };
  }

  /**
   * Clear all offline data and resync
   */
  async resetAndResync(professorId: string): Promise<SyncResult> {
    try {
      await offlineStorageService.clearAllData();
      return await this.syncAll(professorId);
    } catch (error) {
      console.error("Failed to reset and resync:", error);
      return {
        success: false,
        syncedItems: 0,
        failedItems: 1,
        errors: [(error as Error).message],
      };
    }
  }

  /**
   * Get offline storage statistics
   */
  async getStorageStats(): Promise<{
    totalSchedules: number;
    syncedSchedules: number;
    pendingSchedules: number;
    failedSchedules: number;
    databaseSize: string;
  }> {
    return await offlineStorageService.getDatabaseStats();
  }

  /**
   * Check if device is online
   */
  isDeviceOnline(): boolean {
    return this.isOnline;
  }

  /**
   * Get sync configuration
   */
  getSyncConfig(): SyncConfig {
    return { ...this.syncConfig };
  }
}

// Export singleton instance
export const syncService = new SyncService();
export default syncService;
