import { getApp, getApps, initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

// Konfigurasi project Firebase (Realtime Database).
const firebaseConfig = {
  apiKey: "AIzaSyAHKo6zO9nZduyLsMLx2bnyRdmosrY_jXw",
  authDomain: "aplikasi-lokasi-realtime.firebaseapp.com",
  databaseURL:
    "https://aplikasi-lokasi-realtime-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "aplikasi-lokasi-realtime",
  storageBucket: "aplikasi-lokasi-realtime.firebasestorage.app",
  messagingSenderId: "431297734872",
  appId: "1:431297734872:web:53882842870b221e4f8fad",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getDatabase(app);
