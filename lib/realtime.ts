import { onDisconnect, onValue, ref, remove, set } from "firebase/database";
import { db } from "./firebase";

export type UserLocation = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  updatedAt: number;
};

/**
 * Tulis posisi user ke Realtime Database dan pasang penghapusan otomatis
 * (onDisconnect) supaya marker hilang ketika user keluar / koneksi putus.
 */
export function publishLocation(
  user: { id: string; name: string },
  lat: number,
  lng: number,
): Promise<void> {
  const userRef = ref(db, `locations/${user.id}`);
  // Saat koneksi terputus, hapus data user ini secara otomatis (presence).
  onDisconnect(userRef).remove();
  return set(userRef, {
    name: user.name,
    lat,
    lng,
    updatedAt: Date.now(),
  });
}

/** Hapus posisi user (dipanggil saat keluar dari layar peta). */
export function removeLocation(userId: string): Promise<void> {
  return remove(ref(db, `locations/${userId}`));
}

/**
 * Berlangganan perubahan seluruh posisi user secara realtime.
 * Mengembalikan fungsi unsubscribe.
 */
export function subscribeLocations(
  callback: (users: UserLocation[]) => void,
): () => void {
  const locationsRef = ref(db, "locations");
  return onValue(locationsRef, (snapshot) => {
    const value = (snapshot.val() ?? {}) as Record<
      string,
      Omit<UserLocation, "id">
    >;
    const users = Object.entries(value).map(([id, data]) => ({
      id,
      ...data,
    }));
    callback(users);
  });
}
