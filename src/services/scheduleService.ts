import { ref, get, onValue, off } from "firebase/database";
import { database, auth } from "../../firebase";
import { Schedule, DaySchedule } from "../types";

// ---------- Helpers (normalizers & date utilities) ----------
const normalizeDays = (days: any): string[] => {
  const toTitleDay = (raw: string): string => {
    const clean = (raw || "")
      .toString()
      .toLowerCase()
      .replace(/[^a-z]/g, ""); // strip [, ], ", commas, spaces, etc.

    const map: Record<string, string> = {
      sun: "Sunday",
      sunday: "Sunday",
      mon: "Monday",
      monday: "Monday",
      tue: "Tuesday",
      tues: "Tuesday",
      tuesday: "Tuesday",
      wed: "Wednesday",
      weds: "Wednesday",
      wednesday: "Wednesday",
      thu: "Thursday",
      thur: "Thursday",
      thurs: "Thursday",
      thursday: "Thursday",
      fri: "Friday",
      friday: "Friday",
      sat: "Saturday",
      saturday: "Saturday",
    };
    return map[clean] || "";
  };

  const parseMaybeJsonArray = (s: string): string[] => {
    const trimmed = s.trim();
    // Try JSON first: '["monday","tuesday"]'
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const arr = JSON.parse(trimmed);
        if (Array.isArray(arr)) return arr.map(String);
      } catch {}
    }
    // Fallback: split by commas (e.g., '["monday","tuesday"]' or 'monday,tuesday')
    return trimmed
      .split(",")
      .map((t) => t.replace(/[\[\]"]/g, ""))
      .map((t) => t.trim())
      .filter(Boolean);
  };

  if (!days) return [];

  // Case 1: already an array
  if (Array.isArray(days)) {
    // Some RTDB entries store the entire JSON array as a single string element
    if (days.length === 1 && typeof days[0] === "string") {
      return parseMaybeJsonArray(days[0]).map(toTitleDay).filter(Boolean);
    }
    // Or each item might still be dirty strings
    return days
      .flatMap((d) =>
        typeof d === "string" ? parseMaybeJsonArray(d) : [d?.name || d?.day || ""]
      )
      .map(toTitleDay)
      .filter(Boolean);
  }

  // Case 2: a plain string
  if (typeof days === "string") {
    return parseMaybeJsonArray(days).map(toTitleDay).filter(Boolean);
  }

  // Case 3: object map
  if (typeof days === "object") {
    // Values could be strings like "monday", or boolean map { Monday: true }
    const fromValues = Object.values(days)
      .map((v: any) =>
        typeof v === "string" ? v : v?.name || v?.day || ""
      )
      .filter(Boolean)
      .map(toTitleDay)
      .filter(Boolean);
    if (fromValues.length) return fromValues;

    // Boolean map case
    return Object.keys(days)
      .filter((k) => days[k] === true || days[k] === 1)
      .map(toTitleDay)
      .filter(Boolean);
  }

  return [];
};

const getProfessorIdFlexible = (s: any): string =>
  String(s?.professor?.id ?? s?.prof_id ?? s?.professorId ?? "");

const normalizeScheduleId = (s: any): string =>
  String(s?.id ?? s?.schedule_id ?? s?.scheduleId ?? "");

const getDayName = (date: string): string => {
  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  return dayNames[new Date(date).getDay()];
};

const getDayNumber = (dayName: string): number => {
  const dayMap: { [key: string]: number } = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
  };
  return dayMap[dayName] || 1;
};

// ---------- Mapper (kept flexible to many shapes) ----------
const mapAnyToSchedule = (
  id: string,
  s: any,
  fallbackDate?: string,
  dayNameForDow?: string
): Schedule => {
  const start = (s?.start_time || s?.startTime || "").toString();
  const end = (s?.end_time || s?.endTime || "").toString();
  const roomObj = s?.room || undefined;
  const roomTypeRaw = (roomObj?.type || s?.room_type || "lecture")
    .toString()
    .toLowerCase();
  const normalizedRoomType =
    roomTypeRaw === "lab"
      ? "lab"
      : roomTypeRaw === "seminar"
      ? "seminar"
      : "lecture";

  const sectionRaw = s?.section || undefined;
  const section =
    sectionRaw || s?.section_id || s?.section_name
      ? {
          id: String(sectionRaw?.id || s?.section_id || ""),
          name: sectionRaw?.name || s?.section_name || "",
          gradeLevel: sectionRaw?.grade_level || s?.grade_level || "",
          strand: sectionRaw?.strand || s?.strand || "",
          numberOfStudents:
            Number(
              sectionRaw?.number_of_students ??
                sectionRaw?.max_students ??
                s?.number_of_students ??
                s?.max_students ??
                0
            ) || undefined,
        }
      : undefined;

  return {
    id: String(id),
    professorId: String(
      s?.professorId || s?.prof_id || s?.professor?.id || ""
    ),
    roomId: String(s?.roomId || s?.room_id || roomObj?.id || ""),
    subject: s?.subject?.name || s?.subject || s?.subj_name || "",
    courseCode: s?.subject?.code || s?.courseCode || s?.subj_code || "",
    startTime: start.substring(0, 5),
    endTime: end.substring(0, 5),
    dayOfWeek:
      typeof s?.dayOfWeek === "number"
        ? s.dayOfWeek
        : getDayNumber(dayNameForDow || "Monday"),
    date: s?.date || fallbackDate,
    semester: s?.semester || "",
    academicYear: s?.academicYear || s?.school_year || "",
    room:
      roomObj || s?.room_id
        ? {
            id: String(roomObj?.id || s?.room_id || ""),
            name: roomObj?.name || s?.room_number || roomObj?.number || "",
            building: roomObj?.building || "",
            capacity: Number(roomObj?.capacity || s?.room_capacity || 0),
            type: normalizedRoomType as "lecture" | "lab" | "seminar",
          }
        : undefined,
    section,
  };
};

// ---------- RTDB utility (object/array → array with ids) ----------
const toArrayWithIds = (raw: any): Array<{ id: string; value: any }> => {
  if (!raw) return [];
  if (Array.isArray(raw))
    return raw
      .map((v, i) => ({ id: String(i), value: v }))
      .filter((x) => x.value);
  return Object.keys(raw).map((k) => ({ id: k, value: raw[k] }));
};

// ---------- Live subscription to my schedules (Firebase only) ----------
export const subscribeMySchedules = (
  onChange: (schedules: Schedule[]) => void
) => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    onChange([]);
    return () => {};
  }

  let schedulesUnsubscribe: (() => void) | null = null;
  let isActive = true;

  const setupSubscription = async () => {
    try {
      const professorsRef = ref(database, "professors");
      const professorsSnap = await get(professorsRef);
      if (!isActive) return;

      if (!professorsSnap.exists()) {
        onChange([]);
        return;
      }

      const professors = professorsSnap.val();
      const professorList = Array.isArray(professors)
        ? professors.filter(Boolean)
        : Object.values(professors || {});

      const professor = (professorList as any[]).find(
        (p: any) => p?.email === currentUser.email
      );

      if (!professor) {
        onChange([]);
        return;
      }

      const professorId = String(professor.id);

      const schedulesRef = ref(database, "schedules");
      const handler = (snap: any) => {
        if (!isActive) return;

        if (!snap.exists()) {
          onChange([]);
          return;
        }

        const allSchedules = snap.val();
        const schedulesList = Array.isArray(allSchedules)
          ? allSchedules.filter(Boolean)
          : Object.values(allSchedules || {});

        const mySchedules = (schedulesList as any[])
          .filter((schedule: any) => getProfessorIdFlexible(schedule) === professorId)
          .map((schedule: any) =>
            mapAnyToSchedule(
              normalizeScheduleId(schedule),
              schedule,
              undefined,
              undefined
            )
          );

        onChange(mySchedules);
      };

      onValue(schedulesRef, handler);
      schedulesUnsubscribe = () => {
        off(schedulesRef, "value", handler);
      };
    } catch {
      if (isActive) onChange([]);
    }
  };

  setupSubscription();

  return () => {
    isActive = false;
    if (schedulesUnsubscribe) schedulesUnsubscribe();
  };
};

// ---------- One-time fetch of my schedules (Firebase only) ----------
export const getMySchedulesOnce = async (): Promise<Schedule[]> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error("Not signed in");

  const professorsSnap = await get(ref(database, "professors"));
  if (!professorsSnap.exists()) return [];

  const professors = professorsSnap.val();
  const professorList = Array.isArray(professors)
    ? professors.filter(Boolean)
    : Object.values(professors || {});

  const professor = (professorList as any[]).find(
    (p: any) => p?.email === currentUser.email
  );
  if (!professor) return [];

  const professorId = String(professor.id);

  const schedulesSnap = await get(ref(database, "schedules"));
  if (!schedulesSnap.exists()) return [];

  const allSchedules = schedulesSnap.val();
  const schedulesList = Array.isArray(allSchedules)
    ? allSchedules.filter(Boolean)
    : Object.values(allSchedules || {});

  const mySchedules = (schedulesList as any[])
    .filter((schedule: any) => getProfessorIdFlexible(schedule) === professorId)
    .map((schedule: any) =>
      mapAnyToSchedule(normalizeScheduleId(schedule), schedule)
    );

  return mySchedules;
};

// ---------- Day fetch (Firebase only) ----------
export const getProfessorSchedulesForDay = async (
  professorId: string,
  date: string
): Promise<Schedule[]> => {
  const schedulesRef = ref(database, "schedules");
  const snapshot = await get(schedulesRef);
  if (!snapshot.exists()) return [];

  const raw = snapshot.val();
  const list: any[] = Array.isArray(raw) ? raw.filter(Boolean) : Object.values(raw);

  const dayName = getDayName(date);
  const schedules: Schedule[] = [];

  list.forEach((schedule: any) => {
    const profId = getProfessorIdFlexible(schedule);
    if (profId === String(professorId)) {
      const daysArr = normalizeDays(schedule.days);
      if (daysArr.includes(dayName)) {
        schedules.push({
          id: normalizeScheduleId(schedule),
          professorId: profId,
          roomId: String(schedule?.room?.id ?? schedule?.room_id ?? ""),
          subject:
            schedule?.subject?.name ??
            schedule?.subject ??
            schedule?.subj_name ??
            "",
          courseCode:
            schedule?.subject?.code ??
            schedule?.courseCode ??
            schedule?.subj_code ??
            "",
          startTime: String(schedule?.start_time ?? schedule?.startTime ?? "").substring(0, 5),
          endTime: String(schedule?.end_time ?? schedule?.endTime ?? "").substring(0, 5),
          dayOfWeek: getDayNumber(dayName),
          date,
          semester: schedule?.semester ?? "",
          academicYear: schedule?.school_year ?? schedule?.academicYear ?? "",
          room: schedule?.room
            ? {
                id: String(schedule.room.id ?? ""),
                name: schedule.room.number ?? schedule.room.name ?? "",
                building: schedule.room.building ?? "",
                capacity: Number(schedule.room.capacity ?? 0),
                type: String(schedule.room.type ?? "lecture").toLowerCase() as
                  | "lecture"
                  | "lab"
                  | "seminar",
              }
            : undefined,
        });
      }
    }
  });

  return schedules.sort((a, b) => a.startTime.localeCompare(b.startTime));
};

// ---------- Week fetch (Firebase only) ----------
export const getProfessorSchedulesForWeek = async (
  professorId: string,
  weekStart: string,
  weekEnd: string
): Promise<DaySchedule[]> => {
  const schedulesRef = ref(database, "schedules");
  const snapshot = await get(schedulesRef);
  if (!snapshot.exists()) return [];

  const raw = snapshot.val();
  const list: any[] = Array.isArray(raw) ? raw.filter(Boolean) : Object.values(raw);

  const schedulesMap = new Map<string, Schedule[]>();
  const startDate = new Date(weekStart);
  const endDate = new Date(weekEnd);

  for (const schedule of list) {
    const profId = getProfessorIdFlexible(schedule);
    if (profId !== String(professorId)) continue;

    const daysArr = normalizeDays(schedule.days);
    if (!daysArr.length) continue;

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const currentDate = new Date(d);
      const dateISO = currentDate.toISOString().split("T")[0];
      const dayName = getDayName(dateISO);

      if (!daysArr.includes(dayName)) continue;

      const item: Schedule = {
        id: normalizeScheduleId(schedule),
        professorId: profId,
        roomId: String(schedule?.room?.id ?? schedule?.room_id ?? ""),
        subject:
          schedule?.subject?.name ??
          schedule?.subject ??
          schedule?.subj_name ??
          "",
        courseCode:
          schedule?.subject?.code ??
          schedule?.courseCode ??
          schedule?.subj_code ??
          "",
        startTime: String(schedule?.start_time ?? schedule?.startTime ?? "").substring(0, 5),
        endTime: String(schedule?.end_time ?? schedule?.endTime ?? "").substring(0, 5),
        dayOfWeek: getDayNumber(dayName),
        date: dateISO,
        semester: schedule?.semester ?? "",
        academicYear: schedule?.school_year ?? schedule?.academicYear ?? "",
        room: schedule?.room
          ? {
              id: String(schedule.room.id ?? ""),
              name: schedule.room.number ?? schedule.room.name ?? "",
              building: schedule.room.building ?? "",
              capacity: Number(schedule.room.capacity ?? 0),
              type: String(schedule.room.type ?? "lecture").toLowerCase() as
                | "lecture"
                | "lab"
                | "seminar",
            }
          : undefined,
      };

      if (!schedulesMap.has(dateISO)) schedulesMap.set(dateISO, []);
      schedulesMap.get(dateISO)!.push(item);
    }
  }

  const daySchedules: DaySchedule[] = [];
  schedulesMap.forEach((schedules, date) => {
    daySchedules.push({
      date,
      schedules: schedules.sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      ),
    });
  });

  return daySchedules.sort((a, b) => a.date.localeCompare(b.date));
};

// ---------- Utilities for current/upcoming from a flat list ----------
export const getCurrentAndUpcomingSchedules = (
  schedules: Schedule[]
): {
  current: Schedule | null;
  upcoming: Schedule[];
} => {
  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  let current: Schedule | null = null;
  const upcoming: Schedule[] = [];

  schedules.forEach((schedule) => {
    const [sh, sm] = schedule.startTime.split(":").map((n) => parseInt(n, 10));
    const [eh, em] = schedule.endTime.split(":").map((n) => parseInt(n, 10));
    const scheduleStart = sh * 60 + sm;
    const scheduleEnd = eh * 60 + em;

    if (currentTime >= scheduleStart && currentTime <= scheduleEnd) {
      current = schedule;
    } else if (scheduleStart > currentTime) {
      upcoming.push(schedule);
    }
  });

  return { current, upcoming };
};
