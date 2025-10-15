export interface Professor {
  id: string;
  email: string;
  name: string;
  department?: string;
  employeeId: string;
  username?: string;s
}

export interface Room {
  id: string;
  name: string;
  building: string;
  capacity: number;
  type: "lecture" | "lab" | "seminar";
}

export interface SectionInfo {
  id: string;
  name: string;
  gradeLevel?: string;
  strand?: string;
  numberOfStudents?: number;
}

export interface Schedule {
  id: string;
  professorId: string;
  roomId: string;
  subject: string;
  courseCode: string;
  startTime: string; // Format: "HH:mm"
  endTime: string; // Format: "HH:mm"
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  date?: string; // YYYY-MM-DD format
  semester: string;
  academicYear: string;
  room?: Room;
  section?: SectionInfo;
  professor?: Professor;
}

export interface DaySchedule {
  date: string;
  schedules: Schedule[];
}

export interface WeeklySchedule {
  weekStart: string;
  weekEnd: string;
  days: DaySchedule[];
}

export interface AuthContextType {
  user: Professor | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}
