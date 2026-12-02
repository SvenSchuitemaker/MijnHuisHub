import { AppAlert as Alert } from "@/components/AppAlert";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentFamily } from "@/hooks/useCurrentFamily";
import { supabase } from "@/lib/supabase";
import DateTimePicker, {
    DateTimePickerEvent,
} from "@/components/DateTimeInput";
import { Picker } from "@react-native-picker/picker";
import { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    useWindowDimensions,

    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

type Task = {
    id: string;
    family_id: string;
    title: string;
    assigned_to: string | null;
    deadline: string | null;
    done: boolean;
    created_by: string;
    created_at: string;
};

type Profile = {
    id: string;
    email: string | null;
    full_name: string | null;
    avatar_url: string | null;
    profile_color: string | null;
};

type FamilyMember = {
    id: string;
    family_id: string;
    user_id: string;
    role: string;
    created_at: string;
    profile?: Profile | null;
};

type MemberOption = {
    label: string;
    value: string;
    color: string;
};

const FAMILY_COLOR = "#eb34eb";

const monthNames = [
    "januari",
    "februari",
    "maart",
    "april",
    "mei",
    "juni",
    "juli",
    "augustus",
    "september",
    "oktober",
    "november",
    "december",
];

function formatDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getTodayKey() {
    return formatDateKey(new Date());
}

function getDateFromKey(dateKey: string) {
    const [year, month, day] = dateKey.split("-").map(Number);

    return new Date(year, month - 1, day);
}

function formatTime(date: Date) {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${hours}:${minutes}`;
}

function getTimeDateFromString(time: string) {
    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();

    date.setHours(hours || 0);
    date.setMinutes(minutes || 0);
    date.setSeconds(0);
    date.setMilliseconds(0);

    return date;
}

function splitDeadline(deadline: string | null) {
    if (!deadline || deadline === "Geen deadline") {
        return {
            date: null,
            time: null,
        };
    }

    const parts = deadline.split(" ");
    const date = parts[0] ?? null;
    const time = parts[1] ?? null;

    return {
        date,
        time,
    };
}

function getReadableDate(dateKey: string | null) {
    if (!dateKey) {
        return "Geen deadline";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return dateKey;
    }

    const date = getDateFromKey(dateKey);

    return `${date.getDate()} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function getReadableDeadline(deadline: string | null) {
    if (!deadline || deadline === "Geen deadline") {
        return "Geen deadline";
    }

    const { date, time } = splitDeadline(deadline);

    if (!date) {
        return "Geen deadline";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return deadline;
    }

    const readableDate = getReadableDate(date);

    if (!time) {
        return readableDate;
    }

    return `${readableDate} om ${time}`;
}

export default function TasksScreen() {
    const { width } = useWindowDimensions();
    const desktop = Platform.OS === "web" && width >= 1000;
    const { user } = useAuth();
    const { family, loadingFamily } = useCurrentFamily();

    const [tasks, setTasks] = useState<Task[]>([]);
    const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);

    const [loadingTasks, setLoadingTasks] = useState(false);
    const [loadingMembers, setLoadingMembers] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);

    const [title, setTitle] = useState("");
    const [assignedTo, setAssignedTo] = useState("Hele gezin");
    const [deadlineDate, setDeadlineDate] = useState(getTodayKey());
    const [deadlineTime, setDeadlineTime] = useState("12:00");
    const [hasDeadline, setHasDeadline] = useState(true);
    const [showDeadlineDatePicker, setShowDeadlineDatePicker] = useState(false);
    const [showDeadlineTimePicker, setShowDeadlineTimePicker] = useState(false);

    const memberOptions: MemberOption[] = useMemo(() => {
        const familyOption: MemberOption = {
            value: "Hele gezin",
            label: "Hele gezin",
            color: FAMILY_COLOR,
        };

        const members = familyMembers.map((member, index) => {
            const profileName = member.profile?.full_name?.trim();
            const profileEmail = member.profile?.email?.trim();

            const fallbackName =
                member.user_id === user?.id ? "Jij" : `Gezinslid ${index + 1}`;

            const label = profileName || profileEmail || fallbackName;

            return {
                value: label,
                label,
                color: member.profile?.profile_color || colors.primary,
            };
        });

        return [familyOption, ...members];
    }, [familyMembers, user]);

    useEffect(() => {
        loadTasks();
        loadFamilyMembers();
    }, [family]);

    const loadTasks = async () => {
        if (!family) {
            setTasks([]);
            return;
        }

        setLoadingTasks(true);

        const { data, error } = await supabase
            .from("tasks")
            .select(
                "id, family_id, title, assigned_to, deadline, done, created_by, created_at"
            )
            .eq("family_id", family.id)
            .order("created_at", { ascending: false });

        if (error) {
            console.log("Taken ophalen mislukt:", error.message);
            Alert.alert("Fout", "Taken ophalen mislukt.");
        } else {
            setTasks(data ?? []);
        }

        setLoadingTasks(false);
    };

    const loadFamilyMembers = async () => {
        if (!family) {
            setFamilyMembers([]);
            return;
        }

        setLoadingMembers(true);

        const { data: membersData, error: membersError } = await supabase
            .from("family_members")
            .select("id, family_id, user_id, role, created_at")
            .eq("family_id", family.id)
            .order("created_at", { ascending: true });

        if (membersError) {
            console.log("Gezinsleden ophalen mislukt:", membersError.message);
            Alert.alert("Fout", "Gezinsleden ophalen mislukt.");
            setLoadingMembers(false);
            return;
        }

        const members = membersData ?? [];
        const userIds = members.map((member) => member.user_id);

        if (userIds.length === 0) {
            setFamilyMembers([]);
            setLoadingMembers(false);
            return;
        }

        const { data: profilesData, error: profilesError } = await supabase
            .from("profiles")
            .select("id, email, full_name, avatar_url, profile_color")
            .in("id", userIds);

        if (profilesError) {
            console.log("Profielen ophalen mislukt:", profilesError.message);
            Alert.alert("Fout", "Profielen ophalen mislukt.");
            setFamilyMembers(members);
            setLoadingMembers(false);
            return;
        }

        const profiles = profilesData ?? [];

        const membersWithProfiles: FamilyMember[] = members.map((member) => {
            const profile = profiles.find(
                (profileItem) => profileItem.id === member.user_id
            );

            return {
                ...member,
                profile: profile ?? null,
            };
        });

        setFamilyMembers(membersWithProfiles);
        setLoadingMembers(false);
    };

    const getAssigneeColor = (assignee: string | null) => {
        if (!assignee || assignee === "Hele gezin") {
            return FAMILY_COLOR;
        }

        const matchedOption = memberOptions.find(
            (memberOption) => memberOption.value === assignee
        );

        return matchedOption?.color || colors.primary;
    };

    const addTask = async () => {
        if (!family || !user) {
            Alert.alert("Geen gezin", "Maak eerst een gezin aan via de Gezin-tab.");
            return;
        }

        if (!title.trim()) {
            Alert.alert("Niet compleet", "Vul een taak in.");
            return;
        }

        if (!assignedTo.trim()) {
            Alert.alert("Geen persoon", "Kies voor wie deze taak is.");
            return;
        }

        const taskDeadline = hasDeadline
            ? `${deadlineDate} ${deadlineTime}`
            : "Geen deadline";

        const { data, error } = await supabase
            .from("tasks")
            .insert({
                family_id: family.id,
                title: title.trim(),
                assigned_to: assignedTo.trim(),
                deadline: taskDeadline,
                done: false,
                created_by: user.id,
            })
            .select(
                "id, family_id, title, assigned_to, deadline, done, created_by, created_at"
            )
            .single();

        if (error) {
            console.log("Taak toevoegen mislukt:", error.message);
            Alert.alert("Fout", "Taak toevoegen mislukt.");
            return;
        }

        setTasks((currentTasks) => [data, ...currentTasks]);

        setTitle("");
        setAssignedTo("Hele gezin");
        setDeadlineDate(getTodayKey());
        setDeadlineTime("12:00");
        setHasDeadline(true);
        setModalVisible(false);
    };

    const toggleTask = async (task: Task) => {
        const nextDone = !task.done;

        setTasks((currentTasks) =>
            currentTasks.map((currentTask) =>
                currentTask.id === task.id
                    ? { ...currentTask, done: nextDone }
                    : currentTask
            )
        );

        const { error } = await supabase
            .from("tasks")
            .update({ done: nextDone })
            .eq("id", task.id);

        if (error) {
            console.log("Taak updaten mislukt:", error.message);
            Alert.alert("Fout", "Taak updaten mislukt.");
            loadTasks();
        }
    };

    const openAddModal = () => {
        setAssignedTo("Hele gezin");
        setDeadlineDate(getTodayKey());
        setDeadlineTime("12:00");
        setHasDeadline(true);
        setModalVisible(true);
    };

    const handleDeadlineDateChange = (
        event: DateTimePickerEvent,
        selectedValue?: Date
    ) => {
        if ((Platform.OS === "android" || Platform.OS === "web")) {
            setShowDeadlineDatePicker(false);
        }

        if (event.type === "dismissed" || !selectedValue) {
            return;
        }

        setDeadlineDate(formatDateKey(selectedValue));
        setHasDeadline(true);
    };

    const handleDeadlineTimeChange = (
        event: DateTimePickerEvent,
        selectedValue?: Date
    ) => {
        if ((Platform.OS === "android" || Platform.OS === "web")) {
            setShowDeadlineTimePicker(false);
        }

        if (event.type === "dismissed" || !selectedValue) {
            return;
        }

        setDeadlineTime(formatTime(selectedValue));
        setHasDeadline(true);
    };

    if (loadingFamily) {
        return (
            <View style={styles.centerScreen}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.loadingText}>Taken laden...</Text>
            </View>
        );
    }

    if (!family) {
        return (
            <View style={styles.centerScreen}>
                <Text style={styles.emptyTitle}>Geen gezin gevonden</Text>
                <Text style={styles.emptyText}>
                    Maak eerst een gezin aan via de Gezin-tab.
                </Text>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView style={styles.container} contentContainerStyle={[styles.content, desktop && styles.desktopContent]}>
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Taken</Text>
                        <Text style={styles.subtitle}>{family.name}</Text>
                    </View>

                    <Pressable style={styles.addButton} onPress={openAddModal}>
                        <Text style={styles.addButtonText}>+</Text>
                    </Pressable>
                </View>

                {loadingTasks && (
                    <Text style={styles.inlineLoadingText}>Taken laden...</Text>
                )}

                <View style={desktop && styles.desktopList}>
                {tasks.length === 0 && !loadingTasks ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyCardTitle}>Nog geen taken</Text>
                        <Text style={styles.emptyCardText}>
                            Voeg je eerste taak toe met de plusknop.
                        </Text>
                    </View>
                ) : (
                    tasks.map((task) => {
                        const taskColor = getAssigneeColor(task.assigned_to);

                        return (
                            <Pressable
                                key={task.id}
                                style={[styles.taskCard, desktop && styles.desktopListCard]}
                                onPress={() => toggleTask(task)}
                            >
                                <View
                                    style={[
                                        styles.taskColorBar,
                                        {
                                            backgroundColor: taskColor,
                                        },
                                    ]}
                                />

                                <View style={styles.taskInner}>
                                    <View style={styles.taskContent}>
                                        <Text
                                            style={[styles.taskTitle, task.done && styles.taskDone]}
                                        >
                                            {task.title}
                                        </Text>
                                        <Text style={styles.taskMeta}>
                                            {task.assigned_to || "Hele gezin"} •{" "}
                                            {getReadableDeadline(task.deadline)}
                                        </Text>
                                    </View>

                                    <View
                                        style={[styles.statusBadge, task.done && styles.statusDone]}
                                    >
                                        <Text
                                            style={[
                                                styles.statusText,
                                                task.done && styles.statusDoneText,
                                            ]}
                                        >
                                            {task.done ? "Klaar" : "Open"}
                                        </Text>
                                    </View>
                                </View>
                            </Pressable>
                        );
                    })
                )}
                </View>
            </ScrollView>

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={[styles.modalOverlay, desktop && styles.desktopModalOverlay]}>
                    <ScrollView style={desktop ? { width: "100%", maxWidth: 600, flexGrow: 0 } : { flexGrow: 0 }} keyboardShouldPersistTaps="handled">
                    <View style={[styles.modalCard, desktop && styles.desktopModalCard]}>
                        <Text style={styles.modalTitle}>Taak toevoegen</Text>

                        <Text style={styles.inputLabel}>Taak</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Bijvoorbeeld Vuilnis buitenzetten"
                            value={title}
                            onChangeText={setTitle}
                        />

                        <Text style={styles.inputLabel}>Voor wie</Text>
                        <View style={styles.pickerWrapper}>
                            {loadingMembers ? (
                                <View style={styles.pickerLoading}>
                                    <ActivityIndicator color={colors.primary} />
                                    <Text style={styles.pickerLoadingText}>Leden laden...</Text>
                                </View>
                            ) : (
                                <Picker
                                    selectedValue={assignedTo}
                                    onValueChange={(value) => setAssignedTo(value)}
                                >
                                    {memberOptions.map((member) => (
                                        <Picker.Item
                                            key={member.value}
                                            label={member.label}
                                            value={member.value}
                                        />
                                    ))}
                                </Picker>
                            )}
                        </View>

                        <Text style={styles.inputLabel}>Deadline</Text>

                        <View style={styles.deadlineRow}>
                            <Pressable
                                style={[
                                    styles.deadlineChoice,
                                    hasDeadline && styles.deadlineChoiceActive,
                                ]}
                                onPress={() => setHasDeadline(true)}
                            >
                                <Text
                                    style={[
                                        styles.deadlineChoiceText,
                                        hasDeadline && styles.deadlineChoiceTextActive,
                                    ]}
                                >
                                    Met deadline
                                </Text>
                            </Pressable>

                            <Pressable
                                style={[
                                    styles.deadlineChoice,
                                    !hasDeadline && styles.deadlineChoiceActive,
                                ]}
                                onPress={() => setHasDeadline(false)}
                            >
                                <Text
                                    style={[
                                        styles.deadlineChoiceText,
                                        !hasDeadline && styles.deadlineChoiceTextActive,
                                    ]}
                                >
                                    Geen deadline
                                </Text>
                            </Pressable>
                        </View>

                        {hasDeadline && (
                            <>
                                <Pressable
                                    style={styles.dateButton}
                                    onPress={() => setShowDeadlineDatePicker(true)}
                                >
                                    <Text style={styles.dateButtonText}>
                                        {getReadableDate(deadlineDate)}
                                    </Text>
                                    <Text style={styles.dateButtonIcon}>📅</Text>
                                </Pressable>

                                {showDeadlineDatePicker && (
                                    <DateTimePicker
                                        value={getDateFromKey(deadlineDate)}
                                        mode="date"
                                        display={Platform.OS === "ios" ? "spinner" : "default"}
                                        onChange={handleDeadlineDateChange}
                                    />
                                )}

                                <Pressable
                                    style={styles.dateButton}
                                    onPress={() => setShowDeadlineTimePicker(true)}
                                >
                                    <Text style={styles.dateButtonText}>{deadlineTime}</Text>
                                    <Text style={styles.dateButtonIcon}>🕘</Text>
                                </Pressable>

                                {showDeadlineTimePicker && (
                                    <DateTimePicker
                                        value={getTimeDateFromString(deadlineTime)}
                                        mode="time"
                                        display={Platform.OS === "ios" ? "spinner" : "default"}
                                        is24Hour
                                        onChange={handleDeadlineTimeChange}
                                    />
                                )}
                            </>
                        )}

                        <View style={styles.modalActions}>
                            <Pressable
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setModalVisible(false)}
                            >
                                <Text style={styles.cancelButtonText}>Annuleren</Text>
                            </Pressable>

                            <Pressable
                                style={[styles.modalButton, styles.saveButton]}
                                onPress={addTask}
                            >
                                <Text style={styles.saveButtonText}>Opslaan</Text>
                            </Pressable>
                        </View>
                    </View>
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    desktopModalOverlay: { justifyContent: "center", alignItems: "center", padding: 24 },
    desktopModalCard: { width: "100%", maxWidth: 600, borderRadius: 24 },
    desktopList: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    desktopListCard: { flexGrow: 1, flexBasis: "45%", minWidth: 0, marginBottom: 0 },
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
        fontSize: 22,
        fontWeight: "900",
        color: colors.text,
        marginBottom: 8,
    },
    emptyText: {
        color: colors.muted,
        textAlign: "center",
        lineHeight: 22,
    },
    screen: {
        flex: 1,
        backgroundColor: colors.background,
    },
    container: {
        flex: 1,
    },
    content: {
        padding: 20,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 20,
    },
    title: {
        fontSize: 30,
        fontWeight: "800",
        color: colors.text,
    },
    subtitle: {
        color: colors.muted,
        marginTop: 6,
    },
    inlineLoadingText: {
        color: colors.muted,
        marginBottom: 12,
    },
    addButton: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
    },
    addButtonText: {
        color: "#FFFFFF",
        fontSize: 30,
        fontWeight: "700",
        marginTop: -2,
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
    taskCard: {
        backgroundColor: colors.card,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: "row",
        overflow: "hidden",
    },
    taskColorBar: {
        width: 7,
        alignSelf: "stretch",
    },
    taskInner: {
        flex: 1,
        padding: 16,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    taskContent: {
        flex: 1,
        paddingRight: 12,
    },
    taskTitle: {
        fontSize: 17,
        fontWeight: "700",
        color: colors.text,
    },
    taskDone: {
        textDecorationLine: "line-through",
        color: colors.muted,
    },
    taskMeta: {
        color: colors.muted,
        marginTop: 4,
    },
    statusBadge: {
        backgroundColor: "#FEF3C7",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    statusDone: {
        backgroundColor: "#DCFCE7",
    },
    statusText: {
        color: "#92400E",
        fontWeight: "700",
    },
    statusDoneText: {
        color: "#166534",
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(15, 23, 42, 0.45)",
        justifyContent: "flex-end",
    },
    modalCard: {
        backgroundColor: colors.card,
        padding: 20,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: "800",
        color: colors.text,
        marginBottom: 16,
    },
    inputLabel: {
        color: colors.text,
        fontWeight: "800",
        marginBottom: 6,
    },
    input: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 14,
        fontSize: 16,
        color: colors.text,
    },
    pickerWrapper: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        marginBottom: 14,
        overflow: "hidden",
    },
    pickerLoading: {
        padding: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    pickerLoadingText: {
        color: colors.muted,
        fontWeight: "700",
    },
    deadlineRow: {
        flexDirection: "row",
        gap: 10,
        marginBottom: 12,
    },
    deadlineChoice: {
        flex: 1,
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        paddingVertical: 12,
        alignItems: "center",
    },
    deadlineChoiceActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    deadlineChoiceText: {
        color: colors.text,
        fontWeight: "800",
    },
    deadlineChoiceTextActive: {
        color: "#FFFFFF",
    },
    dateButton: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 13,
        marginBottom: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    dateButtonText: {
        color: colors.text,
        fontSize: 16,
        fontWeight: "700",
    },
    dateButtonIcon: {
        fontSize: 18,
    },
    modalActions: {
        flexDirection: "row",
        gap: 12,
        marginTop: 8,
    },
    modalButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: "center",
    },
    cancelButton: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
    },
    saveButton: {
        backgroundColor: colors.primary,
    },
    cancelButtonText: {
        color: colors.text,
        fontWeight: "700",
    },
    saveButtonText: {
        color: "#FFFFFF",
        fontWeight: "800",
    },
});