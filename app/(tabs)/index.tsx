import { AppAlert as Alert } from "@/components/AppAlert";
import { colors } from "@/constants/theme";
import { useCurrentFamily } from "@/hooks/useCurrentFamily";
import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    useWindowDimensions,
    Platform,

    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

type UpcomingEvent = {
    id: string;
    title: string;
    date: string;
    start_time: string | null;
    person: string | null;
    color: string | null;
};

type HomeStats = {
    todayEvents: number;
    openGroceries: number;
    openTasks: number;
    familyMembers: number;
};

function formatDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getReadableEventDate(dateKey: string) {
    const todayKey = formatDateKey(new Date());

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = formatDateKey(tomorrow);

    if (dateKey === todayKey) {
        return "Vandaag";
    }

    if (dateKey === tomorrowKey) {
        return "Morgen";
    }

    const [year, month, day] = dateKey.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
    });
}

export default function HomeScreen() {
    const { width } = useWindowDimensions();
    const desktop = Platform.OS === "web" && width >= 1000;
    const router = useRouter();
    const { family, loadingFamily } = useCurrentFamily();

    const [stats, setStats] = useState<HomeStats>({
        todayEvents: 0,
        openGroceries: 0,
        openTasks: 0,
        familyMembers: 0,
    });

    const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEvent[]>([]);
    const [loadingDashboard, setLoadingDashboard] = useState(false);

    useEffect(() => {
        loadDashboardData();
    }, [family]);

    const loadDashboardData = async () => {
        if (!family) {
            setStats({
                todayEvents: 0,
                openGroceries: 0,
                openTasks: 0,
                familyMembers: 0,
            });
            setUpcomingEvents([]);
            return;
        }

        setLoadingDashboard(true);

        const todayKey = formatDateKey(new Date());

        const [
            todayEventsResult,
            groceriesResult,
            tasksResult,
            membersResult,
            upcomingEventsResult,
        ] = await Promise.all([
            supabase
                .from("calendar_events")
                .select("id", { count: "exact", head: true })
                .eq("family_id", family.id)
                .eq("date", todayKey),

            supabase
                .from("grocery_items")
                .select("id", { count: "exact", head: true })
                .eq("family_id", family.id)
                .eq("done", false),

            supabase
                .from("tasks")
                .select("id", { count: "exact", head: true })
                .eq("family_id", family.id)
                .eq("done", false),

            supabase
                .from("family_members")
                .select("id", { count: "exact", head: true })
                .eq("family_id", family.id),

            supabase
                .from("calendar_events")
                .select("id, title, date, start_time, person, color")
                .eq("family_id", family.id)
                .gte("date", todayKey)
                .order("date", { ascending: true })
                .order("start_time", { ascending: true })
                .limit(5),
        ]);

        if (todayEventsResult.error) {
            console.log("Afspraken vandaag ophalen mislukt:", todayEventsResult.error.message);
        }

        if (groceriesResult.error) {
            console.log("Boodschappen ophalen mislukt:", groceriesResult.error.message);
        }

        if (tasksResult.error) {
            console.log("Taken ophalen mislukt:", tasksResult.error.message);
        }

        if (membersResult.error) {
            console.log("Gezinsleden ophalen mislukt:", membersResult.error.message);
        }

        if (upcomingEventsResult.error) {
            console.log("Komende afspraken ophalen mislukt:", upcomingEventsResult.error.message);
            Alert.alert("Fout", "Dashboardgegevens ophalen mislukt.");
        }

        setStats({
            todayEvents: todayEventsResult.count ?? 0,
            openGroceries: groceriesResult.count ?? 0,
            openTasks: tasksResult.count ?? 0,
            familyMembers: membersResult.count ?? 0,
        });

        setUpcomingEvents(upcomingEventsResult.data ?? []);
        setLoadingDashboard(false);
    };

    if (loadingFamily) {
        return (
            <View style={styles.centerScreen}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.loadingText}>Home laden...</Text>
            </View>
        );
    }

    if (!family) {
        return (
            <View style={styles.centerScreen}>
                <Text style={styles.emptyTitle}>Welkom bij MijnHuisHub</Text>
                <Text style={styles.emptyText}>
                    Maak eerst een gezin aan via de Gezin-tab. Daarna verschijnen hier je
                    afspraken, boodschappen en taken.
                </Text>
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} contentContainerStyle={[styles.content, desktop && styles.desktopContent]}>
            <Text style={styles.title}>MijnHuisHub</Text>
            <Text style={styles.subtitle}>{family.name}</Text>

            {loadingDashboard && (
                <Text style={styles.inlineLoadingText}>Dashboard laden...</Text>
            )}

            <View style={styles.grid}>
                <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/calendar")} style={[styles.card, desktop && styles.desktopStat]}>
                    <Text style={styles.cardValue}>{stats.todayEvents}</Text>
                    <Text style={styles.cardLabel}>Afspraken vandaag</Text>
                </Pressable>

                <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/groceries")} style={[styles.card, desktop && styles.desktopStat]}>
                    <Text style={styles.cardValue}>{stats.openGroceries}</Text>
                    <Text style={styles.cardLabel}>Open boodschappen</Text>
                </Pressable>

                <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/tasks")} style={[styles.card, desktop && styles.desktopStat]}>
                    <Text style={styles.cardValue}>{stats.openTasks}</Text>
                    <Text style={styles.cardLabel}>Open taken</Text>
                </Pressable>

                <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/family")} style={[styles.card, desktop && styles.desktopStat]}>
                    <Text style={styles.cardValue}>{stats.familyMembers}</Text>
                    <Text style={styles.cardLabel}>Gezinsleden</Text>
                </Pressable>
            </View>

            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Binnenkort</Text>

                <Pressable onPress={loadDashboardData}>
                    <Text style={styles.refreshText}>Vernieuwen</Text>
                </Pressable>
            </View>

            {upcomingEvents.length === 0 ? (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyCardTitle}>Geen komende afspraken</Text>
                    <Text style={styles.emptyCardText}>
                        Voeg een afspraak toe via de Kalender-tab.
                    </Text>
                </View>
            ) : (
                upcomingEvents.map((event) => (
                    <View key={event.id} style={styles.eventCard}>
                        <View
                            style={[
                                styles.eventColor,
                                { backgroundColor: event.color ?? colors.primary },
                            ]}
                        />

                        <View style={styles.eventContent}>
                            <Text style={styles.eventTitle}>{event.title}</Text>
                            <Text style={styles.eventMeta}>
                                {getReadableEventDate(event.date)}
                                {event.start_time ? ` om ${event.start_time}` : ""}
                            </Text>
                        </View>

                        <Text style={styles.person}>{event.person ?? "Iedereen"}</Text>
                    </View>
                ))
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    desktopStat: { flex: 1, width: undefined, minWidth: 0 },
    desktopContent: { width: "100%", maxWidth: 1200, alignSelf: "center", padding: 32, paddingBottom: 40 },
    centerScreen: {
        flex: 1,
        backgroundColor: colors.background,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
    },
    loadingText: {
        color: colors.muted,
        marginTop: 10,
        fontWeight: "700",
    },
    emptyTitle: {
        fontSize: 24,
        fontWeight: "900",
        color: colors.text,
        marginBottom: 8,
        textAlign: "center",
    },
    emptyText: {
        color: colors.muted,
        textAlign: "center",
        lineHeight: 22,
    },
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    content: {
        padding: 20,
        paddingBottom: 32,
    },
    title: {
        fontSize: 32,
        fontWeight: "800",
        color: colors.text,
    },
    subtitle: {
        fontSize: 16,
        color: colors.muted,
        marginTop: 6,
        marginBottom: 24,
    },
    inlineLoadingText: {
        color: colors.muted,
        marginBottom: 12,
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
    },
    card: {
        width: "48%",
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.border,
    },
    cardValue: {
        fontSize: 28,
        fontWeight: "800",
        color: colors.primary,
    },
    cardLabel: {
        color: colors.muted,
        marginTop: 6,
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 28,
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: colors.text,
    },
    refreshText: {
        color: colors.primary,
        fontWeight: "800",
    },
    emptyCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.border,
    },
    emptyCardTitle: {
        color: colors.text,
        fontSize: 18,
        fontWeight: "900",
        marginBottom: 6,
    },
    emptyCardText: {
        color: colors.muted,
        lineHeight: 22,
    },
    eventCard: {
        backgroundColor: colors.card,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: "row",
        alignItems: "center",
        overflow: "hidden",
    },
    eventColor: {
        width: 7,
        alignSelf: "stretch",
    },
    eventContent: {
        flex: 1,
        padding: 16,
    },
    eventTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: colors.text,
    },
    eventMeta: {
        color: colors.muted,
        marginTop: 4,
    },
    person: {
        color: colors.primary,
        fontWeight: "700",
        paddingRight: 16,
    },
});