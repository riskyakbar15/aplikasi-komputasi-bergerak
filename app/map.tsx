import { useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  Region,
  UrlTile,
} from "react-native-maps";
import {
  publishLocation,
  removeLocation,
  subscribeLocations,
  type UserLocation,
} from "@/lib/realtime";

type PermissionState = "checking" | "granted" | "denied";

const FALLBACK_REGION: Region = {
  latitude: -6.2,
  longitude: 106.816666,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

// User dianggap online jika posisinya diperbarui < 15 detik terakhir.
const ONLINE_THRESHOLD_MS = 15000;

function formatTime(ms: number): string {
  const d = new Date(ms);
  const hh = d.getHours().toString().padStart(2, "0");
  const mm = d.getMinutes().toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Marker satu user. Menggunakan tracksViewChanges yang aktif sebentar lalu
 * dimatikan, agar label nama tidak terpotong di Android (snapshot diambil
 * setelah teks selesai di-layout).
 */
function UserMarker({
  user,
  isMe,
  online,
}: {
  user: UserLocation;
  isMe: boolean;
  online: boolean;
}) {
  const color = isMe ? "#0a84ff" : "#ff3b30";
  const name = isMe ? `${user.name} (kamu)` : user.name;
  const statusColor = online ? "#34c759" : "#c7c7cc";
  // Label teks di dalam marker kustom terpotong di Android (bug bitmap New
  // Architecture). Jadi di Android tampilkan pin bulat berwarna tanpa teks —
  // nama tetap terlihat di panel "Daftar Pengguna" dan saat marker ditap.
  // Di iOS label penuh dipertahankan karena tampil normal.
  const label = `${online ? "🟢" : "⚪"} ${name}`;
  const labelWidth = Math.ceil(44 + label.length * 8.5);

  return (
    <Marker
      coordinate={{ latitude: user.lat, longitude: user.lng }}
      title={name}
      description={`${online ? "Online" : "Offline"} • Diperbarui ${formatTime(user.updatedAt)}`}
      anchor={{ x: 0.5, y: Platform.OS === "ios" ? 1 : 0.5 }}
      tracksViewChanges={true}
    >
      {Platform.OS === "ios" ? (
        <View style={styles.markerWrap} collapsable={false}>
          <View
            style={[
              styles.markerLabel,
              { backgroundColor: color, width: labelWidth },
            ]}
          >
            <Text style={styles.markerLabelText} numberOfLines={1}>
              {label}
            </Text>
          </View>
          <View style={[styles.markerPin, { backgroundColor: color }]} />
        </View>
      ) : (
        <View style={styles.androidPin} collapsable={false}>
          <View style={[styles.androidPinRing, { backgroundColor: color }]}>
            <View
              style={[styles.androidPinDot, { backgroundColor: statusColor }]}
            />
          </View>
        </View>
      )}
    </Marker>
  );
}

export default function MapScreen() {
  const params = useLocalSearchParams<{ name?: string; userId?: string }>();
  const name = params.name ?? "Tamu";
  const userId = params.userId ?? "guest";

  const mapRef = useRef<MapView>(null);
  const [permission, setPermission] = useState<PermissionState>("checking");
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [users, setUsers] = useState<UserLocation[]>([]);
  const [sharing, setSharing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Berlangganan posisi semua user dari Realtime Database.
  useEffect(() => {
    const unsubscribe = subscribeLocations(setUsers);
    return unsubscribe;
  }, []);

  // Minta izin lokasi saat layar peta dibuka.
  useEffect(() => {
    let active = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!active) return;
      setPermission(status === "granted" ? "granted" : "denied");
    })();
    return () => {
      active = false;
    };
  }, []);

  // Pantau posisi & kirim ke server hanya saat berbagi lokasi diaktifkan.
  useEffect(() => {
    if (!sharing || permission !== "granted") return;

    let watcher: Location.LocationSubscription | null = null;
    let active = true;

    (async () => {
      watcher = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5,
          timeInterval: 3000,
        },
        (location) => {
          if (!active) return;
          const { latitude, longitude } = location.coords;
          setMyCoords({ lat: latitude, lng: longitude });
          publishLocation({ id: userId, name }, latitude, longitude).catch(
            () => {},
          );
        },
      );
    })();

    return () => {
      active = false;
      watcher?.remove();
      removeLocation(userId).catch(() => {});
    };
  }, [sharing, permission, userId, name]);

  // Perbarui jam internal tiap 5 detik untuk status online & waktu update.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  // Pusatkan peta ke posisi kita saat pertama kali didapat.
  const centeredOnce = useRef(false);
  useEffect(() => {
    if (myCoords && !centeredOnce.current) {
      centeredOnce.current = true;
      recenter();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myCoords]);

  function recenter() {
    if (!myCoords) return;
    mapRef.current?.animateToRegion(
      {
        latitude: myCoords.lat,
        longitude: myCoords.lng,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      500,
    );
  }

  const onlineCount = useMemo(
    () => users.filter((u) => now - u.updatedAt < ONLINE_THRESHOLD_MS).length,
    [users, now],
  );
  const myEntry = useMemo(
    () => users.find((u) => u.id === userId),
    [users, userId],
  );

  if (permission === "checking") {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.muted}>Meminta izin lokasi…</Text>
      </View>
    );
  }

  if (permission === "denied") {
    return (
      <View style={styles.center}>
        <Text selectable style={styles.deniedTitle}>
          Izin lokasi ditolak
        </Text>
        <Text selectable style={styles.muted}>
          Aktifkan izin lokasi di pengaturan perangkat untuk membagikan posisi
          dan melihat peta.
        </Text>
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        mapType="none"
        initialRegion={FALLBACK_REGION}
        showsUserLocation={false}
      >
        {/* Peta dasar Carto (gratis, tanpa API key, mengizinkan pemakaian aplikasi).
            OSM diblokir di Android karena kebijakan tile usage (User-Agent). */}
        <UrlTile
          urlTemplate="https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"
          maximumZ={20}
          flipY={false}
        />

        {users.map((user) => {
          const isMe = user.id === userId;
          const online = now - user.updatedAt < ONLINE_THRESHOLD_MS;
          return (
            <UserMarker key={user.id} user={user} isMe={isMe} online={online} />
          );
        })}
      </MapView>

      <View pointerEvents="box-none" style={styles.overlay}>
        <View pointerEvents="box-none" style={styles.topGroup}>
          <View style={styles.statusCard}>
            <Text style={styles.badgeText}>{onlineCount} user online</Text>
            <Text style={styles.statusSub}>
              {!sharing
                ? "Berbagi lokasi nonaktif"
                : myEntry
                  ? `Berbagi aktif • Diperbarui ${formatTime(myEntry.updatedAt)}`
                  : "Berbagi aktif • menunggu GPS…"}
            </Text>
          </View>

          {users.length > 0 && (
            <View style={styles.legendCard}>
              <Text style={styles.legendTitle}>Daftar Pengguna</Text>
              {users.map((user) => {
                const isMe = user.id === userId;
                const online = now - user.updatedAt < ONLINE_THRESHOLD_MS;
                return (
                  <View key={user.id} style={styles.legendRow}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: isMe ? "#0a84ff" : "#ff3b30" },
                      ]}
                    />
                    <Text style={styles.legendName} numberOfLines={1}>
                      {isMe ? `${user.name} (kamu)` : user.name}
                    </Text>
                    <Text style={styles.legendMeta}>
                      {online ? "🟢" : "⚪"} {formatTime(user.updatedAt)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View pointerEvents="box-none" style={styles.bottomBar}>
          <Pressable style={styles.recenterButton} onPress={recenter}>
            <Text style={styles.recenterText}>Posisiku</Text>
          </Pressable>

          <Pressable
            style={[
              styles.shareButton,
              sharing ? styles.shareButtonStop : styles.shareButtonStart,
            ]}
            onPress={() => setSharing((s) => !s)}
          >
            <Text style={styles.shareButtonText}>
              {sharing ? "Stop Berbagi Lokasi" : "Mulai Berbagi Lokasi"}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  muted: {
    fontSize: 15,
    color: "#6b6b70",
    textAlign: "center",
    lineHeight: 22,
  },
  deniedTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1c1c1e",
  },
  markerWrap: {
    alignItems: "center",
  },
  markerLabel: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  markerLabelText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 12,
    textAlign: "center",
  },
  markerPin: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginTop: 2,
    borderWidth: 2,
    borderColor: "#fff",
  },
  androidPin: {
    alignItems: "center",
    justifyContent: "center",
  },
  androidPinRing: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#fff",
  },
  androidPinDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
  },
  overlay: {
    flex: 1,
    justifyContent: "space-between",
    padding: 16,
  },
  topGroup: {
    gap: 10,
    alignItems: "flex-start",
  },
  statusCard: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(10,132,255,0.95)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderCurve: "continuous",
    gap: 2,
    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
  },
  legendCard: {
    alignSelf: "flex-start",
    width: 240,
    backgroundColor: "rgba(255,255,255,0.96)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderCurve: "continuous",
    gap: 6,
    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
  },
  legendTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6b6b70",
    textTransform: "uppercase",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#1c1c1e",
  },
  legendMeta: {
    fontSize: 12,
    color: "#6b6b70",
    fontVariant: ["tabular-nums"],
  },
  statusSub: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 12,
    fontWeight: "500",
  },
  badgeText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
    fontVariant: ["tabular-nums"],
  },
  recenterButton: {
    alignSelf: "flex-end",
    backgroundColor: "#fff",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    borderCurve: "continuous",
    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
  },
  recenterText: {
    color: "#0a84ff",
    fontWeight: "600",
    fontSize: 15,
  },
  bottomBar: {
    gap: 12,
    alignItems: "stretch",
  },
  shareButton: {
    paddingVertical: 16,
    borderRadius: 16,
    borderCurve: "continuous",
    alignItems: "center",
    boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
  },
  shareButtonStart: {
    backgroundColor: "#34c759",
  },
  shareButtonStop: {
    backgroundColor: "#ff3b30",
  },
  shareButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
