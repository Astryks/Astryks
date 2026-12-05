import { Tabs } from "expo-router";
import { Text, useWindowDimensions } from "react-native";
import { colors } from "@/lib/styles";
import { usePushNotifications } from "@/lib/usePushNotifications";

export default function TabsLayout() {
  usePushNotifications();
  // iPad: keep screens at a comfortable reading width, centred, instead of stretching edge to edge.
  const { width } = useWindowDimensions();
  const tablet = width >= 700;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: tablet ? { width: "100%", maxWidth: 760, alignSelf: "center", backgroundColor: colors.paper } : { backgroundColor: colors.paper },
        tabBarActiveTintColor: "#E85D5D",
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: "Home", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>⌂</Text> }}
      />
      <Tabs.Screen
        name="learn"
        options={{ title: "Learn", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>◈</Text> }}
      />
      <Tabs.Screen
        name="messages"
        options={{ title: "Messages", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>✉</Text> }}
      />
      <Tabs.Screen
        name="me"
        options={{ title: "Me", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>○</Text> }}
      />
    </Tabs>
  );
}
