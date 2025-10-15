import React, { createContext, useContext, useState } from "react";
import {
  ref,
  get,
  query,
  orderByChild,
  equalTo,
  DataSnapshot,
} from "firebase/database";
import { database } from "../../firebase";
import { Professor, AuthContextType } from "../types";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

/** Normalize professor row into your app model */
function toProfessor(p: any): Professor {
  return {
    id: String(p.id ?? p.professorId ?? p.uid ?? ""),
    email: String(p.email ?? ""),
    name: String(p.name ?? ""),
    department: String(p.department ?? "General"),
    employeeId: String(p.employeeId ?? p.id ?? ""),
    username: p.username ? String(p.username) : undefined,
  } as Professor;
}

/** Query /professors by exact username */
async function getProfessorRowByUsername(username: string): Promise<any | null> {
  const uname = String(username || "").trim();
  if (!uname) return null;

  const qRef = query(
    ref(database, "professors"),
    orderByChild("username"),
    equalTo(uname)
  );
  const snap: DataSnapshot = await get(qRef);
  if (!snap.exists()) return null;

  const obj = snap.val();
  const firstKey = Object.keys(obj)[0];
  return obj[firstKey] ?? null;
}

/** Query /professors by exact email (lowercased) */
async function getProfessorRowByEmail(email: string): Promise<any | null> {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return null;

  const qRef = query(
    ref(database, "professors"),
    orderByChild("email"),
    equalTo(e)
  );
  const snap: DataSnapshot = await get(qRef);
  if (!snap.exists()) return null;

  const obj = snap.val();
  const firstKey = Object.keys(obj)[0];
  return obj[firstKey] ?? null;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<Professor | null>(null);
  const [loading, setLoading] = useState(false);

  /**
   * Sign in using ONLY the professors table
   * - identifier: username OR email
   * - password: compared to professors/{id}.password
   */
  const signIn = async (identifier: string, password: string) => {
    setLoading(true);
    try {
      const idTrim = String(identifier || "").trim();
      const pass = String(password || "");

      if (!idTrim || !pass) {
        throw new Error("Please enter your username/email and password.");
      }

      // Decide how to find the row
      let row: any | null = null;
      if (idTrim.includes("@")) {
        row = await getProfessorRowByEmail(idTrim);
      } else {
        row = await getProfessorRowByUsername(idTrim);
      }

      if (!row) throw new Error("Account not found.");

      // Compare password (plaintext for now)
      if (String(row.password ?? "") !== pass) {
        throw new Error("Invalid username/email or password.");
      }

      const prof = toProfessor(row);
      setUser(prof);
      return prof;
    } catch (err) {
      console.error("Sign in error:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setUser(null);
  };

  const value: AuthContextType = { user, loading, signIn, signOut };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
