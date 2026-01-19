"use client";

import { supabase } from "@/utils/supabase/client";
import { User, Session, AuthError } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";

type AuthContextType = {
    user: User | null;
    session: Session | null;
    isLoading: boolean;
    signInWithOtp: (email: string) => Promise<{ data: { user: User | null; session: Session | null }; error: AuthError | null }>;
    verifyOtp: (email: string, token: string) => Promise<{ data: { user: User | null; session: Session | null }; error: AuthError | null }>;
    signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    // const supabase = createClient(); // Removed as we use the imported instance

    useEffect(() => {
        // Check active session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setUser(session?.user ?? null);
            setIsLoading(false);
        });

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            setIsLoading(false);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const signInWithOtp = async (email: string) => {
        // Enforce existing user check by relying on Supabase configuration 
        // OR by using `shouldCreateUser: false` if supported by the client lib/config
        // The user request said: "only entered users in the database will be allowed there will be no signup."
        // Supabase `signInWithOtp` with `shouldCreateUser: false` handles this.
        return supabase.auth.signInWithOtp({
            email: email,
            options: {
                shouldCreateUser: false,
            },
        });
    };

    const verifyOtp = async (email: string, token: string) => {
        return supabase.auth.verifyOtp({
            email: email,
            token: token,
            type: "email",
        });
    };

    const signOut = async () => {
        await supabase.auth.signOut();
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                session,
                isLoading,
                signInWithOtp,
                verifyOtp,
                signOut,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
