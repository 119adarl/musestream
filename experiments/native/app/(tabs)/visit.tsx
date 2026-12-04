/**
 * =============================================================================
 * VISIT TAB — Active tour placeholder
 * =============================================================================
 *
 * When no tour is active, shows a prompt to start one.
 * Active tours are displayed full-screen via /visit/[tourId].
 */

import { View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Headphones, ArrowRight } from "lucide-react-native";

export default function VisitTab() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-museum-100 items-center justify-center px-8">
      <View className="bg-museum-200 rounded-full p-6 mb-6">
        <Headphones color="#6B5E52" size={48} />
      </View>
      <Text className="font-serif text-2xl text-museum-800 text-center">
        No Active Tour
      </Text>
      <Text className="font-sans text-museum-500 text-center mt-3 leading-5">
        Pick a museum from the Explore tab to start an audio-guided tour.
      </Text>
      <TouchableOpacity
        onPress={() => router.push("/(tabs)")}
        className="mt-8 bg-accent-dark rounded-2xl px-6 py-4 flex-row items-center"
      >
        <Text className="font-sans font-bold text-white text-base mr-2">
          Find a Museum
        </Text>
        <ArrowRight color="#FFFFFF" size={18} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}
