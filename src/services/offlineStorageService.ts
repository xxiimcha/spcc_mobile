import * as SQLite from "expo-sqlite";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface OfflineSchedule {
  id: string;
  professorId: string;
  subject: string;
  courseCode: string;
  startTime: string;
  endTime: string;
  dayOfWeek: number;
  date: string;
  semester: string;
  academicYear: string;
  room?: {
    id: string;
    name: string;
    building: string;
    capacity: number;
    type: "lecture" | "lab" | "seminar";
  };
  syncStatus: "synced" | "pending" | "failed";
  lastModified: string;
  isDeleted: boolean;
}

export interface OfflineProfessor {
  id: string;
  name: string;
  email: string;
  department: string;
  employeeId: string;
  phone?: string;
  profileImage?: string;
  lastModified: string;
}

export interface SyncStatus {
  lastSyncTime: string | null;
  pendingChanges: number;
  failedSyncs: number;
  isOnline: boolean;
}

class OfflineStorageService {
  private db: SQLite.SQLiteDatabase | null = null;
  private isInitialized = false;

  /**
   * Initialize the offline database
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // Open or create database
      this.db = await SQLite.openDatabaseAsync("spcc_schedule_offline.db");

      // Create tables
      await this.createTables();

      // Set up database optimization
      await this.optimizeDatabase();

      this.isInitialized = true;
      console.log("Offline storage initialized successfully");
    } catch (error) {
      console.error("Failed to initialize offline storage:", error);
      throw error;
    }
  }

  /**
   * Create necessary tables
   */
  private async createTables(): Promise<void> {
    if (!this.db) throw new Error("Database not initialized");

    // Schedules table
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS schedules (
        id TEXT PRIMARY KEY,
        professor_id TEXT NOT NULL,
        subject TEXT NOT NULL,
        course_code TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        day_of_week INTEGER NOT NULL,
        date TEXT NOT NULL,
        semester TEXT NOT NULL,
        academic_year TEXT NOT NULL,
        room_data TEXT,
        sync_status TEXT DEFAULT 'synced',
        last_modified TEXT NOT NULL,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Professors table
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS professors (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        department TEXT NOT NULL,
        employee_id TEXT NOT NULL,
        phone TEXT,
        profile_image TEXT,
        last_modified TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Sync metadata table
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS sync_metadata (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for performance
    await this.db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_schedules_professor_date 
      ON schedules(professor_id, date)
    `);

    await this.db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_schedules_sync_status 
      ON schedules(sync_status)
    `);

    await this.db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_schedules_date_range 
      ON schedules(date, professor_id)
    `);
  }

  /**
   * Optimize database settings
   */
  private async optimizeDatabase(): Promise<void> {
    if (!this.db) return;

    // Enable WAL mode for better concurrency
    await this.db.execAsync("PRAGMA journal_mode = WAL");

    // Enable foreign keys
    await this.db.execAsync("PRAGMA foreign_keys = ON");

    // Set cache size (in KB)
    await this.db.execAsync("PRAGMA cache_size = -2000");
  }

  /**
   * Store schedules offline
   */
  async storeSchedules(schedules: OfflineSchedule[]): Promise<void> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      await this.db.withTransactionAsync(async () => {
        for (const schedule of schedules) {
          const roomData = schedule.room ? JSON.stringify(schedule.room) : null;

          await this.db!.runAsync(
            `
            INSERT OR REPLACE INTO schedules (
              id, professor_id, subject, course_code, start_time, end_time,
              day_of_week, date, semester, academic_year, room_data,
              sync_status, last_modified, is_deleted
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            [
              schedule.id,
              schedule.professorId,
              schedule.subject,
              schedule.courseCode,
              schedule.startTime,
              schedule.endTime,
              schedule.dayOfWeek,
              schedule.date,
              schedule.semester,
              schedule.academicYear,
              roomData,
              schedule.syncStatus,
              schedule.lastModified,
              schedule.isDeleted ? 1 : 0,
            ]
          );
        }
      });

      await this.updateSyncMetadata(
        "last_schedule_update",
        new Date().toISOString()
      );
    } catch (error) {
      console.error("Failed to store schedules offline:", error);
      throw error;
    }
  }

  /**
   * Get schedules from offline storage
   */
  async getSchedules(
    professorId: string,
    startDate?: string,
    endDate?: string
  ): Promise<OfflineSchedule[]> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      let query = `
        SELECT * FROM schedules 
        WHERE professor_id = ? AND is_deleted = 0
      `;
      const params: any[] = [professorId];

      if (startDate && endDate) {
        query += ` AND date BETWEEN ? AND ?`;
        params.push(startDate, endDate);
      }

      query += ` ORDER BY date, start_time`;

      const result = await this.db.getAllAsync(query, params);

      return result.map((row: any) => ({
        id: row.id,
        professorId: row.professor_id,
        subject: row.subject,
        courseCode: row.course_code,
        startTime: row.start_time,
        endTime: row.end_time,
        dayOfWeek: row.day_of_week,
        date: row.date,
        semester: row.semester,
        academicYear: row.academic_year,
        room: row.room_data ? JSON.parse(row.room_data) : undefined,
        syncStatus: row.sync_status as "synced" | "pending" | "failed",
        lastModified: row.last_modified,
        isDeleted: row.is_deleted === 1,
      }));
    } catch (error) {
      console.error("Failed to get schedules from offline storage:", error);
      throw error;
    }
  }

  /**
   * Get schedules for a specific date
   */
  async getSchedulesForDate(
    professorId: string,
    date: string
  ): Promise<OfflineSchedule[]> {
    return this.getSchedules(professorId, date, date);
  }

  /**
   * Get schedules for current week
   */
  async getSchedulesForWeek(
    professorId: string,
    weekStartDate: string
  ): Promise<OfflineSchedule[]> {
    const startDate = new Date(weekStartDate);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 6);

    return this.getSchedules(
      professorId,
      startDate.toISOString().split("T")[0],
      endDate.toISOString().split("T")[0]
    );
  }

  /**
   * Store professor profile offline
   */
  async storeProfessorProfile(professor: OfflineProfessor): Promise<void> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      await this.db.runAsync(
        `
        INSERT OR REPLACE INTO professors (
          id, name, email, department, employee_id, phone, profile_image, last_modified
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          professor.id,
          professor.name,
          professor.email,
          professor.department,
          professor.employeeId,
          professor.phone || null,
          professor.profileImage || null,
          professor.lastModified,
        ]
      );

      await this.updateSyncMetadata(
        "last_profile_update",
        new Date().toISOString()
      );
    } catch (error) {
      console.error("Failed to store professor profile offline:", error);
      throw error;
    }
  }

  /**
   * Get professor profile from offline storage
   */
  async getProfessorProfile(
    professorId: string
  ): Promise<OfflineProfessor | null> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      const result = await this.db.getFirstAsync(
        `
        SELECT * FROM professors WHERE id = ?
      `,
        [professorId]
      );

      if (!result) return null;

      return {
        id: (result as any).id,
        name: (result as any).name,
        email: (result as any).email,
        department: (result as any).department,
        employeeId: (result as any).employee_id,
        phone: (result as any).phone,
        profileImage: (result as any).profile_image,
        lastModified: (result as any).last_modified,
      };
    } catch (error) {
      console.error(
        "Failed to get professor profile from offline storage:",
        error
      );
      throw error;
    }
  }

  /**
   * Mark schedule for sync
   */
  async markScheduleForSync(
    scheduleId: string,
    syncStatus: "pending" | "failed" = "pending"
  ): Promise<void> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      await this.db.runAsync(
        `
        UPDATE schedules 
        SET sync_status = ?, last_modified = ? 
        WHERE id = ?
      `,
        [syncStatus, new Date().toISOString(), scheduleId]
      );
    } catch (error) {
      console.error("Failed to mark schedule for sync:", error);
      throw error;
    }
  }

  /**
   * Get pending sync items
   */
  async getPendingSyncItems(): Promise<{ schedules: OfflineSchedule[] }> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      const scheduleResult = await this.db.getAllAsync(`
        SELECT * FROM schedules WHERE sync_status IN ('pending', 'failed')
      `);

      const schedules = scheduleResult.map((row: any) => ({
        id: row.id,
        professorId: row.professor_id,
        subject: row.subject,
        courseCode: row.course_code,
        startTime: row.start_time,
        endTime: row.end_time,
        dayOfWeek: row.day_of_week,
        date: row.date,
        semester: row.semester,
        academicYear: row.academic_year,
        room: row.room_data ? JSON.parse(row.room_data) : undefined,
        syncStatus: row.sync_status as "synced" | "pending" | "failed",
        lastModified: row.last_modified,
        isDeleted: row.is_deleted === 1,
      }));

      return { schedules };
    } catch (error) {
      console.error("Failed to get pending sync items:", error);
      throw error;
    }
  }

  /**
   * Clear all offline data
   */
  async clearAllData(): Promise<void> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      await this.db.withTransactionAsync(async () => {
        await this.db!.execAsync("DELETE FROM schedules");
        await this.db!.execAsync("DELETE FROM professors");
        await this.db!.execAsync("DELETE FROM sync_metadata");
      });
    } catch (error) {
      console.error("Failed to clear offline data:", error);
      throw error;
    }
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<SyncStatus> {
    try {
      const lastSyncTime = await this.getSyncMetadata("last_full_sync");
      const pendingSchedules = await this.db?.getFirstAsync(`
        SELECT COUNT(*) as count FROM schedules WHERE sync_status = 'pending'
      `);
      const failedSchedules = await this.db?.getFirstAsync(`
        SELECT COUNT(*) as count FROM schedules WHERE sync_status = 'failed'
      `);

      const isOnline = await this.checkOnlineStatus();

      return {
        lastSyncTime,
        pendingChanges: (pendingSchedules as any)?.count || 0,
        failedSyncs: (failedSchedules as any)?.count || 0,
        isOnline,
      };
    } catch (error) {
      console.error("Failed to get sync status:", error);
      return {
        lastSyncTime: null,
        pendingChanges: 0,
        failedSyncs: 0,
        isOnline: false,
      };
    }
  }

  /**
   * Update sync metadata
   */
  private async updateSyncMetadata(key: string, value: string): Promise<void> {
    if (!this.db) return;

    try {
      await this.db.runAsync(
        `
        INSERT OR REPLACE INTO sync_metadata (key, value, updated_at) 
        VALUES (?, ?, ?)
      `,
        [key, value, new Date().toISOString()]
      );
    } catch (error) {
      console.error("Failed to update sync metadata:", error);
    }
  }

  /**
   * Get sync metadata
   */
  private async getSyncMetadata(key: string): Promise<string | null> {
    if (!this.db) return null;

    try {
      const result = await this.db.getFirstAsync(
        `
        SELECT value FROM sync_metadata WHERE key = ?
      `,
        [key]
      );

      return result ? (result as any).value : null;
    } catch (error) {
      console.error("Failed to get sync metadata:", error);
      return null;
    }
  }

  /**
   * Check online status
   */
  private async checkOnlineStatus(): Promise<boolean> {
    try {
      const isOnline = await AsyncStorage.getItem("isOnline");
      return isOnline === "true";
    } catch {
      return false;
    }
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<{
    totalSchedules: number;
    syncedSchedules: number;
    pendingSchedules: number;
    failedSchedules: number;
    databaseSize: string;
  }> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      const totalResult = await this.db.getFirstAsync(`
        SELECT COUNT(*) as count FROM schedules WHERE is_deleted = 0
      `);

      const syncedResult = await this.db.getFirstAsync(`
        SELECT COUNT(*) as count FROM schedules WHERE sync_status = 'synced' AND is_deleted = 0
      `);

      const pendingResult = await this.db.getFirstAsync(`
        SELECT COUNT(*) as count FROM schedules WHERE sync_status = 'pending' AND is_deleted = 0
      `);

      const failedResult = await this.db.getFirstAsync(`
        SELECT COUNT(*) as count FROM schedules WHERE sync_status = 'failed' AND is_deleted = 0
      `);

      // Get database size (approximate)
      const sizeResult = await this.db.getFirstAsync(`
        SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()
      `);

      const sizeInBytes = (sizeResult as any)?.size || 0;
      const sizeInKB = (sizeInBytes / 1024).toFixed(2);

      return {
        totalSchedules: (totalResult as any)?.count || 0,
        syncedSchedules: (syncedResult as any)?.count || 0,
        pendingSchedules: (pendingResult as any)?.count || 0,
        failedSchedules: (failedResult as any)?.count || 0,
        databaseSize: `${sizeInKB} KB`,
      };
    } catch (error) {
      console.error("Failed to get database stats:", error);
      return {
        totalSchedules: 0,
        syncedSchedules: 0,
        pendingSchedules: 0,
        failedSchedules: 0,
        databaseSize: "0 KB",
      };
    }
  }

  /**
   * Optimize database (vacuum and analyze)
   */
  async optimizeDatabasePerformance(): Promise<void> {
    if (!this.db) throw new Error("Database not initialized");

    try {
      await this.db.execAsync("VACUUM");
      await this.db.execAsync("ANALYZE");
      console.log("Database optimization completed");
    } catch (error) {
      console.error("Failed to optimize database:", error);
      throw error;
    }
  }
}

// Export singleton instance
export const offlineStorageService = new OfflineStorageService();
export default offlineStorageService;
