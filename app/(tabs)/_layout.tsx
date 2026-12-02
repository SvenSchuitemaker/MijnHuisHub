import { Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tabs } from "expo-router";
import { CalendarDays, CheckSquare, Home, ShoppingCart, Users } from "lucide-react-native";
import { colors } from "@/constants/theme";

export default function TabLayout() {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const bottomSpace = Math.max(insets.bottom, Platform.OS === "web" ? 24 : 8);
    const desktop = Platform.OS === "web" && width >= 1000;
    return (
        <Tabs
            screenOptions={{
                headerStyle: {
                    backgroundColor: colors.background,
                },
                headerTitleStyle: {
                    fontWeight: "700",
                },
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.muted,
                tabBarPosition: desktop ? "left" : "bottom",
                tabBarLabelPosition: desktop ? "beside-icon" : "below-icon",
                tabBarActiveBackgroundColor: desktop ? "#F0ECFA" : undefined,
                tabBarStyle: desktop ? {
                    width: 220,
                    paddingTop: 24,
                    paddingHorizontal: 12,
                    backgroundColor: colors.card,
                    borderRightColor: colors.border,
                    borderRightWidth: 1,
                } : {
                    height: 64 + bottomSpace,
                    paddingBottom: bottomSpace,
                    paddingTop: 8,
                },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: "Home",
                    tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
                }}
            />

            <Tabs.Screen
                name="calendar"
                options={{
                    title: "Kalender",
                    tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} />,
                }}
            />

            <Tabs.Screen
                name="groceries"
                options={{
                    title: "Boodschappen",
                    tabBarLabel: desktop ? "Boodschappen" : "Boodsch.",
                    tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} />,
                }}
            />

            <Tabs.Screen
                name="tasks"
                options={{
                    title: "Taken",
                    tabBarIcon: ({ color, size }) => <CheckSquare color={color} size={size} />,
                }}
            />

            <Tabs.Screen
                name="family"
                options={{
                    title: "Gezin",
                    tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
                }}
            />
        </Tabs>
    );
}