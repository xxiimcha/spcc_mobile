import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Schedule } from "../types";

interface ScheduleCardProps {
  schedule: Schedule;
  isCurrent?: boolean;
  isUpcoming?: boolean;
  onPress?: (s: Schedule) => void;
}

const ScheduleCard: React.FC<ScheduleCardProps> = ({
  schedule,
  isCurrent = false,
  isUpcoming = false,
  onPress,
}) => {
  const getStatusColor = () => {
    if (isCurrent) return "#4CAF50";
    if (isUpcoming) return "#FF9800";
    return "#2196F3";
  };

  const getStatusText = () => {
    if (isCurrent) return "Current";
    if (isUpcoming) return "Upcoming";
    return "Scheduled";
  };

  const Container: any = onPress ? TouchableOpacity : View;
  return (
    <Container
      style={[styles.card, { borderLeftColor: getStatusColor() }]}
      onPress={onPress ? () => onPress(schedule) : undefined}
      activeOpacity={0.85}
    >
      <View style={styles.header}>
        <View style={styles.timeContainer}>
          <Ionicons name="time" size={16} color="#666" />
          <Text style={styles.timeText}>
            {schedule.startTime} - {schedule.endTime}
          </Text>
        </View>
        <View
          style={[styles.statusBadge, { backgroundColor: getStatusColor() }]}
        >
          <Text style={styles.statusText}>{getStatusText()}</Text>
        </View>
      </View>

      <Text style={styles.subjectText}>{schedule.subject}</Text>
      <Text style={styles.courseText}>{schedule.courseCode}</Text>

      <View style={styles.locationContainer}>
        <Ionicons name="location" size={16} color="#666" />
        <Text style={styles.locationText}>
          {schedule.room?.name || "Room TBD"}
        </Text>
      </View>
    </Container>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  timeContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  timeText: {
    marginLeft: 6,
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  subjectText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  courseText: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8,
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  locationText: {
    marginLeft: 6,
    fontSize: 14,
    color: "#666",
  },
});

export default ScheduleCard;
