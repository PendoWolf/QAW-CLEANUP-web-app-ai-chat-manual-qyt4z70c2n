import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { trackEvent } from "../analytics/pendo";
import { authApi, type Account, type User } from "../api/auth";
import { clearSession, readSession, saveSession } from "./session";

interface AuthState {
  user: User | null;
  account: Account | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Replaces the signed-in user's details, after they edit their profile. */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Holds the signed-in user and their account (company), and signs in and out against the Tripwise API. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession);
  // Set by signIn, so the "Signed in" Track Event is sent once the new user is identified.
  const pendingSignIn = useRef(false);

  // Identify the signed-in user and their account with Novus by Pendo: after sign-in, after a
  // reload restores the saved session, and after the user edits their profile.
  useEffect(() => {
    if (!session) return;
    const { user, account } = session;
    pendo.identify({
      visitor: {
        id: user.id,
        email: user.email,
        full_name: user.name,
        role: user.role,
        accountId: user.accountId,
      },
      account: {
        id: account.id,
        name: account.name,
        plan: account.plan,
      },
    });
    // Track Event: the API accepted the credentials, the session was saved, and the user was
    // identified above, so the event is attributed to them rather than to an anonymous visitor.
    if (pendingSignIn.current) {
      pendingSignIn.current = false;
      trackEvent("Signed in", {
        user_role: user.role,
        account_plan: account.plan,
      });
    }
  }, [session]);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await authApi.signIn(email, password);
    saveSession(signedIn);
    pendingSignIn.current = true;
    setSession(signedIn);
  }, []);

  const signOut = useCallback(async () => {
    const ending = readSession();
    try {
      await authApi.signOut();
      // Track Event: the API ended the session. Sent here, before Pendo's session is cleared in the
      // finally block, so the event is attributed to the visitor who signed out. Not sent when the
      // API call fails.
      trackEvent("Signed out", {
        user_role: ending?.user.role ?? "unknown",
        account_plan: ending?.account.plan ?? "unknown",
      });
    } finally {
      clearSession();
      setSession(null);
      // Start a fresh anonymous visitor, so the next user isn't tracked as this one.
      pendo.clearSession();
    }
  }, []);

  const updateUser = useCallback((user: User) => {
    setSession((current) => {
      if (!current) return current;
      const updated = { ...current, user };
      saveSession(updated);
      return updated;
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user: session?.user ?? null,
      account: session?.account ?? null,
      signIn,
      signOut,
      updateUser,
    }),
    [session, signIn, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return auth;
}
