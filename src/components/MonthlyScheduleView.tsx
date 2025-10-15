import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getProfessorSchedulesForMonth } from "../services/scheduleService";
import { DaySchedule, Schedule } from "../types";
import ScheduleDetailModal from "./ScheduleDetailModal";

/* ========== Props ========== */
interface MonthlyScheduleViewProps {
  professorId: string;
  currentMonth: Date;                  // any date in the month being shown
  onMonthChange: (monthDate: Date) => void;
}

/* ========== Helpers ========== */
const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);
const toISO = (d: Date) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    .toISOString()
    .slice(0, 10);

const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const addDays = (d: Date, days: number) => {
  const nd = new Date(d);
  nd.setDate(nd.getDate() + days);
  return nd;
};
const monthLabel = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "long", year: "numeric" });

/** Build a 6-week (42 cell) grid covering the visible month (Sun–Sat). */
function buildGrid(monthDate: Date) {
  const s = startOfMonth(monthDate);
  const e = endOfMonth(monthDate);

  // Sunday=0..Saturday=6
  const startWeekday = s.getDay();
  const gridStart = addDays(s, -startWeekday);

  const cells: { date: Date; inMonth: boolean; key: string }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(gridStart, i);
    cells.push({
      date: d,
      inMonth: d.getMonth() === monthDate.getMonth(),
      key: toISO(d),
    });
  }
  return { cells, start: s, end: e };
}

const MonthlyScheduleView: React.FC<MonthlyScheduleViewProps> = ({
  professorId,
  currentMonth,
  onMonthChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [eventsByDate, setEventsByDate] = useState<Record<string, Schedule[]>>(
    {}
  );

  // modal state (reuse your existing modal)
  const [detailOpen, setDetailOpen] = useState(false);
  const [selected, setSelected] = useState<Schedule | undefined>();

  const { cells, start, end } = useMemo(
    () => buildGrid(currentMonth),
    [currentMonth]
  );
  const startISO = useMemo(() => toISO(start), [start]);
  const endISO = useMemo(() => toISO(end), [end]);

  const isToday = (iso: string) => iso === toISO(new Date());
  const openDetail = (s: Schedule) => {
    setSelected(s);
    setDetailOpen(true);
  };
  const closeDetail = () => setDetailOpen(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!professorId) return;
      setLoading(true);
      try {
        // Expected to return DaySchedule[] = [{ date: 'YYYY-MM-DD', schedules: Schedule[] }, ...]
        const days: DaySchedule[] = await getProfessorSchedulesForMonth(
          String(professorId),
          startISO,
          endISO
        );
        if (!alive) return;

        // Normalize/map for O(1) access by date
        const map: Record<string, Schedule[]> = {};
        // ensure all month days exist
        for (
          let d = new Date(start);
          d <= end;
          d = addDays(d, 1)
        ) {
          map[toISO(d)] = [];
        }

        days.forEach((ds) => {
          const sorted = (ds.schedules || [])
            .slice()
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          map[ds.date] = sorted;
        });

        setEventsByDate(map);
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [professorId, startISO, endISO]);

  const prevMonth = () =>
    onMonthChange(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  const nextMonth = () =>
    onMonthChange(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));

  const weekDayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <View style={styles.container}>
      {/* Header with month nav */}
      <View style={styles.header}>
        <TouchableOpacity onPress={prevMonth} style={styles.navButton}>
          <Ionicons name="chevron-back" size={24} color="#2196F3" />
        </TouchableOpacity>

        <Text style={styles.monthTitle}>{monthLabel(currentMonth)}</Text>

        <TouchableOpacity onPress={nextMonth} style={styles.navButton}>
          <Ionicons name="chevron-forward" size={24} color="#2196F3" />
        </TouchableOpacity>
      </View>

      {/* Weekday labels */}
      <View style={styles.weekHeaderRow}>
        {weekDayLabels.map((d) => (
          <Text key={d} style={styles.weekHeaderCell}>
            {d}
          </Text>
        ))}
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={cells}
          keyExtractor={(item) => item.key}
          numColumns={7}
          scrollEnabled={false}
          columnWrapperStyle={styles.row}
          renderItem={({ item }) => {
            const dayKey = item.key; // YYYY-MM-DD
            const dayEvents = eventsByDate[dayKey] || [];
            const d = item.date.getDate();
            const today = isToday(dayKey);

            return (
              <View
                style={[
                  styles.cell,
                  !item.inMonth && styles.cellDim,
                  today && styles.cellToday,
                ]}
              >
                <Text style={[styles.dateNum, !item.inMonth && styles.dateNumDim]}>
                  {d}
                </Text>

                {/* show up to 2 events */}
                {dayEvents.slice(0, 2).map((ev) => (
                  <TouchableOpacity
                    key={ev.id ?? `${dayKey}-${ev.startTime}-${ev.subject}`}
                    activeOpacity={0.85}
                    onPress={() => openDetail({ ...ev, date: dayKey })}
                  >
                    <View style={styles.eventPill}>
                      <Text style={styles.eventText} numberOfLines={1}>
                        {ev.startTime.slice(0, 5)}–{ev.endTime.slice(0, 5)} ·{" "}
                        {ev.subject || ev.courseCode}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}

                {dayEvents.length > 2 && (
                  <View style={styles.moreBadge}>
                    <Text style={styles.moreBadgeText}>
                      +{dayEvents.length - 2} more
                    </Text>
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ padding: 24, alignItems: "center" }}>
              <Text style={{ color: "#999" }}>No schedules this month</Text>
            </View>
          }
        />
      )}

      {/* Detail modal */}
      <ScheduleDetailModal
        visible={detailOpen}
        schedule={selected}
        onClose={closeDetail}
      />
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
  monthTitle: { fontSize: 16, fontWeight: "bold", color: "#333" },

  weekHeaderRow: {
    flexDirection: "row",
    backgroundColor: "#f9fafb",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e6e6e6",
  },
  weekHeaderCell: {
    flex: 1,
    textAlign: "center",
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: "700",
    color: "#6b7280",
  },

  row: {},
  cell: {
    flex: 1,
    minHeight: 92,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#e6e6e6",
    padding: 6,
    backgroundColor: "#fff",
  },
  cellDim: { backgroundColor: "#fafafa" },
  cellToday: { borderWidth: 1, borderColor: "#2196F3" },

  dateNum: {
    fontSize: 12,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 4,
  },
  dateNumDim: { color: "#9ca3af" },

  eventPill: {
    backgroundColor: "#e8f1fe",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginBottom: 4,
  },
  eventText: { fontSize: 11, color: "#1d4ed8" },

  moreBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#eef2ff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
  },
  moreBadgeText: { fontSize: 10, color: "#4338ca", fontWeight: "600" },

  loading: { paddingTop: 24 },
});

export default MonthlyScheduleView;
