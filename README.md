# Lokasi Realtime

Aplikasi berbagi lokasi secara realtime di atas peta. Setiap pengguna dapat melihat posisi pengguna lain bergerak secara langsung tanpa perlu memuat ulang halaman.

## Ikhtisar

Aplikasi memungkinkan beberapa pengguna membagikan posisi GPS mereka secara bersamaan. Data lokasi dikirim ke Firebase Realtime Database di cloud, sehingga antar-pengguna **tidak perlu berada di jaringan yang sama** — cukup terhubung ke internet. Setiap perubahan posisi langsung tersinkronisasi ke seluruh perangkat yang sedang aktif.

Masalah yang diselesaikan: menampilkan keberadaan banyak pengguna pada satu peta bersama secara langsung (live tracking sederhana), tanpa proses login yang rumit dan tanpa biaya API peta berbayar.

## Fitur Utama

- **Berbagi lokasi realtime** — posisi GPS pengguna dikirim ke server saat berpindah.
- **Tombol Start / Stop Sharing** — pengguna mengaktifkan atau menghentikan berbagi lokasi secara manual; saat dihentikan, marker langsung hilang dari perangkat lain.
- **Melihat pengguna lain di peta** — semua pengguna aktif ditampilkan sebagai marker berwarna (biru = diri sendiri, merah = pengguna lain).
- **Pembaruan otomatis tanpa reload** — marker bergerak secara langsung mengikuti perubahan posisi.
- **Panel Daftar Pengguna** — daftar semua pengguna aktif yang selalu terlihat, lengkap dengan nama, status, dan waktu pembaruan.
- **Status online/offline** — indikator hijau (online) atau abu-abu (offline), dihitung dari waktu pembaruan terakhir (ambang 15 detik).
- **Waktu pembaruan terakhir** — menampilkan jam pembaruan posisi (mis. “Diperbarui 14:35”) pada kartu status dan daftar pengguna.
- **Presence otomatis** — marker pengguna hilang saat aplikasi ditutup atau koneksi terputus.
- **Peta gratis tanpa API key** — memakai tile peta Carto/OpenStreetMap, tanpa billing Google Maps.
- **Penanganan izin lokasi** — menampilkan pesan ketika izin lokasi ditolak.
- **Indikator jumlah pengguna online** dan tombol pemusatan ke posisi sendiri.

## Teknologi

- **Expo SDK 54** (React Native, managed workflow)
- **Expo Router 6** — navigasi berbasis file
- **TypeScript**
- **expo-location** — akses GPS (`watchPositionAsync`)
- **react-native-maps** — komponen peta dan marker
- **Firebase Realtime Database** — sinkronisasi data lokasi realtime
- **Carto / OpenStreetMap tiles** — peta dasar gratis via `UrlTile`

## Struktur Proyek

```text
aplikasi-komputasi-bergerak/
├── app/                  # Layar aplikasi (Expo Router)
│   ├── _layout.tsx       # Konfigurasi navigasi Stack
│   ├── index.tsx         # Layar masuk (input nama pengguna)
│   └── map.tsx           # Layar peta + logika lokasi realtime
├── lib/
│   ├── firebase.ts       # Inisialisasi Firebase & Realtime Database
│   └── realtime.ts       # Helper baca/tulis lokasi ke Realtime Database
├── assets/               # Ikon dan splash screen
├── app.json              # Konfigurasi Expo (nama, plugin, izin)
├── package.json          # Dependensi dan skrip
└── tsconfig.json         # Konfigurasi TypeScript
```

## Prasyarat

- **Node.js** (disarankan versi LTS terbaru)
- **Aplikasi Expo Go** di HP (Android/iOS) untuk menjalankan aplikasi
- Akun **Firebase** dengan Realtime Database aktif

## Instalasi

1. Masuk ke direktori proyek:

   ```bash
   cd aplikasi-komputasi-bergerak
   ```

2. Pasang dependensi:

   ```bash
   npm install
   ```

## Konfigurasi Firebase

Konfigurasi Firebase dibaca dari file `.env` (tidak disertakan di repo). Salin `.env.example` menjadi `.env`, lalu isi dengan kredensial project Firebase Anda:

```bash
cp .env.example .env
```

```env
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_DATABASE_URL=https://<project-id>-default-rtdb.<region>.firebasedatabase.app
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
```

Nilai dapat diambil dari Firebase Console > **Project settings** > **Your apps** (Web app).

Catatan:

- `EXPO_PUBLIC_FIREBASE_DATABASE_URL` **wajib** diisi agar Realtime Database berfungsi.
- Aktifkan **Realtime Database** di Firebase Console (mode uji cukup untuk demo).
- Variabel berprefiks `EXPO_PUBLIC_` otomatis dibaca oleh Expo dan dibaca di [lib/firebase.ts](lib/firebase.ts).
- Setelah mengubah `.env`, jalankan ulang server dengan `npx expo start --clear`.
- Contoh aturan keamanan tersedia di [database.rules.json](database.rules.json). Salin isinya ke tab **Rules** pada Realtime Database agar penulisan hanya diperbolehkan pada node `locations` dengan struktur yang valid.

## Menjalankan Aplikasi

Jalankan development server:

```bash
npx expo start
```

Lalu pindai QR code menggunakan aplikasi **Expo Go** pada HP. Pastikan HP dan komputer berada pada jaringan WiFi yang sama.

### Demo lintas jaringan

Jika perangkat berada di jaringan berbeda, gunakan mode tunnel:

```bash
npx expo start --tunnel
```

> Data lokasi tetap tersinkronisasi lintas jaringan karena menggunakan Firebase cloud. Mode tunnel hanya diperlukan agar Expo Go dapat memuat kode aplikasi dari komputer.

## Cara Penggunaan

1. Buka aplikasi dan masukkan nama pengguna, lalu tekan **Masuk ke Peta**.
2. Berikan izin akses lokasi ketika diminta.
3. Tekan tombol **Mulai Berbagi Lokasi** untuk mengirim posisi Anda ke peta. Posisi Anda muncul sebagai marker biru, pengguna lain sebagai marker merah.
4. Ketika Anda atau pengguna lain berpindah, marker akan bergerak otomatis secara realtime. Panel **Daftar Pengguna** menampilkan nama, status online/offline (hijau/abu-abu), dan waktu pembaruan terakhir tiap pengguna. Nama juga muncul saat marker ditekan.
5. Tekan **Stop Berbagi Lokasi** untuk berhenti; marker Anda akan hilang dari perangkat lain.

Untuk menguji fitur realtime, jalankan aplikasi di **dua perangkat berbeda** dengan nama berbeda, aktifkan berbagi lokasi di keduanya, lalu gerakkan salah satu perangkat.

## Arsitektur / Alur Data

```text
[HP Pengguna]
   │  watchPositionAsync (GPS)
   ▼
publishLocation() ──► Firebase Realtime Database  (/locations/{userId})
                              │
                              │  onValue (listener realtime)
                              ▼
                   subscribeLocations() ──► render Marker di MapView
```

1. Pengguna masuk → mendapat `userId` unik → meminta izin lokasi.
2. Setelah menekan **Mulai Berbagi Lokasi**, `watchPositionAsync` memantau GPS; tiap perubahan menulis `{ name, lat, lng, updatedAt }` ke `/locations/{userId}`.
3. `onValue` mendengarkan seluruh node `/locations` dan memperbarui marker secara otomatis. Status online/offline dihitung dari selisih waktu `updatedAt`.
4. `onDisconnect().remove()` menghapus data pengguna saat keluar/terputus (presence). Menekan **Stop Berbagi Lokasi** juga menghapus data pengguna.

## Struktur Data (Realtime Database)

```json
{
  "locations": {
    "<userId>": {
      "name": "Nama Pengguna",
      "lat": -6.2,
      "lng": 106.816666,
      "updatedAt": 1720000000000
    }
  }
}
```

## Skrip yang Tersedia

| Perintah          | Fungsi                                    |
| ----------------- | ----------------------------------------- |
| `npm start`       | Menjalankan Expo development server       |
| `npm run android` | Menjalankan di emulator/perangkat Android |
| `npm run ios`     | Menjalankan di simulator/perangkat iOS    |
| `npm run web`     | Menjalankan versi web                     |

---

<!-- markdownlint-disable MD033 -->
<div align="center">

Made With ❤️ By [riskyakbar15](https://github.com/riskyakbar15) For Education.

</div>
<!-- markdownlint-enable MD033 -->
