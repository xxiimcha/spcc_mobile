import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Schedule } from "../types";

type Props = { visible: boolean; schedule?: Schedule; onClose: () => void };

const ScheduleDetailModal: React.FC<Props> = ({
  visible,
  schedule,
  onClose,
}) => {
  if (!schedule) return null;
  const friendlyTime = (t: string) => {
    const [h, m] = t.split(":");
    const dt = new Date();
    dt.setHours(Number(h), Number(m));
    return dt.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const days: string[] | undefined = (schedule as any)?.days;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Schedule Details</Text>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
              <Ionicons name="close" size={20} color="#333" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.sectionTitle}>
              {schedule.section?.name ?? "—"}
            </Text>
            <Text style={styles.muted}>
              {schedule.academicYear || "—"} • {schedule.semester || "—"}
            </Text>

            <View style={styles.subjectRow}>
              <Ionicons name="book-outline" size={18} color="#3b82f6" />
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.subjectCode}>{schedule.courseCode}</Text>
                <Text style={styles.subjectName}>{schedule.subject}</Text>
              </View>
            </View>

            <View style={styles.grid}>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Room</Text>
                <Text style={styles.gridValue}>
                  {schedule.room?.name ?? "—"}
                  {schedule.room?.type
                    ? ` (${
                        schedule.room?.type.charAt(0).toUpperCase() +
                        schedule.room?.type.slice(1)
                      })`
                    : ""}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Time</Text>
                <Text style={styles.gridValue}>
                  {friendlyTime(schedule.startTime)} -{" "}
                  {friendlyTime(schedule.endTime)}
                </Text>
              </View>
            </View>

            {schedule.date ? (
              <View style={styles.chipsRow}>
                <View style={styles.chip}>
                  <Ionicons name="calendar-outline" size={14} color="#2563eb" />
                  <Text style={styles.chipText}>{schedule.date}</Text>
                </View>
              </View>
            ) : null}

            {Array.isArray(days) && days.length ? (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.gridLabel}>Days</Text>
                <View style={styles.chipsRow}>
                  {days.map((d) => (
                    <View key={d} style={styles.dayChip}>
                      <Text style={styles.dayChipText}>{d}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <TouchableOpacity onPress={onClose} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Close</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    width: "92%",
    maxHeight: "85%",
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#111827" },
  iconBtn: { padding: 6 },
  content: { padding: 16 },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: "#111827" },
  muted: { marginTop: 4, color: "#6b7280" },
  subjectRow: { marginTop: 16, flexDirection: "row", alignItems: "center" },
  subjectCode: { fontWeight: "700", color: "#1f2937" },
  subjectName: { color: "#6b7280" },
  grid: { marginTop: 16, flexDirection: "row", flexWrap: "wrap" },
  gridItem: { width: "50%", marginBottom: 12, paddingRight: 8 },
  gridLabel: { color: "#6b7280", fontSize: 12, textTransform: "uppercase" },
  gridValue: { color: "#111827", marginTop: 2 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    backgroundColor: "#eef2ff",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    marginRight: 8,
    marginTop: 4,
  },
  chipText: { marginLeft: 6, color: "#2563eb", fontWeight: "600" },
  dayChip: {
    backgroundColor: "#e5f2ff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginRight: 6,
    marginTop: 6,
  },
  dayChipText: { color: "#1d4ed8", fontWeight: "600" },
  row: { marginTop: 4, color: "#444" },
  primaryBtn: {
    marginTop: 20,
    backgroundColor: "#2563eb",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "700" },
});

export default ScheduleDetailModal;
