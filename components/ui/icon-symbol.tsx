// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<SymbolViewProps["name"], ComponentProps<typeof MaterialIcons>["name"]>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  // Navigation
  "house.fill": "home",
  "chart.bar.fill": "bar-chart",
  "list.bullet": "list",
  "plus.circle.fill": "add-circle",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "xmark": "close",
  "xmark.circle.fill": "cancel",
  // Expense categories
  "fork.knife": "restaurant",
  "car.fill": "directions-car",
  "house": "home",
  "cross.fill": "local-hospital",
  "film": "movie",
  "bag.fill": "shopping-bag",
  "book.fill": "school",
  "briefcase.fill": "work",
  "airplane": "flight",
  "square.grid.2x2.fill": "category",
  // Actions
  "camera.fill": "camera-alt",
  "photo.fill": "photo-library",
  "trash.fill": "delete",
  "pencil": "edit",
  "square.and.arrow.up": "share",
  "doc.text.fill": "description",
  "calendar": "calendar-today",
  "magnifyingglass": "search",
  "arrow.down.doc.fill": "download",
  "checkmark.circle.fill": "check-circle",
  "exclamationmark.circle.fill": "error",
  "info.circle.fill": "info",
  // Charts
  "chart.pie.fill": "pie-chart",
  "waveform.path": "show-chart",
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
