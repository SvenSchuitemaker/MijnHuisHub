import { AppAlert as Alert } from "@/components/AppAlert";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentFamily } from "@/hooks/useCurrentFamily";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    useWindowDimensions,
    Platform,

    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

type GroceryItem = {
    id: string;
    family_id: string;
    name: string;
    category: string | null;
    done: boolean;
    created_by: string;
    created_at: string;
};

export default function GroceriesScreen() {
    const { width } = useWindowDimensions();
    const desktop = Platform.OS === "web" && width >= 1000;
    const { user } = useAuth();
    const { family, loadingFamily } = useCurrentFamily();

    const [groceries, setGroceries] = useState<GroceryItem[]>([]);
    const [loadingGroceries, setLoadingGroceries] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);

    const [name, setName] = useState("");
    const [category, setCategory] = useState("");

    useEffect(() => {
        loadGroceries();
    }, [family]);

    const loadGroceries = async () => {
        if (!family) {
            setGroceries([]);
            return;
        }

        setLoadingGroceries(true);

        const { data, error } = await supabase
            .from("grocery_items")
            .select("id, family_id, name, category, done, created_by, created_at")
            .eq("family_id", family.id)
            .order("created_at", { ascending: false });

        if (error) {
            console.log("Boodschappen ophalen mislukt:", error.message);
            Alert.alert("Fout", "Boodschappen ophalen mislukt.");
        } else {
            setGroceries(data ?? []);
        }

        setLoadingGroceries(false);
    };

    const addGrocery = async () => {
        if (!family || !user) {
            Alert.alert("Geen gezin", "Maak eerst een gezin aan via de Gezin-tab.");
            return;
        }

        if (!name.trim()) {
            Alert.alert("Geen product", "Vul een productnaam in.");
            return;
        }

        const { data, error } = await supabase
            .from("grocery_items")
            .insert({
                family_id: family.id,
                name: name.trim(),
                category: category.trim() || "Algemeen",
                done: false,
                created_by: user.id,
            })
            .select("id, family_id, name, category, done, created_by, created_at")
            .single();

        if (error) {
            console.log("Boodschap toevoegen mislukt:", error.message);
            Alert.alert("Fout", "Boodschap toevoegen mislukt.");
            return;
        }

        setGroceries((currentItems) => [data, ...currentItems]);
        setName("");
        setCategory("");
        setModalVisible(false);
    };

    const toggleGrocery = async (item: GroceryItem) => {
        const nextDone = !item.done;

        setGroceries((currentItems) =>
            currentItems.map((currentItem) =>
                currentItem.id === item.id
                    ? { ...currentItem, done: nextDone }
                    : currentItem
            )
        );

        const { error } = await supabase
            .from("grocery_items")
            .update({ done: nextDone })
            .eq("id", item.id);

        if (error) {
            console.log("Boodschap updaten mislukt:", error.message);
            Alert.alert("Fout", "Boodschap updaten mislukt.");
            loadGroceries();
        }
    };

    if (loadingFamily) {
        return (
            <View style={styles.centerScreen}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.loadingText}>Boodschappen laden...</Text>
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
                        <Text style={styles.title}>Boodschappen</Text>
                        <Text style={styles.subtitle}>{family.name}</Text>
                    </View>

                    <Pressable style={styles.addButton} onPress={() => setModalVisible(true)}>
                        <Text style={styles.addButtonText}>+</Text>
                    </Pressable>
                </View>

                {loadingGroceries && (
                    <Text style={styles.inlineLoadingText}>Boodschappen laden...</Text>
                )}

                <View style={desktop && styles.desktopList}>
                {groceries.length === 0 && !loadingGroceries ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyCardTitle}>Nog geen boodschappen</Text>
                        <Text style={styles.emptyCardText}>
                            Voeg je eerste product toe met de plusknop.
                        </Text>
                    </View>
                ) : (
                    groceries.map((item) => (
                        <Pressable
                            key={item.id}
                            style={[styles.itemCard, desktop && styles.desktopListCard]}
                            onPress={() => toggleGrocery(item)}
                        >
                            <View style={[styles.checkbox, item.done && styles.checkboxDone]}>
                                {item.done && <Text style={styles.checkmark}>✓</Text>}
                            </View>

                            <View>
                                <Text style={[styles.itemName, item.done && styles.itemDone]}>
                                    {item.name}
                                </Text>
                                <Text style={styles.category}>{item.category}</Text>
                            </View>
                        </Pressable>
                    ))
                )}
                </View>
            </ScrollView>

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={[styles.modalOverlay, desktop && styles.desktopModalOverlay]}>
                    <ScrollView style={desktop ? { width: "100%", maxWidth: 600, flexGrow: 0 } : { flexGrow: 0 }} keyboardShouldPersistTaps="handled">
                    <View style={[styles.modalCard, desktop && styles.desktopModalCard]}>
                        <Text style={styles.modalTitle}>Boodschap toevoegen</Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Product, bijvoorbeeld Melk"
                            value={name}
                            onChangeText={setName}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Categorie, bijvoorbeeld Zuivel"
                            value={category}
                            onChangeText={setCategory}
                        />

                        <View style={styles.modalActions}>
                            <Pressable
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setModalVisible(false)}
                            >
                                <Text style={styles.cancelButtonText}>Annuleren</Text>
                            </Pressable>

                            <Pressable
                                style={[styles.modalButton, styles.saveButton]}
                                onPress={addGrocery}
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
    itemCard: {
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
    checkbox: {
        width: 28,
        height: 28,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
    },
    checkboxDone: {
        backgroundColor: colors.success,
        borderColor: colors.success,
    },
    checkmark: {
        color: "#FFFFFF",
        fontWeight: "800",
    },
    itemName: {
        fontSize: 17,
        fontWeight: "700",
        color: colors.text,
    },
    itemDone: {
        textDecorationLine: "line-through",
        color: colors.muted,
    },
    category: {
        color: colors.muted,
        marginTop: 3,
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
    input: {
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 12,
        fontSize: 16,
        color: colors.text,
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