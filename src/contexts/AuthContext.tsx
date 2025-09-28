import React, { createContext, useContext, useEffect, useState } from "react";
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import { ref, get } from "firebase/database";
import { auth, database } from "../../firebase";
import { Professor, AuthContextType } from "../types";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<Professor | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfessorData = async (
    firebaseUser: FirebaseUser
  ): Promise<Professor | null> => {
    try {
      const snap = await get(ref(database, "professors"));
      const raw = snap.val();
      if (!raw) return null;

      const list: any[] = Array.isArray(raw)
        ? raw.filter(Boolean)
        : Object.values(raw || {});

      const prof = list.find((p) => p?.email === firebaseUser.email);
      if (!prof) return null;

      return {
        id: String(prof.id),
        email: prof.email,
        name: prof.name,
        department: "General",
        employeeId: String(prof.id),
      };
    } catch (e) {
      console.error("Error fetching professor data:", e);
      return null;
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      setLoading(true);
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const professorData = await fetchProfessorData(userCredential.user);
      setUser(professorData);
    } catch (error) {
      console.error("Sign in error:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
      setUser(null);
    } catch (error) {
      console.error("Sign out error:", error);
      throw error;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const professorData = await fetchProfessorData(firebaseUser);
        setUser(professorData);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value: AuthContextType = {
    user,
    loading,
    signIn,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
