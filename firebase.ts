import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

// Firebase configuration
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB1NGawsW6KXWqIxoaNEGgMoD57lSOi7js",
  authDomain: "spcc-database.firebaseapp.com",
  databaseURL: "https://spcc-database-default-rtdb.firebaseio.com",
  projectId: "spcc-database",
  storageBucket: "spcc-database.firebasestorage.app",
  messagingSenderId: "647092512636",
  appId: "1:647092512636:web:b18b759d6df8cee7e166f9",
  measurementId: "G-3RLR365KK7",
};

// Initialize Firebase app
export const app = initializeApp(FIREBASE_CONFIG);

// Initialize Realtime Database
export const database = getDatabase(app);

// Initialize Auth (persistence is handled automatically in React Native)
export const auth = getAuth(app);

// Export Firebase services for use throughout the app
export const firebaseServices = {
  app,
  auth,
  database,
} as const;
