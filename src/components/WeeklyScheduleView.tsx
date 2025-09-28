import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  SectionList,
  SectionListData,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getProfessorSchedulesForWeek } from "../services/scheduleService";
import { DaySchedule, Schedule } from "../types";
import ScheduleDetailModal from "./ScheduleDetailModal";

interface WeeklyScheduleViewProps {
  professorId: string;
  currentWeek: Date;
  onWeekChange: (week: Date) => void;
}

const { width } = Dimensions.get("window");

const toISO = (d: Date) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    .toISOString()
    .slice(0, 10);

const startOfWeek = (d: Date, weekStartsOn: 0 | 1 = 0) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const wd = x.getDay();
  const diff = (wd < weekStartsOn ? 7 : 0) + wd - weekStartsOn;
  x.setDate(x.getDate() - diff);
  return x;
};
const endOfWeek = (d: Date, weekStartsOn: 0 | 1 = 0) => {
  const s = startOfWeek(d, weekStartsOn);
  const e = new Date(s);
  e.setDate(s.getDate() + 6);
  e.setHours(23, 59, 59, 999);
  return e;
};

const WeeklyScheduleView: React.FC<WeeklyScheduleViewProps> = ({
  professorId,
  currentWeek,
  onWeekChange,
}) => {
  const [weekSchedules, setWeekSchedules] = useState<DaySchedule[]>([]);
  const [loading, setLoading] = useState(false);

  // modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [selected, setSelected] = useState<Schedule | undefined>();

  const week = useMemo(() => {
    const start = startOfWeek(currentWeek, 0); // 0 = Sunday start
    const end = endOfWeek(currentWeek, 0);
    const days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
    return { start, end, days, startISO: toISO(start), endISO: toISO(end) };
  }, [currentWeek]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!professorId) return;
      setLoading(true);
      try {
        const data = await getProfessorSchedulesForWeek(
          String(professorId),
          week.startISO,
          week.endISO
        );
        if (!alive) return;

        // Ensure each day exists and items are sorted
        const map: Record<string, Schedule[]> = {};
        week.days.forEach((d) => (map[toISO(d)] = []));
        data.forEach((ds) => (map[ds.date] = (ds.schedules || []).slice().sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        )));

        const normalized: DaySchedule[] = week.days.map((d) => {
          const k = toISO(d);
          return { date: k, schedules: map[k] || [] };
        });
        setWeekSchedules(normalized);
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [professorId, week.startISO, week.endISO]);

  const navigateWeek = (dir: "prev" | "next") => {
    const d = new Date(currentWeek);
    d.setDate(currentWeek.getDate() + (dir === "next" ? 7 : -7));
    onWeekChange(d);
  };

  const isToday = (iso: string) => iso === toISO(new Date());

  const dayHeaderLabel = (iso: string) => {
    const d = new Date(iso + "T00:00:00Z");
    const name = d.toLocaleDateString("en-US", { weekday: "long" });
    const dateStr = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    return `${name} • ${dateStr}`;
  };

  const formatTime = (t: string) => t.slice(0, 5);

  const openDetail = (s: Schedule) => {
    setSelected(s);
    setDetailOpen(true);
  };
  const closeDetail = () => setDetailOpen(false);

  // Build SectionList sections
  const sections = useMemo(
    () =>
      weekSchedules.map((ds) => ({
        title: dayHeaderLabel(ds.date),
        date: ds.date,
        data: ds.schedules.length ? ds.schedules : ([{ __empty: true } as any] as Schedule[]),
      })),
    [weekSchedules]
  ) as Array<SectionListData<Schedule> & { date: string; title: string }>;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigateWeek("prev")} style={styles.navButton}>
          <Ionicons name="chevron-back" size={24} color="#2196F3" />
        </TouchableOpacity>

        <Text style={styles.weekTitle}>
          {week.start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} –{" "}
          {week.end.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </Text>

        <TouchableOpacity onPress={() => navigateWeek("next")} style={styles.navButton}>
          <Ionicons name="chevron-forward" size={24} color="#2196F3" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item, index) => (item?.id ? `${item.id}-${index}` : `empty-${index}`)}
          stickySectionHeadersEnabled
          contentContainerStyle={{ paddingBottom: 24 }}
          renderSectionHeader={({ section }) => {
            const today = isToday((section as any).date);
            return (
              <View style={[styles.sectionHeader, today && styles.sectionHeaderToday]}>
                <Text style={[styles.sectionHeaderText, today && styles.sectionHeaderTextToday]}>
                  {section.title}
                </Text>
              </View>
            );
          }}
          renderItem={({ item, section }) => {
            if ((item as any).__empty) {
              return (
                <View style={styles.noSchedule}>
                  <Text style={styles.noScheduleText}>No classes</Text>
                </View>
              );
            }
            const s = item as Schedule;
            return (
              <TouchableOpacity activeOpacity={0.85} onPress={() => openDetail({ ...s, date: (section as any).date })}>
                <View style={styles.card}>
                  <View style={styles.row}>
                    <Ionicons name="time-outline" size={16} color="#666" />
                    <Text style={styles.timeText}>
                      {formatTime(s.startTime)}–{formatTime(s.endTime)}
                    </Text>
                  </View>

                  <Text style={styles.subject} numberOfLines={2}>
                    {s.subject || s.courseCode}
                  </Text>

                  {!!s.room?.name && (
                    <View style={[styles.row, { marginTop: 6 }]}>
                      <Ionicons name="business-outline" size={16} color="#666" />
                      <Text style={styles.roomText}>{s.room.name}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          SectionSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListEmptyComponent={
            <View style={{ padding: 24, alignItems: "center" }}>
              <Text style={{ color: "#999" }}>No schedules this week</Text>
            </View>
          }
        />
      )}

      {/* Detail modal */}
      <ScheduleDetailModal visible={detailOpen} schedule={selected} onClose={closeDetail} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  navButton: { padding: 8 },
  weekTitle: { fontSize: 16, fontWeight: "bold", color: "#333" },
  loading: { paddingTop: 24 },

  sectionHeader: {
    backgroundColor: "#eef5ff",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#dfe8f5",
  },
  sectionHeaderToday: {
    backgroundColor: "#2196F3",
  },
  sectionHeaderText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1565C0",
  },
  sectionHeaderTextToday: {
    color: "#fff",
  },

  card: {
    backgroundColor: "#fff",
    marginHorizontal: 12,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: "#2196F3",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeText: { marginLeft: 6, color: "#666", fontSize: 12, fontWeight: "600" },
  subject: { marginTop: 6, fontWeight: "700", fontSize: 14, color: "#333" },
  roomText: { marginLeft: 6, color: "#666", fontSize: 12 },

  noSchedule: {
    backgroundColor: "#fff",
    marginHorizontal: 12,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: "#B0BEC5",
  },
  noScheduleText: { color: "#999", fontStyle: "italic", fontSize: 12 },
});

export default WeeklyScheduleView;
