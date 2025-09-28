import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../contexts/AuthContext";
import WeeklyScheduleView from "../components/WeeklyScheduleView";

const ScheduleScreen = () => {
  const { user, signOut } = useAuth();
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [viewMode, setViewMode] = useState<"week" | "month">("week");

  const handleWeekChange = (week: Date) => {
    setCurrentWeek(week);
  };

  const goToToday = () => {
    setCurrentWeek(new Date());
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  if (!user) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>User not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.title}>Full Schedule</Text>
            <Text style={styles.subtitle}>{user.name}</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.todayButton} onPress={goToToday}>
              <Ionicons name="today" size={20} color="#2196F3" />
              <Text style={styles.todayButtonText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.signOutButton}
              onPress={handleSignOut}
            >
              <Ionicons name="log-out-outline" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.viewModeContainer}>
        <TouchableOpacity
          style={[
            styles.viewModeButton,
            viewMode === "week" && styles.activeViewMode,
          ]}
          onPress={() => setViewMode("week")}
        >
          <Ionicons
            name="calendar"
            size={16}
            color={viewMode === "week" ? "#fff" : "#2196F3"}
          />
          <Text
            style={[
              styles.viewModeText,
              viewMode === "week" && styles.activeViewModeText,
            ]}
          >
            Week View
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.viewModeButton,
            viewMode === "month" && styles.activeViewMode,
          ]}
          onPress={() => setViewMode("month")}
        >
          <Ionicons
            name="calendar-outline"
            size={16}
            color={viewMode === "month" ? "#fff" : "#2196F3"}
          />
          <Text
            style={[
              styles.viewModeText,
              viewMode === "month" && styles.activeViewModeText,
            ]}
          >
            Month View
          </Text>
        </TouchableOpacity>
      </View>

      {viewMode === "week" ? (
        <WeeklyScheduleView
          professorId={user.id}
          currentWeek={currentWeek}
          onWeekChange={handleWeekChange}
        />
      ) : (
        <View style={styles.comingSoonContainer}>
          <Ionicons name="calendar-outline" size={80} color="#ccc" />
          <Text style={styles.comingSoonTitle}>Month View</Text>
          <Text style={styles.comingSoonText}>
            Month view is coming soon! For now, use the week view to navigate
            through your schedule.
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  errorText: {
    fontSize: 16,
    color: "#666",
  },
  header: {
    backgroundColor: "#2196F3",
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },
  subtitle: {
    fontSize: 16,
    color: "#fff",
    opacity: 0.9,
    marginTop: 4,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  todayButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 12,
  },
  todayButtonText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: "500",
    color: "#2196F3",
  },
  signOutButton: {
    padding: 8,
  },
  viewModeContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 12,
    padding: 4,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  viewModeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 8,
  },
  activeViewMode: {
    backgroundColor: "#2196F3",
  },
  viewModeText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: "500",
    color: "#2196F3",
  },
  activeViewModeText: {
    color: "#fff",
  },
  comingSoonContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  comingSoonTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#666",
    marginTop: 20,
    marginBottom: 12,
  },
  comingSoonText: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    lineHeight: 24,
  },
});

export default ScheduleScreen;
