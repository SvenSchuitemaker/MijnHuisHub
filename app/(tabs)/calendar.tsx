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

type CalendarViewMode = "month" | "week" | "day";
type PeriodFilter = "all" | "today" | "week" | "month";

type CalendarEvent = {
    id: string;
    family_id: string;
    title: string;
    date: string;
    start_time: string | null;
    end_time: string | null;
    person: string | null;
    color: string | null;
    created_by: string;
    created_at: string;
};

type CalendarDay = {
    date: Date | null;
    dateKey: string | null;
    dayNumber: number | null;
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

const weekDays = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];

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

function getReadableDate(dateKey: string) {
    const date = getDateFromKey(dateKey);
    return `${date.getDate()} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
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

function getMonthGrid(year: number, month: number): CalendarDay[] {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const daysInMonth = lastDay.getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const days: CalendarDay[] = [];

    for (let i = 0; i < startOffset; i++) {
        days.push({
            date: null,
            dateKey: null,
            dayNumber: null,
        });
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);

        days.push({
            date,
            dateKey: formatDateKey(date),
            dayNumber: day,
        });
    }

    while (days.length % 7 !== 0) {
        days.push({
            date: null,
            dateKey: null,
            dayNumber: null,
        });
    }

    return days;
}

function getNextMonths(amount: number) {
    const now = new Date();

    return Array.from({ length: amount }).map((_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth() + index, 1);

        return {
            year: date.getFullYear(),
            month: date.getMonth(),
            title: `${monthNames[date.getMonth()]} ${date.getFullYear()}`,
        };
    });
}

function getWeekDays(selectedDateKey: string) {
    const selectedDate = getDateFromKey(selectedDateKey);
    const dayIndex = (selectedDate.getDay() + 6) % 7;

    const monday = new Date(selectedDate);
    monday.setDate(selectedDate.getDate() - dayIndex);

    return Array.from({ length: 7 }).map((_, index) => {
        const date = new Date(monday);
        date.setDate(monday.getDate() + index);

        return {
            date,
            dateKey: formatDateKey(date),
            dayNumber: date.getDate(),
            weekDay: weekDays[index],
        };
    });
}

function getStartOfWeek(date: Date) {
    const dayIndex = (date.getDay() + 6) % 7;
    const monday = new Date(date);
    monday.setDate(date.getDate() - dayIndex);
    monday.setHours(0, 0, 0, 0);

    return monday;
}

function getEndOfWeek(date: Date) {
    const monday = getStartOfWeek(date);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    return sunday;
}

function isEventInPeriod(dateKey: string, periodFilter: PeriodFilter) {
    const eventDate = getDateFromKey(dateKey);
    const today = new Date();

    if (periodFilter === "all") {
        return true;
    }

    if (periodFilter === "today") {
        return dateKey === getTodayKey();
    }

    if (periodFilter === "week") {
        const startOfWeek = getStartOfWeek(today);
        const endOfWeek = getEndOfWeek(today);

        return eventDate >= startOfWeek && eventDate <= endOfWeek;
    }

    if (periodFilter === "month") {
        return (
            eventDate.getFullYear() === today.getFullYear() &&
            eventDate.getMonth() === today.getMonth()
        );
    }

    return true;
}

function getEventTimeLabel(event: CalendarEvent) {
    if (event.start_time && event.end_time) {
        return `${event.start_time} - ${event.end_time}`;
    }

    if (event.start_time) {
        return event.start_time;
    }

    return "Geen tijd";
}

export default function CalendarScreen() {
    const { width } = useWindowDimensions();
    const desktop = Platform.OS === "web" && width >= 1000;
    const { user } = useAuth();
    const { family, loadingFamily } = useCurrentFamily();

    const todayKey = getTodayKey();

    const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);

    const [personFilter, setPersonFilter] = useState("Alle afspraken");
    const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all");
    const [filtersVisible, setFiltersVisible] = useState(false);

    const [loadingEvents, setLoadingEvents] = useState(false);
    const [loadingMembers, setLoadingMembers] = useState(false);

    const [selectedDate, setSelectedDate] = useState<string>(todayKey);
    const [modalVisible, setModalVisible] = useState(false);

    const [title, setTitle] = useState("");
    const [date, setDate] = useState(todayKey);
    const [startTime, setStartTime] = useState("09:00");
    const [endTime, setEndTime] = useState("10:00");
    const [selectedPerson, setSelectedPerson] = useState("Hele gezin");

    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showStartTimePicker, setShowStartTimePicker] = useState(false);
    const [showEndTimePicker, setShowEndTimePicker] = useState(false);

    const months = useMemo(() => getNextMonths(6), []);
    const weekDates = useMemo(() => getWeekDays(selectedDate), [selectedDate]);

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

    const personFilterOptions = useMemo(() => {
        return [
            {
                label: "Alle afspraken",
                value: "Alle afspraken",
            },
            ...memberOptions.map((member) => ({
                label: member.label,
                value: member.value,
            })),
        ];
    }, [memberOptions]);

    const filteredEvents = useMemo(() => {
        return events.filter((event) => {
            const matchesPerson =
                personFilter === "Alle afspraken" || event.person === personFilter;

            const matchesPeriod = isEventInPeriod(event.date, periodFilter);

            return matchesPerson && matchesPeriod;
        });
    }, [events, personFilter, periodFilter]);

    const eventsForSelectedDate = filteredEvents.filter(
        (event) => event.date === selectedDate
    );

    const getEventsForDate = (dateKey: string) => {
        return filteredEvents.filter((event) => event.date === dateKey);
    };

    useEffect(() => {
        async function loadEvents() {
            if (!family) {
                setEvents([]);
                return;
            }

            setLoadingEvents(true);

            const { data, error } = await supabase
                .from("calendar_events")
                .select(
                    "id, family_id, title, date, start_time, end_time, person, color, created_by, created_at"
                )
                .eq("family_id", family.id)
                .order("date", { ascending: true })
                .order("start_time", { ascending: true });

            if (error) {
                console.log("Afspraken ophalen mislukt:", error.message);
                Alert.alert("Fout", "Afspraken ophalen mislukt.");
            } else {
                setEvents(data ?? []);
            }

            setLoadingEvents(false);
        }

        loadEvents();
    }, [family]);

    useEffect(() => {
        async function loadFamilyMembers() {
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

            if (!selectedPerson) {
                setSelectedPerson("Hele gezin");
            }

            setLoadingMembers(false);
        }

        loadFamilyMembers();
    }, [family, selectedPerson]);

    const addEvent = async () => {
        if (!family || !user) {
            Alert.alert("Geen gezin", "Maak eerst een gezin aan via de Gezin-tab.");
            return;
        }

        if (!title.trim() || !date.trim() || !startTime.trim() || !endTime.trim()) {
            Alert.alert("Niet compleet", "Vul titel, datum, begin- en eindtijd in.");
            return;
        }

        if (!selectedPerson.trim()) {
            Alert.alert("Geen persoon", "Kies voor wie deze afspraak is.");
            return;
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
            Alert.alert("Datum ongeldig", "Gebruik het formaat YYYY-MM-DD.");
            return;
        }

        const selectedOption = memberOptions.find(
            (option) => option.value === selectedPerson
        );

        const eventColor = selectedOption?.color || colors.primary;

        const { data, error } = await supabase
            .from("calendar_events")
            .insert({
                family_id: family.id,
                title: title.trim(),
                date: date.trim(),
                start_time: startTime.trim(),
                end_time: endTime.trim(),
                person: selectedPerson.trim(),
                color: eventColor,
                created_by: user.id,
            })
            .select(
                "id, family_id, title, date, start_time, end_time, person, color, created_by, created_at"
            )
            .single();

        if (error) {
            console.log("Afspraak toevoegen mislukt:", error.message);
            Alert.alert("Fout", "Afspraak toevoegen mislukt.");
            return;
        }

        setEvents((currentEvents) => [...currentEvents, data]);
        setSelectedDate(date.trim());

        setTitle("");
        setDate(todayKey);
        setStartTime("09:00");
        setEndTime("10:00");
        setSelectedPerson("Hele gezin");
        setModalVisible(false);
    };

    const openAddModal = () => {
        setDate(selectedDate);
        setSelectedPerson("Hele gezin");
        setModalVisible(true);
    };

    const handleDateChange = (
        event: DateTimePickerEvent,
        selectedValue?: Date
    ) => {
        if ((Platform.OS === "android" || Platform.OS === "web")) {
            setShowDatePicker(false);
        }

        if (event.type === "dismissed" || !selectedValue) {
            return;
        }

        setDate(formatDateKey(selectedValue));
    };

    const handleStartTimeChange = (
        event: DateTimePickerEvent,
        selectedValue?: Date
    ) => {
        if ((Platform.OS === "android" || Platform.OS === "web")) {
            setShowStartTimePicker(false);
        }

        if (event.type === "dismissed" || !selectedValue) {
            return;
        }

        setStartTime(formatTime(selectedValue));
    };

    const handleEndTimeChange = (
        event: DateTimePickerEvent,
        selectedValue?: Date
    ) => {
        if ((Platform.OS === "android" || Platform.OS === "web")) {
            setShowEndTimePicker(false);
        }

        if (event.type === "dismissed" || !selectedValue) {
            return;
        }

        setEndTime(formatTime(selectedValue));
    };

    const resetFilters = () => {
        setPersonFilter("Alle afspraken");
        setPeriodFilter("all");
    };

    if (loadingFamily) {
        return (
            <View style={styles.centerScreen}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.loadingText}>Kalender laden...</Text>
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
                        <Text style={styles.title}>Kalender</Text>
                        <Text style={styles.subtitle}>{family.name}</Text>
                    </View>

                    <View style={styles.headerActions}>
                        <Pressable
                            style={[
                                styles.iconButton,
                                filtersVisible && styles.filterIconButtonActive,
                            ]}
                            onPress={() => setFiltersVisible((currentValue) => !currentValue)}
                        >
                            <Text
                                style={[
                                    styles.iconButtonText,
                                    filtersVisible && styles.filterIconButtonTextActive,
                                ]}
                            >
                                ≡
                            </Text>
                        </Pressable>

                        <Pressable style={styles.addButton} onPress={openAddModal}>
                            <Text style={styles.addButtonText}>+</Text>
                        </Pressable>
                    </View>
                </View>

                {filtersVisible && (
                    <View style={styles.filterCard}>
                        <View style={styles.filterHeader}>
                            <View>
                                <Text style={styles.filterTitle}>Filters</Text>
                                <Text style={styles.filterSubtitle}>
                                    {filteredEvents.length} afspraak
                                    {filteredEvents.length === 1 ? "" : "en"} gevonden
                                </Text>
                            </View>

                            <Pressable onPress={resetFilters}>
                                <Text style={styles.resetFiltersText}>Reset</Text>
                            </Pressable>
                        </View>

                        <Text style={styles.filterLabel}>Persoon</Text>
                        <View style={styles.filterPickerWrapper}>
                            <Picker
                                selectedValue={personFilter}
                                onValueChange={(value) => setPersonFilter(value)}
                            >
                                {personFilterOptions.map((option) => (
                                    <Picker.Item
                                        key={option.value}
                                        label={option.label}
                                        value={option.value}
                                    />
                                ))}
                            </Picker>
                        </View>

                        <Text style={styles.filterLabel}>Periode</Text>
                        <View style={styles.periodFilterGrid}>
                            {[
                                { label: "Alles", value: "all" },
                                { label: "Vandaag", value: "today" },
                                { label: "Deze week", value: "week" },
                                { label: "Deze maand", value: "month" },
                            ].map((periodOption) => {
                                const isActive = periodFilter === periodOption.value;

                                return (
                                    <Pressable
                                        key={periodOption.value}
                                        style={[
                                            styles.periodFilterButton,
                                            isActive && styles.periodFilterButtonActive,
                                        ]}
                                        onPress={() =>
                                            setPeriodFilter(periodOption.value as PeriodFilter)
                                        }
                                    >
                                        <Text
                                            style={[
                                                styles.periodFilterButtonText,
                                                isActive && styles.periodFilterButtonTextActive,
                                            ]}
                                        >
                                            {periodOption.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                )}

                <View style={styles.viewSwitcher}>
                    {(["month", "week", "day"] as CalendarViewMode[]).map((mode) => (
                        <Pressable
                            key={mode}
                            style={[
                                styles.viewButton,
                                viewMode === mode && styles.viewButtonActive,
                            ]}
                            onPress={() => setViewMode(mode)}
                        >
                            <Text
                                style={[
                                    styles.viewButtonText,
                                    viewMode === mode && styles.viewButtonTextActive,
                                ]}
                            >
                                {mode === "month" ? "Maand" : mode === "week" ? "Week" : "Dag"}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                {loadingEvents && (
                    <Text style={styles.inlineLoadingText}>Afspraken laden...</Text>
                )}

                {viewMode === "month" && (
                    <>
                        {months.map((monthItem) => {
                            const monthDays = getMonthGrid(monthItem.year, monthItem.month);

                            return (
                                <View
                                    key={`${monthItem.year}-${monthItem.month}`}
                                    style={styles.monthCard}
                                >
                                    <Text style={styles.monthTitle}>{monthItem.title}</Text>

                                    <View style={styles.weekRow}>
                                        {weekDays.map((day) => (
                                            <Text key={day} style={styles.weekDay}>
                                                {day}
                                            </Text>
                                        ))}
                                    </View>

                                    <View style={styles.daysGrid}>
                                        {monthDays.map((day, index) => {
                                            const isSelected = day.dateKey === selectedDate;
                                            const isToday = day.dateKey === todayKey;
                                            const dayEvents = day.dateKey
                                                ? getEventsForDate(day.dateKey)
                                                : [];

                                            return (
                                                <Pressable
                                                    key={`${day.dateKey ?? "empty"}-${index}`}
                                                    disabled={!day.dateKey}
                                                    style={[
                                                        styles.dayBox,
                                                        desktop && styles.desktopDay,
                                                        !day.dateKey && styles.emptyDayBox,
                                                        isToday && styles.todayBox,
                                                        isSelected && styles.selectedDayBox,
                                                    ]}
                                                    onPress={() => {
                                                        if (day.dateKey) {
                                                            setSelectedDate(day.dateKey);
                                                            setViewMode("day");
                                                        }
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.dayText,
                                                            !day.dateKey && styles.emptyDayText,
                                                            isSelected && styles.selectedDayText,
                                                        ]}
                                                    >
                                                        {day.dayNumber}
                                                    </Text>

                                                    {desktop ? (
                                                        <View style={{ width: "100%", paddingHorizontal: 5 }}>
                                                            {dayEvents.slice(0, 2).map(event => (
                                                                <Text key={event.id} numberOfLines={1} style={{ color: colors.text, fontSize: 11, backgroundColor: "#EDE9FE", borderLeftWidth: 3, borderLeftColor: event.color ?? colors.primary, paddingHorizontal: 4, marginBottom: 2 }}>{event.title}</Text>
                                                            ))}
                                                            {dayEvents.length > 2 && <Text style={{ color: colors.muted, fontSize: 11 }}>+{dayEvents.length - 2} meer</Text>}
                                                        </View>
                                                    ) : <View style={styles.monthDotsWrapper}>
                                                        {dayEvents.map((event) => (
                                                            <View
                                                                key={event.id}
                                                                style={[
                                                                    styles.monthEventDot,
                                                                    {
                                                                        backgroundColor:
                                                                            event.color ?? colors.primary,
                                                                    },
                                                                ]}
                                                            />
                                                        ))}
                                                    </View>}
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })}
                    </>
                )}

                {viewMode === "week" && (
                    <View style={styles.weekCard}>
                        <Text style={styles.monthTitle}>
                            Week van {getReadableDate(weekDates[0].dateKey)}
                        </Text>

                        <View style={styles.weekOverview}>
                            {weekDates.map((day) => {
                                const isSelected = day.dateKey === selectedDate;
                                const isToday = day.dateKey === todayKey;
                                const dayEvents = getEventsForDate(day.dateKey);

                                return (
                                    <Pressable
                                        key={day.dateKey}
                                        style={[
                                            styles.weekDayBox,
                                            isToday && styles.todayBox,
                                            isSelected && styles.selectedDayBox,
                                        ]}
                                        onPress={() => setSelectedDate(day.dateKey)}
                                    >
                                        <Text
                                            style={[
                                                styles.weekDayName,
                                                isSelected && styles.selectedDayText,
                                            ]}
                                        >
                                            {day.weekDay}
                                        </Text>

                                        <Text
                                            style={[
                                                styles.weekDayNumber,
                                                isSelected && styles.selectedDayText,
                                            ]}
                                        >
                                            {day.dayNumber}
                                        </Text>

                                        <View style={styles.weekDotsWrapper}>
                                            {dayEvents.map((event) => (
                                                <View
                                                    key={event.id}
                                                    style={[
                                                        styles.weekEventDot,
                                                        {
                                                            backgroundColor: event.color ?? colors.primary,
                                                        },
                                                    ]}
                                                />
                                            ))}
                                        </View>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <View style={styles.weekEventList}>
                            {weekDates.map((day) => {
                                const dayEvents = getEventsForDate(day.dateKey);

                                return (
                                    <View key={`events-${day.dateKey}`} style={styles.weekEventDay}>
                                        <Text style={styles.weekEventDayTitle}>
                                            {day.weekDay} {day.dayNumber}
                                        </Text>

                                        {dayEvents.length === 0 ? (
                                            <Text style={styles.noEventsSmallText}>
                                                Geen afspraken
                                            </Text>
                                        ) : (
                                            dayEvents.map((event) => (
                                                <View key={event.id} style={styles.smallEventItem}>
                                                    <View
                                                        style={[
                                                            styles.smallEventDot,
                                                            {
                                                                backgroundColor:
                                                                    event.color ?? colors.primary,
                                                            },
                                                        ]}
                                                    />

                                                    <View style={styles.smallEventContent}>
                                                        <Text style={styles.smallEventTitle}>
                                                            {event.title}
                                                        </Text>
                                                        <Text style={styles.smallEventMeta}>
                                                            {getEventTimeLabel(event)} • {event.person}
                                                        </Text>
                                                    </View>
                                                </View>
                                            ))
                                        )}
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                )}

                {viewMode === "day" && (
                    <View style={styles.dayCard}>
                        <Text style={styles.dayCardTitle}>{getReadableDate(selectedDate)}</Text>

                        <View style={styles.dayNavigation}>
                            <Pressable
                                style={styles.dayNavigationButton}
                                onPress={() => {
                                    const current = getDateFromKey(selectedDate);
                                    current.setDate(current.getDate() - 1);
                                    setSelectedDate(formatDateKey(current));
                                }}
                            >
                                <Text style={styles.dayNavigationText}>Vorige dag</Text>
                            </Pressable>

                            <Pressable
                                style={styles.dayNavigationButton}
                                onPress={() => {
                                    const current = getDateFromKey(selectedDate);
                                    current.setDate(current.getDate() + 1);
                                    setSelectedDate(formatDateKey(current));
                                }}
                            >
                                <Text style={styles.dayNavigationText}>Volgende dag</Text>
                            </Pressable>
                        </View>

                        {eventsForSelectedDate.length === 0 ? (
                            <Text style={styles.noEventsText}>
                                Geen afspraken op deze dag met de huidige filters.
                            </Text>
                        ) : (
                            eventsForSelectedDate.map((event) => (
                                <View key={event.id} style={styles.dayEventItem}>
                                    <View
                                        style={[
                                            styles.dayEventColor,
                                            { backgroundColor: event.color ?? colors.primary },
                                        ]}
                                    />

                                    <View style={styles.dayEventContent}>
                                        <Text style={styles.dayEventTime}>
                                            {getEventTimeLabel(event)}
                                        </Text>
                                        <Text style={styles.dayEventTitle}>{event.title}</Text>
                                        <Text style={styles.dayEventPerson}>{event.person}</Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                )}

                {viewMode !== "day" && (
                    <View style={styles.selectedCard}>
                        <Text style={styles.selectedTitle}>
                            Afspraken op {getReadableDate(selectedDate)}
                        </Text>

                        {eventsForSelectedDate.length === 0 ? (
                            <Text style={styles.noEventsText}>
                                Geen afspraken op deze dag met de huidige filters.
                            </Text>
                        ) : (
                            eventsForSelectedDate.map((event) => (
                                <View key={event.id} style={styles.eventItem}>
                                    <View
                                        style={[
                                            styles.eventColor,
                                            { backgroundColor: event.color ?? colors.primary },
                                        ]}
                                    />

                                    <View style={styles.eventContent}>
                                        <Text style={styles.eventTitle}>{event.title}</Text>
                                        <Text style={styles.eventMeta}>
                                            {getEventTimeLabel(event)}
                                        </Text>
                                        <Text style={styles.eventPerson}>{event.person}</Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                )}
            </ScrollView>

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={[styles.modalOverlay, desktop && styles.desktopModalOverlay]}>
                    <ScrollView
                        style={[styles.modalScroll, desktop && { width: "100%" }]}
                        contentContainerStyle={[styles.modalScrollContent, desktop && styles.desktopModalOverlay]}
                    >
                        <View style={[styles.modalCard, desktop && styles.desktopModalCard]}>
                            <Text style={styles.modalTitle}>Afspraak toevoegen</Text>

                            <Text style={styles.inputLabel}>Titel</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Bijvoorbeeld Werk"
                                value={title}
                                onChangeText={setTitle}
                            />

                            <Text style={styles.inputLabel}>Datum</Text>
                            <Pressable
                                style={styles.selectButton}
                                onPress={() => setShowDatePicker(true)}
                            >
                                <Text style={styles.selectButtonText}>{getReadableDate(date)}</Text>
                                <Text style={styles.selectButtonIcon}>📅</Text>
                            </Pressable>

                            {showDatePicker && (
                                <DateTimePicker
                                    value={getDateFromKey(date)}
                                    mode="date"
                                    display={Platform.OS === "ios" ? "spinner" : "default"}
                                    onChange={handleDateChange}
                                />
                            )}

                            <View style={styles.timeRow}>
                                <View style={styles.timeColumn}>
                                    <Text style={styles.inputLabel}>Begintijd</Text>
                                    <Pressable
                                        style={styles.selectButton}
                                        onPress={() => setShowStartTimePicker(true)}
                                    >
                                        <Text style={styles.selectButtonText}>{startTime}</Text>
                                        <Text style={styles.selectButtonIcon}>🕘</Text>
                                    </Pressable>
                                </View>

                                <View style={styles.timeColumn}>
                                    <Text style={styles.inputLabel}>Eindtijd</Text>
                                    <Pressable
                                        style={styles.selectButton}
                                        onPress={() => setShowEndTimePicker(true)}
                                    >
                                        <Text style={styles.selectButtonText}>{endTime}</Text>
                                        <Text style={styles.selectButtonIcon}>🕙</Text>
                                    </Pressable>
                                </View>
                            </View>

                            {showStartTimePicker && (
                                <DateTimePicker
                                    value={getTimeDateFromString(startTime)}
                                    mode="time"
                                    display={Platform.OS === "ios" ? "spinner" : "default"}
                                    is24Hour
                                    onChange={handleStartTimeChange}
                                />
                            )}

                            {showEndTimePicker && (
                                <DateTimePicker
                                    value={getTimeDateFromString(endTime)}
                                    mode="time"
                                    display={Platform.OS === "ios" ? "spinner" : "default"}
                                    is24Hour
                                    onChange={handleEndTimeChange}
                                />
                            )}

                            <Text style={styles.inputLabel}>Voor wie</Text>
                            <View style={styles.pickerWrapper}>
                                {loadingMembers ? (
                                    <View style={styles.pickerLoading}>
                                        <ActivityIndicator color={colors.primary} />
                                        <Text style={styles.pickerLoadingText}>Leden laden...</Text>
                                    </View>
                                ) : (
                                    <Picker
                                        selectedValue={selectedPerson}
                                        onValueChange={(value) => setSelectedPerson(value)}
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

                            <View style={styles.modalActions}>
                                <Pressable
                                    style={[styles.modalButton, styles.cancelButton]}
                                    onPress={() => setModalVisible(false)}
                                >
                                    <Text style={styles.cancelButtonText}>Annuleren</Text>
                                </Pressable>

                                <Pressable
                                    style={[styles.modalButton, styles.saveButton]}
                                    onPress={addEvent}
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
    desktopDay: { aspectRatio: undefined, minHeight: 94, justifyContent: "flex-start", transform: [] },
    desktopModalOverlay: { justifyContent: "center", alignItems: "center", padding: 24 },
    desktopModalCard: { width: "100%", maxWidth: 600, borderRadius: 24 },
    desktopContent: { width: "100%", maxWidth: 1440, alignSelf: "center", padding: 32, paddingBottom: 40 },
    centerScreen: {
        flex: 1,
        backgroundColor: colors.background,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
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
    loadingText: {
        color: colors.muted,
        marginTop: 10,
        fontWeight: "700",
    },
    inlineLoadingText: {
        color: colors.muted,
        marginBottom: 12,
    },
    screen: {
        flex: 1,
        backgroundColor: colors.background,
    },
    container: {
        flex: 1,
    },
    content: {
        padding: 16,
        paddingBottom: 32,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 18,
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
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    iconButton: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
    },
    filterIconButtonActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    iconButtonText: {
        color: colors.primary,
        fontSize: 28,
        fontWeight: "900",
        marginTop: -2,
    },
    filterIconButtonTextActive: {
        color: "#FFFFFF",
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
    filterCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 14,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.border,
    },
    filterHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
    },
    filterTitle: {
        color: colors.text,
        fontSize: 18,
        fontWeight: "900",
    },
    filterSubtitle: {
        color: colors.muted,
        fontWeight: "700",
        marginTop: 3,
    },
    resetFiltersText: {
        color: colors.primary,
        fontWeight: "900",
    },
    filterLabel: {
        color: colors.text,
        fontWeight: "900",
        marginBottom: 6,
    },
    filterPickerWrapper: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        marginBottom: 14,
        overflow: "hidden",
    },
    periodFilterGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: 4,
    },
    periodFilterButton: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    periodFilterButtonActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    periodFilterButtonText: {
        color: colors.text,
        fontWeight: "800",
        fontSize: 13,
    },
    periodFilterButtonTextActive: {
        color: "#FFFFFF",
    },
    viewSwitcher: {
        flexDirection: "row",
        backgroundColor: "#E5E7EB",
        borderRadius: 16,
        padding: 4,
        marginBottom: 16,
    },
    viewButton: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 12,
        alignItems: "center",
    },
    viewButtonActive: {
        backgroundColor: colors.card,
    },
    viewButtonText: {
        color: colors.muted,
        fontWeight: "800",
    },
    viewButtonTextActive: {
        color: colors.primary,
    },
    monthCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.border,
    },
    monthTitle: {
        fontSize: 17,
        fontWeight: "800",
        color: colors.text,
        marginBottom: 12,
        textTransform: "capitalize",
    },
    weekRow: {
        flexDirection: "row",
        marginBottom: 8,
    },
    weekDay: {
        width: `${100 / 7}%`,
        textAlign: "center",
        fontSize: 12,
        fontWeight: "700",
        color: colors.muted,
    },
    daysGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
    },
    dayBox: {
        width: `${100 / 7}%`,
        aspectRatio: 1,
        borderRadius: 10,
        backgroundColor: "#F8FAFC",
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 6,
        paddingBottom: 4,
        transform: [{ scale: 0.92 }],
    },
    emptyDayBox: {
        backgroundColor: "#F1F5F9",
        opacity: 0.6,
    },
    todayBox: {
        borderColor: colors.primary,
        borderWidth: 2,
    },
    selectedDayBox: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    dayText: {
        fontSize: 13,
        fontWeight: "700",
        color: colors.text,
        flex: 1,
        textAlignVertical: "center",
    },
    emptyDayText: {
        color: "transparent",
    },
    selectedDayText: {
        color: "#FFFFFF",
    },
    monthDotsWrapper: {
        width: "100%",
        minHeight: 16,
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 3,
        rowGap: 2,
        columnGap: 2,
    },
    monthEventDot: {
        width: 5,
        height: 5,
        borderRadius: 999,
    },
    weekDotsWrapper: {
        minHeight: 12,
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 4,
        rowGap: 2,
        columnGap: 2,
    },
    weekEventDot: {
        width: 5,
        height: 5,
        borderRadius: 999,
    },
    selectedCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border,
    },
    selectedTitle: {
        fontSize: 18,
        fontWeight: "800",
        color: colors.text,
        marginBottom: 12,
    },
    noEventsText: {
        color: colors.muted,
    },
    eventItem: {
        flexDirection: "row",
        backgroundColor: colors.background,
        borderRadius: 14,
        marginBottom: 10,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors.border,
    },
    eventColor: {
        width: 7,
    },
    eventContent: {
        padding: 12,
        flex: 1,
    },
    eventTitle: {
        fontSize: 16,
        fontWeight: "800",
        color: colors.text,
    },
    eventMeta: {
        color: colors.muted,
        marginTop: 3,
    },
    eventPerson: {
        color: colors.primary,
        marginTop: 5,
        fontWeight: "700",
    },
    weekCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.border,
    },
    weekOverview: {
        flexDirection: "row",
        gap: 6,
        marginBottom: 16,
    },
    weekDayBox: {
        flex: 1,
        minHeight: 76,
        borderRadius: 14,
        backgroundColor: "#F8FAFC",
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 8,
    },
    weekDayName: {
        fontSize: 12,
        color: colors.muted,
        fontWeight: "800",
    },
    weekDayNumber: {
        fontSize: 18,
        color: colors.text,
        fontWeight: "800",
        marginTop: 4,
    },
    weekEventList: {
        gap: 10,
    },
    weekEventDay: {
        backgroundColor: colors.background,
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: colors.border,
    },
    weekEventDayTitle: {
        fontSize: 15,
        fontWeight: "800",
        color: colors.text,
        marginBottom: 8,
    },
    noEventsSmallText: {
        color: colors.muted,
        fontSize: 13,
    },
    smallEventItem: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
    },
    smallEventDot: {
        width: 9,
        height: 9,
        borderRadius: 999,
        marginRight: 10,
    },
    smallEventContent: {
        flex: 1,
    },
    smallEventTitle: {
        color: colors.text,
        fontWeight: "800",
    },
    smallEventMeta: {
        color: colors.muted,
        marginTop: 2,
        fontSize: 13,
    },
    dayCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border,
    },
    dayCardTitle: {
        fontSize: 22,
        fontWeight: "800",
        color: colors.text,
        marginBottom: 14,
        textTransform: "capitalize",
    },
    dayNavigation: {
        flexDirection: "row",
        gap: 10,
        marginBottom: 16,
    },
    dayNavigationButton: {
        flex: 1,
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        paddingVertical: 12,
        alignItems: "center",
    },
    dayNavigationText: {
        color: colors.text,
        fontWeight: "800",
    },
    dayEventItem: {
        flexDirection: "row",
        backgroundColor: colors.background,
        borderRadius: 16,
        marginBottom: 12,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors.border,
    },
    dayEventColor: {
        width: 8,
    },
    dayEventContent: {
        padding: 14,
        flex: 1,
    },
    dayEventTime: {
        color: colors.primary,
        fontWeight: "800",
        marginBottom: 4,
    },
    dayEventTitle: {
        color: colors.text,
        fontSize: 18,
        fontWeight: "800",
    },
    dayEventPerson: {
        color: colors.muted,
        marginTop: 4,
        fontWeight: "700",
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(15, 23, 42, 0.45)",
        justifyContent: "flex-end",
    },
    modalScroll: {
        flex: 1,
    },
    modalScrollContent: {
        flexGrow: 1,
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
    selectButton: {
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
    selectButtonText: {
        color: colors.text,
        fontSize: 16,
        fontWeight: "700",
    },
    selectButtonIcon: {
        fontSize: 18,
    },
    timeRow: {
        flexDirection: "row",
        gap: 12,
    },
    timeColumn: {
        flex: 1,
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