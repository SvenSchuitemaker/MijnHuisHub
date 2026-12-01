import { Tabs } from "expo-router";
import { CalendarDays, CheckSquare, Home, ShoppingCart, Users } from "lucide-react-native";
import { colors } from "@/constants/theme";

export default function TabLayout() {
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
                tabBarStyle: {
                    height: 64,
                    paddingBottom: 8,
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