import { supabase } from "@/lib/supabase";
import { Session, User } from "@supabase/supabase-js";
import { useRouter, useSegments } from "expo-router";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";

type AuthResult = {
    errorMessage?: string;
    needsEmailConfirmation?: boolean;
};

type AuthContextType = {
    session: Session | null;
    user: User | null;
    loading: boolean;
    signIn: (email: string, password: string) => Promise<AuthResult>;
    signUp: (
        email: string,
        password: string,
        fullName: string
    ) => Promise<AuthResult>;
    signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function useProtectedRoute(session: Session | null, loading: boolean) {
    const segments = useSegments();
    const router = useRouter();

    useEffect(() => {
        if (loading) {
            return;
        }

        const inAuthGroup = segments[0] === "auth";

        if (!session && !inAuthGroup) {
            router.replace("/auth/login");
            return;
        }

        if (session && inAuthGroup) {
            router.replace("/(tabs)");
        }
    }, [session, loading, segments, router]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);

    useProtectedRoute(session, loading);

    useEffect(() => {
        let isMounted = true;

        async function loadSession() {
            const { data, error } = await supabase.auth.getSession();

            if (error) {
                console.log("Session ophalen mislukt:", error.message);
            }

            if (isMounted) {
                setSession(data.session);
                setLoading(false);
            }
        }

        loadSession();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, currentSession) => {
            console.log("Auth event:", event);
            setSession(currentSession);
            setLoading(false);
        });

        return () => {
            isMounted = false;
            subscription.unsubscribe();
        };
    }, []);

    const signIn = async (email: string, password: string): Promise<AuthResult> => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) {
            return { errorMessage: error.message };
        }

        if (!data.session) {
            return {
                needsEmailConfirmation: true,
                errorMessage:
                    "Er is geen sessie aangemaakt. Controleer of je e-mailadres bevestigd moet worden in Supabase.",
            };
        }

        setSession(data.session);

        return {};
    };

    const signUp = async (
        email: string,
        password: string,
        fullName: string
    ): Promise<AuthResult> => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                },
            },
        });

        if (error) {
            return { errorMessage: error.message };
        }

        if (!data.session) {
            return {
                needsEmailConfirmation: true,
                errorMessage:
                    "Account aangemaakt, maar er is nog geen sessie. Bevestig je e-mail of zet e-mailbevestiging tijdelijk uit in Supabase.",
            };
        }

        setSession(data.session);

        return {};
    };

    const signOut = async () => {
        await supabase.auth.signOut();
        setSession(null);
    };

    return (
        <AuthContext.Provider
            value={{
                session,
                user: session?.user ?? null,
                loading,
                signIn,
                signUp,
                signOut,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth moet binnen AuthProvider gebruikt worden.");
    }

    return context;
}