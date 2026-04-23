import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { useExpenses } from "@/lib/expense-context";
import {
  CATEGORIES,
  CategoryId,
  PAYMENT_METHODS,
  PaymentMethod,
} from "@/lib/expense-types";
import { useColors } from "@/hooks/use-colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

export default function EditExpenseScreen() {
  const colors = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getExpenseById, updateExpense } = useExpenses();

  const expense = getExpenseById(id ?? "");

  const [amount, setAmount] = useState(expense?.amount.toString() ?? "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>(
    expense?.categoryId ?? "other"
  );
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod>(
    expense?.paymentMethod ?? "cash"
  );
  const [date, setDate] = useState(
    expense?.date ?? new Date().toISOString().split("T")[0]
  );
  const [receiptImage, setReceiptImage] = useState<string | null>(
    expense?.receiptImageUrl ?? null
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!expense) {
      Alert.alert("Error", "No se encontró el gasto.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    }
  }, [expense]);

  const handleChangeImage = async () => {
    if (Platform.OS === "web") {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled) setReceiptImage(result.assets[0].uri);
      return;
    }
    Alert.alert("Cambiar recibo", "¿Cómo deseas agregar el recibo?", [
      {
        text: "Tomar foto",
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== "granted") return;
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: "images",
            allowsEditing: true,
            quality: 0.8,
          });
          if (!result.canceled) setReceiptImage(result.assets[0].uri);
        },
      },
      {
        text: "Elegir de galería",
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: "images",
            allowsEditing: true,
            quality: 0.8,
          });
          if (!result.canceled) setReceiptImage(result.assets[0].uri);
        },
      },
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  const handleSave = async () => {
    const amountNum = parseFloat(amount.replace(",", "."));
    if (!amount || isNaN(amountNum) || amountNum <= 0) {
      Alert.alert("Error", "Por favor ingresa un monto válido.");
      return;
    }
    if (!id) return;

    setIsSaving(true);
    try {
      await updateExpense(id, {
        amount: amountNum,
        description: description.trim() ||
          CATEGORIES.find((c) => c.id === selectedCategory)?.name || "Gasto",
        categoryId: selectedCategory,
        date,
        paymentMethod: selectedPayment,
        receiptImageUrl: receiptImage ?? undefined,
      });
      router.back();
    } catch {
      Alert.alert("Error", "No se pudo guardar los cambios.");
    } finally {
      setIsSaving(false);
    }
  };

  const styles = StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    backButton: {
      padding: 4,
      marginRight: 8,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.foreground,
      flex: 1,
    },
    section: {
      paddingHorizontal: 16,
      marginBottom: 20,
    },
    label: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.muted,
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    amountInput: {
      fontSize: 40,
      fontWeight: "800",
      color: colors.foreground,
      textAlign: "center",
      paddingVertical: 16,
      borderBottomWidth: 2,
      borderBottomColor: colors.primary,
    },
    textInput: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.foreground,
      borderWidth: 1,
      borderColor: colors.border,
    },
    categoryChip: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      marginRight: 8,
      marginBottom: 8,
      borderWidth: 1.5,
    },
    categoryChipText: {
      fontSize: 12,
      fontWeight: "600",
      marginLeft: 4,
    },
    paymentButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1.5,
      gap: 6,
    },
    paymentButtonText: {
      fontSize: 13,
      fontWeight: "700",
    },
    receiptPreview: {
      width: "100%",
      height: 160,
      borderRadius: 12,
      resizeMode: "cover",
    },
    changeImageButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingVertical: 12,
      borderWidth: 1.5,
      borderColor: colors.primary,
      borderStyle: "dashed",
      gap: 8,
      marginTop: 8,
    },
    changeImageText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.primary,
    },
    saveButton: {
      marginHorizontal: 16,
      marginBottom: 24,
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
    },
    saveButtonText: {
      fontSize: 16,
      fontWeight: "700",
      color: "#FFFFFF",
    },
  });

  if (!expense) return null;

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <IconSymbol name="chevron.left" size={24} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Editar Gasto</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Amount */}
        <View style={styles.section}>
          <Text style={styles.label}>Monto</Text>
          <TextInput
            style={styles.amountInput}
            value={amount}
            onChangeText={setAmount}
            placeholder="$0.00"
            placeholderTextColor={colors.border}
            keyboardType="decimal-pad"
            returnKeyType="done"
          />
        </View>

        {/* Payment Method */}
        <View style={styles.section}>
          <Text style={styles.label}>Método de pago</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {PAYMENT_METHODS.map((pm) => {
              const isSelected = selectedPayment === pm.id;
              return (
                <TouchableOpacity
                  key={pm.id}
                  style={[
                    styles.paymentButton,
                    {
                      backgroundColor: isSelected ? pm.color + "20" : colors.surface,
                      borderColor: isSelected ? pm.color : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedPayment(pm.id)}
                  activeOpacity={0.7}
                >
                  <MaterialIcons
                    name={pm.icon as any}
                    size={18}
                    color={isSelected ? pm.color : colors.muted}
                  />
                  <Text
                    style={[
                      styles.paymentButtonText,
                      { color: isSelected ? pm.color : colors.muted },
                    ]}
                    numberOfLines={1}
                  >
                    {pm.id === "cash" ? "Efectivo" : pm.id === "credit" ? "Crédito" : "Débito"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Receipt Image */}
        <View style={styles.section}>
          <Text style={styles.label}>Recibo</Text>
          {receiptImage ? (
            <View>
              <Image source={{ uri: receiptImage }} style={styles.receiptPreview} />
              <TouchableOpacity
                style={styles.changeImageButton}
                onPress={handleChangeImage}
                activeOpacity={0.7}
              >
                <IconSymbol name="camera.fill" size={16} color={colors.primary} />
                <Text style={styles.changeImageText}>Cambiar recibo</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.changeImageButton}
              onPress={handleChangeImage}
              activeOpacity={0.7}
            >
              <IconSymbol name="camera.fill" size={18} color={colors.primary} />
              <Text style={styles.changeImageText}>Agregar recibo</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.label}>Descripción</Text>
          <TextInput
            style={styles.textInput}
            value={description}
            onChangeText={setDescription}
            placeholder="¿En qué gastaste?"
            placeholderTextColor={colors.muted}
            returnKeyType="done"
          />
        </View>

        {/* Category */}
        <View style={styles.section}>
          <Text style={styles.label}>Categoría</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: isSelected ? cat.color + "22" : colors.surface,
                      borderColor: isSelected ? cat.color : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedCategory(cat.id)}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontSize: 16 }}>{getCategoryEmoji(cat.id)}</Text>
                  <Text
                    style={[
                      styles.categoryChipText,
                      { color: isSelected ? cat.color : colors.muted },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Date */}
        <View style={styles.section}>
          <Text style={styles.label}>Fecha</Text>
          <TextInput
            style={styles.textInput}
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.muted}
            returnKeyType="done"
          />
        </View>
      </ScrollView>

      {/* Save Button */}
      <TouchableOpacity
        style={[styles.saveButton, isSaving && { opacity: 0.6 }]}
        onPress={handleSave}
        disabled={isSaving}
        activeOpacity={0.8}
      >
        {isSaving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.saveButtonText}>Guardar Cambios</Text>
        )}
      </TouchableOpacity>
    </ScreenContainer>
  );
}

function getCategoryEmoji(id: CategoryId): string {
  const map: Record<CategoryId, string> = {
    food: "🍔",
    transport: "🚗",
    home: "🏠",
    health: "💊",
    entertainment: "🎬",
    shopping: "🛍️",
    education: "📚",
    work: "💼",
    travel: "✈️",
    other: "📦",
  };
  return map[id] ?? "📦";
}
