import { Platform } from "react-native";

// Shared "vintage" look for the Learning Mode / password-lock buttons, modals and lock screens:
// aged parchment, brown ink, brass trim, serif type.
export const vintage = {
  parchment: "#F2E6C9",
  parchmentDark: "#E6D3A8",
  ink: "#4A3420",
  inkSoft: "#7A624A",
  brass: "#A67C37",
  burgundy: "#7A2E2E",
  green: "#3F5E4B",
  error: "#8C2A2A",
};

export const serif = Platform.select({ ios: "Georgia", android: "serif", default: "serif" });
