import { AppAlert as Alert } from "@/components/AppAlert";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,

    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

export default function LoginScreen() {
    const { signIn } = useAuth();
    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [submitting, setSubmitting] = useState(false);

    const handleLogin = async () => {
        console.log("Inloggen gestart");

        if (!email.trim() || !password.trim()) {
            Alert.alert("Niet compleet", "Vul je e-mailadres en wachtwoord in.");
            return;
        }

        setSubmitting(true);

        const result = await signIn(email.trim(), password);

        setSubmitting(false);

        if (result.errorMessage) {
            Alert.alert("Inloggen mislukt", result.errorMessage);
            console.log("Inloggen mislukt:", result.errorMessage);
            return;
        }

        console.log("Inloggen gelukt");
        router.replace("/(tabs)");
    };

    return (
        <KeyboardAvoidingView
            style={styles.screen}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <View style={styles.card}>
                <Text style={styles.logo}>MijnHuisHub</Text>
                <Text style={styles.title}>Welkom terug</Text>
                <Text style={styles.subtitle}>Log in om je gezinsplanning te bekijken.</Text>

                <TextInput
                    style={styles.input}
                    placeholder="E-mailadres"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                />

                <TextInput
                    style={styles.input}
                    placeholder="Wachtwoord"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                />

                <Pressable
                    style={[styles.button, submitting && styles.buttonDisabled]}
                    onPress={handleLogin}
                    disabled={submitting}
                >
                    {submitting ? (
                        <ActivityIndicator color="#FFFFFF" />
                    ) : (
                        <Text style={styles.buttonText}>Inloggen</Text>
                    )}
                </Pressable>

                <View style={styles.footer}>
                    <Text style={styles.footerText}>Nog geen account?</Text>
                    <Link href="/auth/register" style={styles.footerLink}>
                        Registreren
                    </Link>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.background,
        justifyContent: "center",
        padding: 20,
    },
    card: {
        backgroundColor: colors.card,
        borderRadius: 24,
        padding: 22,
        borderWidth: 1,
        borderColor: colors.border,
    },
    logo: {
        fontSize: 28,
        fontWeight: "900",
        color: colors.primary,
        marginBottom: 20,
    },
    title: {
        fontSize: 26,
        fontWeight: "900",
        color: colors.text,
    },
    subtitle: {
        color: colors.muted,
        marginTop: 8,
        marginBottom: 22,
        lineHeight: 22,
    },
    input: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 13,
        marginBottom: 12,
        fontSize: 16,
        color: colors.text,
    },
    button: {
        backgroundColor: colors.primary,
        borderRadius: 14,
        paddingVertical: 15,
        alignItems: "center",
        marginTop: 8,
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    buttonText: {
        color: "#FFFFFF",
        fontWeight: "900",
        fontSize: 16,
    },
    footer: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 6,
        marginTop: 18,
    },
    footerText: {
        color: colors.muted,
    },
    footerLink: {
        color: colors.primary,
        fontWeight: "800",
    },
});