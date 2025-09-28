import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../contexts/AuthContext";
import {
  getProfessorSchedulesForDay,
  getCurrentAndUpcomingSchedules,
} from "../services/scheduleService";
import ScheduleCard from "../components/ScheduleCard";
import ScheduleDetailModal from "../components/ScheduleDetailModal";
import { Schedule } from "../types";
import { subscribeMySchedules } from "../services/scheduleService";

const DashboardScreen = () => {
  const { user, signOut, loading: authLoading } = useAuth();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selected, setSelected] = useState<Schedule | undefined>();

  const today = new Date().toISOString().split("T")[0];

  const loadSchedules = async () => {
    if (!user) return;

    try {
      const todaySchedules = await getProfessorSchedulesForDay(user.id, today);
      setSchedules(todaySchedules);
    } catch (error) {
      console.error("Error loading schedules:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    // Wait for auth to be ready
    if (authLoading) {
      console.log("Auth still loading, waiting...");
      return;
    }

    if (!user) {
      console.log("No user found, clearing schedules");
      setSchedules([]);
      setLoading(false);
      return;
    }

    console.log("Setting up schedule subscription for user:", user.name);
    setLoading(true);

    const unsub = subscribeMySchedules((items) => {
      console.log("Received schedules in dashboard:", items.length);
      setSchedules(items);
      setLoading(false);
      setRefreshing(false);
    });

    return () => {
      console.log("Cleaning up dashboard subscription");
      unsub();
    };
  }, [user, authLoading]);

  const onRefresh = () => {
    setRefreshing(true);
    loadSchedules();
  };

  const openDetail = (s: Schedule) => {
    setSelected(s);
    setDetailOpen(true);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const { current, upcoming } = getCurrentAndUpcomingSchedules(schedules);
  const completedSchedules = schedules.filter((schedule) => {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const endTime = schedule.endTime.split(":");
    const scheduleEnd = parseInt(endTime[0]) * 60 + parseInt(endTime[1]);
    return scheduleEnd < currentTime;
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading your schedule...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.greeting}>Good {getGreeting()},</Text>
            <Text style={styles.professorName}>{user?.name}</Text>
            <Text style={styles.date}>{formatDate(today)}</Text>
          </View>
          <TouchableOpacity
            style={styles.signOutButton}
            onPress={handleSignOut}
          >
            <Ionicons name="log-out-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {current && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="play-circle" size={20} color="#4CAF50" />{" "}
              Currently Teaching
            </Text>
            <ScheduleCard schedule={current} isCurrent onPress={openDetail} />
          </View>
        )}

        {upcoming.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="time" size={20} color="#FF9800" /> Upcoming
              Classes ({upcoming.length})
            </Text>
            {upcoming.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                isUpcoming
                onPress={openDetail}
              />
            ))}
          </View>
        )}

        {completedSchedules.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="checkmark-circle" size={20} color="#9E9E9E" />{" "}
              Completed Today ({completedSchedules.length})
            </Text>
            {completedSchedules.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                onPress={openDetail}
              />
            ))}
          </View>
        )}

        {schedules.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={80} color="#ccc" />
            <Text style={styles.emptyStateTitle}>No classes today</Text>
            <Text style={styles.emptyStateText}>
              You have no scheduled classes for today. Enjoy your free time!
            </Text>
          </View>
        )}
      </ScrollView>
      <ScheduleDetailModal
        visible={detailOpen}
        schedule={selected}
        onClose={() => setDetailOpen(false)}
      />
    </View>
  );
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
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
  greeting: {
    fontSize: 16,
    color: "#fff",
    opacity: 0.9,
  },
  professorName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginTop: 4,
  },
  date: {
    fontSize: 14,
    color: "#fff",
    opacity: 0.8,
    marginTop: 4,
  },
  signOutButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#666",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    lineHeight: 24,
  },
});

export default DashboardScreen;
