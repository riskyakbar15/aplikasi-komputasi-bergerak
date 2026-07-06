import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

function generateUserId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const [name, setName] = useState("");

  const trimmed = name.trim();
  const canSubmit = trimmed.length > 0;

  function handleEnter() {
    if (!canSubmit) return;
    router.push({
      pathname: "/map",
      params: { name: trimmed, userId: generateUserId() },
    });
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 20, gap: 20 }}
    >
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 17, lineHeight: 24, color: "#3c3c43" }}>
          Bagikan posisimu secara realtime dan lihat lokasi peserta lain di
          peta. Masukkan nama untuk mulai.
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 15, fontWeight: "600", color: "#3c3c43" }}>
          Nama tampilan
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Contoh: Budi"
          autoCapitalize="words"
          returnKeyType="go"
          onSubmitEditing={handleEnter}
          style={{
            borderWidth: 1,
            borderColor: "#d1d1d6",
            borderRadius: 12,
            borderCurve: "continuous",
            paddingHorizontal: 16,
            paddingVertical: 14,
            fontSize: 17,
            backgroundColor: "#fff",
          }}
        />
      </View>

      <Pressable
        onPress={handleEnter}
        disabled={!canSubmit}
        style={{
          backgroundColor: canSubmit ? "#0a84ff" : "#a9cdf6",
          paddingVertical: 16,
          borderRadius: 14,
          borderCurve: "continuous",
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#fff", fontSize: 17, fontWeight: "600" }}>
          Masuk ke Peta
        </Text>
      </Pressable>

      <Link href="/map?name=Tamu&userId=guest" style={{ textAlign: "center" }}>
        <Text style={{ color: "#0a84ff", fontSize: 15 }}>
          Lewati (masuk sebagai Tamu)
        </Text>
      </Link>
    </ScrollView>
  );
}
