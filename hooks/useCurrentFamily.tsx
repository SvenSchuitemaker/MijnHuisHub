import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useCallback, useEffect, useState } from "react";

export type CurrentFamily = {
    id: string;
    name: string;
    created_by: string;
    created_at: string;
};

export function useCurrentFamily() {
    const { user } = useAuth();

    const [family, setFamily] = useState<CurrentFamily | null>(null);
    const [loadingFamily, setLoadingFamily] = useState(true);

    const loadFamily = useCallback(async () => {
        if (!user) {
            setFamily(null);
            setLoadingFamily(false);
            return;
        }

        setLoadingFamily(true);

        const { data: membershipData, error: membershipError } = await supabase
            .from("family_members")
            .select("family_id")
            .eq("user_id", user.id)
            .limit(1)
            .maybeSingle();

        if (membershipError) {
            console.log("Gezin membership ophalen mislukt:", membershipError.message);
            setFamily(null);
            setLoadingFamily(false);
            return;
        }

        if (!membershipData) {
            setFamily(null);
            setLoadingFamily(false);
            return;
        }

        const { data: familyData, error: familyError } = await supabase
            .from("families")
            .select("id, name, created_by, created_at")
            .eq("id", membershipData.family_id)
            .single();

        if (familyError) {
            console.log("Gezin ophalen mislukt:", familyError.message);
            setFamily(null);
            setLoadingFamily(false);
            return;
        }

        setFamily(familyData);
        setLoadingFamily(false);
    }, [user]);

    useEffect(() => {
        loadFamily();
    }, [loadFamily]);

    return {
        family,
        loadingFamily,
        reloadFamily: loadFamily,
    };
}