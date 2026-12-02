import { AppAlert as Alert } from "@/components/AppAlert";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    useWindowDimensions,
    Platform,

    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

type Family = {
    id: string;
    name: string;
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

const availableProfileColors = [
    "#4F46E5",
    "#F59E0B",
    "#16A34A",
    "#DC2626",
    "#0EA5E9",
    "#8B5CF6",
    "#EC4899",
    "#14B8A6",
    "#84CC16",
    "#F97316",
];

export default function FamilyScreen() {
    const { width } = useWindowDimensions();
    const desktop = Platform.OS === "web" && width >= 1000;
    const { user, signOut } = useAuth();

    const [loading, setLoading] = useState(true);
    const [creatingFamily, setCreatingFamily] = useState(false);
    const [joiningFamily, setJoiningFamily] = useState(false);
    const [creatingInvite, setCreatingInvite] = useState(false);
    const [savingColor, setSavingColor] = useState(false);
    const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);

    const [familyName, setFamilyName] = useState("");
    const [inviteCodeInput, setInviteCodeInput] = useState("");
    const [latestInviteCode, setLatestInviteCode] = useState("");

    const [family, setFamily] = useState<Family | null>(null);
    const [members, setMembers] = useState<FamilyMember[]>([]);
    const [myProfile, setMyProfile] = useState<Profile | null>(null);

    useEffect(() => {
        loadFamily();
    }, [user]);


    const loadFamily = async () => {
        if (!user) {
            setLoading(false);
            return;
        }

        setLoading(true);

        const { data: profileData, error: profileError } = await supabase
            .from("profiles")
            .select("id, email, full_name, avatar_url, profile_color")
            .eq("id", user.id)
            .maybeSingle();

        if (profileError) {
            console.log("Profiel ophalen mislukt:", profileError.message);
        } else {
            setMyProfile(profileData);
        }

        const { data: membershipData, error: membershipError } = await supabase
            .from("family_members")
            .select("id, family_id, user_id, role, created_at")
            .eq("user_id", user.id)
            .limit(1)
            .maybeSingle();

        if (membershipError) {
            console.log("Gezin ophalen mislukt:", membershipError.message);
            Alert.alert("Fout", "Gezin ophalen mislukt.");
            setLoading(false);
            return;
        }

        if (!membershipData) {
            setFamily(null);
            setMembers([]);
            setLoading(false);
            return;
        }

        const { data: familyData, error: familyError } = await supabase
            .from("families")
            .select("id, name, created_by, created_at")
            .eq("id", membershipData.family_id)
            .single();

        if (familyError) {
            console.log("Gezinsgegevens ophalen mislukt:", familyError.message);
            Alert.alert("Fout", "Gezinsgegevens ophalen mislukt.");
            setLoading(false);
            return;
        }

        const { data: membersData, error: membersError } = await supabase
            .from("family_members")
            .select("id, family_id, user_id, role, created_at")
            .eq("family_id", membershipData.family_id)
            .order("created_at", { ascending: true });

        if (membersError) {
            console.log("Gezinsleden ophalen mislukt:", membersError.message);
            Alert.alert("Fout", "Gezinsleden ophalen mislukt.");
            setLoading(false);
            return;
        }

        const rawMembers = membersData ?? [];
        const userIds = rawMembers.map((member) => member.user_id);

        if (userIds.length === 0) {
            setFamily(familyData);
            setMembers([]);
            setLoading(false);
            return;
        }

        const { data: profilesData, error: profilesError } = await supabase
            .from("profiles")
            .select("id, email, full_name, avatar_url, profile_color")
            .in("id", userIds);

        if (profilesError) {
            console.log("Profielen ophalen mislukt:", profilesError.message);
            setMembers(rawMembers);
        } else {
            const profiles = profilesData ?? [];

            const membersWithProfiles = rawMembers.map((member) => {
                const profile = profiles.find(
                    (profileItem) => profileItem.id === member.user_id
                );

                return {
                    ...member,
                    profile: profile ?? null,
                };
            });

            setMembers(membersWithProfiles);
        }

        setFamily(familyData);
        setLoading(false);
    };

    const createFamily = async () => {
        if (!familyName.trim()) {
            Alert.alert("Geen naam", "Vul een gezinsnaam in.");
            return;
        }

        setCreatingFamily(true);

        const { error } = await supabase.rpc("create_family_with_admin", {
            family_name: familyName.trim(),
        });

        setCreatingFamily(false);

        if (error) {
            console.log("Gezin aanmaken mislukt:", error.message);
            Alert.alert("Fout", error.message);
            return;
        }

        setFamilyName("");
        await loadFamily();
    };

    const joinFamily = async () => {
        if (!inviteCodeInput.trim()) {
            Alert.alert("Geen code", "Vul een uitnodigingscode in.");
            return;
        }

        setJoiningFamily(true);

        const { error } = await supabase.rpc("join_family_with_invite_code", {
            invite_code: inviteCodeInput.trim(),
        });

        setJoiningFamily(false);

        if (error) {
            console.log("Lid worden mislukt:", error.message);
            Alert.alert("Fout", error.message);
            return;
        }

        setInviteCodeInput("");
        await loadFamily();

        Alert.alert("Gelukt", "Je bent toegevoegd aan het gezin.");
    };

    const createInviteCode = async () => {
        if (!family) {
            return;
        }

        setCreatingInvite(true);

        const { data, error } = await supabase.rpc("create_family_invite_code", {
            target_family_id: family.id,
        });

        setCreatingInvite(false);

        if (error) {
            console.log("Uitnodigingscode maken mislukt:", error.message);
            Alert.alert("Fout", error.message);
            return;
        }

        setLatestInviteCode(data);
        Alert.alert("Uitnodigingscode aangemaakt", `Code: ${data}`);
    };

    const updateProfileColor = async (newColor: string) => {
        if (!user) {
            return;
        }

        setSavingColor(true);

        const { error } = await supabase
            .from("profiles")
            .update({
                profile_color: newColor,
            })
            .eq("id", user.id);

        setSavingColor(false);

        if (error) {
            console.log("Kleur opslaan mislukt:", error.message);
            Alert.alert("Fout", "Kleur opslaan mislukt.");
            return;
        }

        setMyProfile((currentProfile) =>
            currentProfile
                ? {
                    ...currentProfile,
                    profile_color: newColor,
                }
                : currentProfile
        );

        setMembers((currentMembers) =>
            currentMembers.map((member) =>
                member.user_id === user.id
                    ? {
                        ...member,
                        profile: member.profile
                            ? {
                                ...member.profile,
                                profile_color: newColor,
                            }
                            : member.profile,
                    }
                    : member
            )
        );
    };

    const removeFamilyMember = async (member: FamilyMember) => {
        if (!family || !user) {
            return;
        }

        if (member.user_id === user.id) {
            Alert.alert(
                "Niet mogelijk",
                "Je kunt jezelf niet via deze knop uit het gezin verwijderen."
            );
            return;
        }

        const memberName =
            member.profile?.full_name || member.profile?.email || "dit gezinslid";

        Alert.alert(
            "Gezinslid verwijderen",
            `Weet je zeker dat je ${memberName} uit ${family.name} wilt verwijderen? Deze persoon ziet daarna geen afspraken, taken en boodschappen van dit gezin meer.`,
            [
                {
                    text: "Annuleren",
                    style: "cancel",
                },
                {
                    text: "Verwijderen",
                    style: "destructive",
                    onPress: async () => {
                        setRemovingMemberId(member.id);

                        const { error } = await supabase
                            .from("family_members")
                            .delete()
                            .eq("id", member.id)
                            .eq("family_id", family.id);

                        setRemovingMemberId(null);

                        if (error) {
                            console.log("Gezinslid verwijderen mislukt:", error.message);
                            Alert.alert("Fout", "Gezinslid verwijderen mislukt.");
                            return;
                        }

                        setMembers((currentMembers) =>
                            currentMembers.filter(
                                (currentMember) => currentMember.id !== member.id
                            )
                        );

                        Alert.alert("Verwijderd", `${memberName} is uit het gezin verwijderd.`);
                    },
                },
            ]
        );
    };

    const handleSignOut = () => {
        Alert.alert("Uitloggen", "Weet je zeker dat je wilt uitloggen?", [
            {
                text: "Annuleren",
                style: "cancel",
            },
            {
                text: "Uitloggen",
                style: "destructive",
                onPress: signOut,
            },
        ]);
    };

    const currentUserMember = members.find((member) => member.user_id === user?.id);
    const isAdmin = currentUserMember?.role === "admin";
    const selectedProfileColor = myProfile?.profile_color || colors.primary;

    if (loading) {
        return (
            <View style={styles.centerScreen}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.loadingText}>Gezin laden...</Text>
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} contentContainerStyle={[styles.content, desktop && styles.desktopContent]}>
            <Text style={styles.title}>Gezin</Text>
            <Text style={styles.subtitle}>Beheer je gezin en gezinsleden.</Text>

            <View style={styles.accountCard}>
                <Text style={styles.accountLabel}>Ingelogd als</Text>
                <Text style={styles.accountEmail}>
                    {myProfile?.full_name || user?.email}
                </Text>
                <Text style={styles.accountSubtext}>{user?.email}</Text>
            </View>

            <View style={styles.colorCard}>
                <Text style={styles.cardTitle}>Mijn kleur</Text>
                <Text style={styles.cardDescription}>
                    Deze kleur wordt gebruikt voor jouw afspraken in de kalender.
                </Text>

                <View style={styles.colorPreviewRow}>
                    <View
                        style={[
                            styles.colorPreview,
                            { backgroundColor: selectedProfileColor },
                        ]}
                    />
                    <Text style={styles.colorValue}>{selectedProfileColor}</Text>
                </View>

                <View style={styles.colorGrid}>
                    {availableProfileColors.map((colorOption) => {
                        const isSelected = selectedProfileColor === colorOption;

                        return (
                            <Pressable
                                key={colorOption}
                                style={[
                                    styles.colorOption,
                                    { backgroundColor: colorOption },
                                    isSelected && styles.colorOptionSelected,
                                ]}
                                onPress={() => updateProfileColor(colorOption)}
                                disabled={savingColor}
                            >
                                {isSelected && <Text style={styles.colorCheck}>✓</Text>}
                            </Pressable>
                        );
                    })}
                </View>

                {savingColor && <Text style={styles.savingText}>Kleur opslaan...</Text>}
            </View>

            {!family ? (
                <>
                    <View style={styles.createCard}>
                        <Text style={styles.cardTitle}>Maak je gezin aan</Text>
                        <Text style={styles.cardDescription}>
                            Je hebt nog geen gezin. Maak een gezin aan om afspraken,
                            boodschappen en taken te delen.
                        </Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Bijvoorbeeld Familie Jansen"
                            value={familyName}
                            onChangeText={setFamilyName}
                        />

                        <Pressable
                            style={[styles.primaryButton, creatingFamily && styles.buttonDisabled]}
                            onPress={createFamily}
                            disabled={creatingFamily}
                        >
                            {creatingFamily ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.primaryButtonText}>Gezin aanmaken</Text>
                            )}
                        </Pressable>
                    </View>

                    <View style={styles.createCard}>
                        <Text style={styles.cardTitle}>Lid worden van gezin</Text>
                        <Text style={styles.cardDescription}>
                            Heb je een uitnodigingscode gekregen? Vul die hieronder in om lid
                            te worden van het gezin.
                        </Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Bijvoorbeeld A1B2C3D4"
                            value={inviteCodeInput}
                            onChangeText={setInviteCodeInput}
                            autoCapitalize="characters"
                            autoCorrect={false}
                        />

                        <Pressable
                            style={[styles.secondaryButton, joiningFamily && styles.buttonDisabled]}
                            onPress={joinFamily}
                            disabled={joiningFamily}
                        >
                            {joiningFamily ? (
                                <ActivityIndicator color={colors.primary} />
                            ) : (
                                <Text style={styles.secondaryButtonText}>Code gebruiken</Text>
                            )}
                        </Pressable>
                    </View>
                </>
            ) : (
                <>
                    <View style={styles.familyCard}>
                        <Text style={styles.cardLabel}>Jouw gezin</Text>
                        <Text style={styles.familyName}>{family.name}</Text>
                        <Text style={styles.familyMeta}>
                            {members.length} gezinslid{members.length === 1 ? "" : "en"}
                        </Text>
                    </View>

                    {isAdmin && (
                        <View style={styles.inviteCard}>
                            <Text style={styles.cardTitle}>Gezinslid uitnodigen</Text>
                            <Text style={styles.cardDescription}>
                                Maak een code aan en deel deze met iemand die je aan dit gezin
                                wilt toevoegen.
                            </Text>

                            {latestInviteCode ? (
                                <View style={styles.inviteCodeBox}>
                                    <Text style={styles.inviteCodeLabel}>Laatste code</Text>
                                    <Text style={styles.inviteCode}>{latestInviteCode}</Text>
                                    <Text style={styles.inviteCodeNote}>
                                        Deze code is 7 dagen geldig.
                                    </Text>
                                </View>
                            ) : null}

                            <Pressable
                                style={[
                                    styles.primaryButton,
                                    creatingInvite && styles.buttonDisabled,
                                ]}
                                onPress={createInviteCode}
                                disabled={creatingInvite}
                            >
                                {creatingInvite ? (
                                    <ActivityIndicator color="#FFFFFF" />
                                ) : (
                                    <Text style={styles.primaryButtonText}>
                                        Uitnodigingscode maken
                                    </Text>
                                )}
                            </Pressable>
                        </View>
                    )}

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Gezinsleden</Text>
                        {isAdmin && (
                            <Text style={styles.sectionHint}>Admin beheer</Text>
                        )}
                    </View>

                    {members.map((member) => {
                        const memberName =
                            member.profile?.full_name || member.profile?.email || "Gezinslid";

                        const memberColor = member.profile?.profile_color || colors.primary;
                        const isCurrentUser = member.user_id === user?.id;
                        const canRemoveMember = isAdmin && !isCurrentUser;
                        const isRemoving = removingMemberId === member.id;

                        return (
                            <View key={member.id} style={styles.memberCard}>
                                <View
                                    style={[
                                        styles.avatar,
                                        {
                                            backgroundColor: memberColor,
                                        },
                                    ]}
                                >
                                    <Text style={styles.avatarText}>
                                        {memberName.charAt(0).toUpperCase()}
                                    </Text>
                                </View>

                                <View style={styles.memberInfo}>
                                    <Text style={styles.memberName}>
                                        {isCurrentUser ? `${memberName} (jij)` : memberName}
                                    </Text>
                                    <Text style={styles.memberRole}>{member.role}</Text>
                                </View>

                                {canRemoveMember && (
                                    <Pressable
                                        style={[
                                            styles.removeButton,
                                            isRemoving && styles.removeButtonDisabled,
                                        ]}
                                        onPress={() => removeFamilyMember(member)}
                                        disabled={isRemoving}
                                    >
                                        {isRemoving ? (
                                            <ActivityIndicator color="#B91C1C" size="small" />
                                        ) : (
                                            <Text style={styles.removeButtonText}>Verwijder</Text>
                                        )}
                                    </Pressable>
                                )}
                            </View>
                        );
                    })}
                </>
            )}

            <Pressable style={styles.logoutButton} onPress={handleSignOut}>
                <Text style={styles.logoutButtonText}>Uitloggen</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    desktopContent: { width: "100%", maxWidth: 900, alignSelf: "center", padding: 32, paddingBottom: 40 },
    centerScreen: {
        flex: 1,
        backgroundColor: colors.background,
        alignItems: "center",
        justifyContent: "center",
    },
    loadingText: {
        color: colors.muted,
        marginTop: 10,
        fontWeight: "700",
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
        fontSize: 30,
        fontWeight: "800",
        color: colors.text,
    },
    subtitle: {
        color: colors.muted,
        marginTop: 6,
        marginBottom: 20,
    },
    accountCard: {
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.border,
    },
    accountLabel: {
        color: colors.muted,
        fontWeight: "700",
        marginBottom: 4,
    },
    accountEmail: {
        color: colors.text,
        fontSize: 16,
        fontWeight: "800",
    },
    accountSubtext: {
        color: colors.muted,
        marginTop: 4,
    },
    colorCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 16,
    },
    colorPreviewRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 14,
    },
    colorPreview: {
        width: 34,
        height: 34,
        borderRadius: 12,
    },
    colorValue: {
        color: colors.text,
        fontWeight: "800",
    },
    colorGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    colorOption: {
        width: 38,
        height: 38,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    colorOptionSelected: {
        borderWidth: 3,
        borderColor: colors.text,
    },
    colorCheck: {
        color: "#FFFFFF",
        fontWeight: "900",
        fontSize: 18,
    },
    savingText: {
        color: colors.muted,
        marginTop: 12,
        fontWeight: "700",
    },
    createCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 16,
    },
    inviteCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 18,
    },
    cardTitle: {
        fontSize: 20,
        fontWeight: "900",
        color: colors.text,
        marginBottom: 8,
    },
    cardDescription: {
        color: colors.muted,
        lineHeight: 22,
        marginBottom: 16,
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
    primaryButton: {
        backgroundColor: colors.primary,
        borderRadius: 14,
        paddingVertical: 15,
        alignItems: "center",
    },
    secondaryButton: {
        backgroundColor: colors.background,
        borderRadius: 14,
        paddingVertical: 15,
        alignItems: "center",
        borderWidth: 1,
        borderColor: colors.primary,
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    primaryButtonText: {
        color: "#FFFFFF",
        fontWeight: "900",
        fontSize: 16,
    },
    secondaryButtonText: {
        color: colors.primary,
        fontWeight: "900",
        fontSize: 16,
    },
    familyCard: {
        backgroundColor: colors.card,
        borderRadius: 18,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 18,
    },
    cardLabel: {
        color: colors.muted,
        fontWeight: "700",
        marginBottom: 6,
    },
    familyName: {
        fontSize: 24,
        fontWeight: "900",
        color: colors.text,
    },
    familyMeta: {
        color: colors.primary,
        fontWeight: "800",
        marginTop: 8,
    },
    inviteCodeBox: {
        backgroundColor: colors.background,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 12,
    },
    inviteCodeLabel: {
        color: colors.muted,
        fontWeight: "700",
        marginBottom: 6,
    },
    inviteCode: {
        color: colors.text,
        fontSize: 28,
        fontWeight: "900",
        letterSpacing: 2,
    },
    inviteCodeNote: {
        color: colors.muted,
        marginTop: 6,
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "900",
        color: colors.text,
    },
    sectionHint: {
        color: colors.muted,
        fontWeight: "700",
    },
    memberCard: {
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        color: "#FFFFFF",
        fontSize: 18,
        fontWeight: "900",
    },
    memberInfo: {
        flex: 1,
    },
    memberName: {
        fontSize: 17,
        fontWeight: "900",
        color: colors.text,
    },
    memberRole: {
        color: colors.muted,
        marginTop: 3,
        textTransform: "capitalize",
    },
    removeButton: {
        backgroundColor: "#FEE2E2",
        borderWidth: 1,
        borderColor: "#FCA5A5",
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    removeButtonDisabled: {
        opacity: 0.7,
    },
    removeButtonText: {
        color: "#B91C1C",
        fontWeight: "900",
        fontSize: 13,
    },
    logoutButton: {
        backgroundColor: "#FEE2E2",
        borderRadius: 16,
        paddingVertical: 15,
        alignItems: "center",
        marginTop: 12,
        borderWidth: 1,
        borderColor: "#FCA5A5",
    },
    logoutButtonText: {
        color: colors.danger,
        fontWeight: "900",
        fontSize: 16,
    },
});