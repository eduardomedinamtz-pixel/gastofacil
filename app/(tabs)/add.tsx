import React, { useState } from "react";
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
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { useExpenses } from "@/lib/expense-context";
import { CATEGORIES, CategoryId, PAYMENT_METHODS, PaymentMethod } from "@/lib/expense-types";
import { useColors } from "@/hooks/use-colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { trpc } from "@/lib/trpc";

export default function AddExpenseScreen() {
  const colors = useColors();
  const router = useRouter();
  const { addExpense } = useExpenses();

  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("other");
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod>("cash");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const processReceiptMutation = trpc.expenses.processReceipt.useMutation();

  const handleScanReceipt = async (useCamera: boolean) => {
    try {
      let result: ImagePicker.ImagePickerResult;

      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permiso requerido", "Necesitamos acceso a la cámara para escanear recibos.");
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: "images",
          allowsEditing: true,
          quality: 0.8,
          base64: true,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: "images",
          allowsEditing: true,
          quality: 0.8,
          base64: true,
        });
      }

      if (result.canceled) return;

      const asset = result.assets[0];
      setReceiptImage(asset.uri);
      setIsProcessing(true);

      try {
        const base64 = asset.base64;
        if (!base64) {
          Alert.alert("Error", "No se pudo leer la imagen.");
          setIsProcessing(false);
          return;
        }

        const ocrResult = await processReceiptMutation.mutateAsync({
          imageBase64: base64,
          mimeType: "image/jpeg",
        });

        if (ocrResult.amount) setAmount(ocrResult.amount.toString());
        if (ocrResult.description) setDescription(ocrResult.description);
        if (ocrResult.categoryId) setSelectedCategory(ocrResult.categoryId as CategoryId);
        if (ocrResult.date) setDate(ocrResult.date);
        if ((ocrResult as any).paymentMethod) setSelectedPayment((ocrResult as any).paymentMethod as PaymentMethod);

        Alert.alert(
          "¡Recibo procesado!",
          "Hemos extraído los datos del recibo. Por favor verifica y ajusta si es necesario.",
          [{ text: "OK" }]
        );
      } catch {
        Alert.alert("Error al procesar", "No pudimos extraer los datos automáticamente. Por favor ingresa los datos manualmente.");
      } finally {
        setIsProcessing(false);
      }
    } catch {
      Alert.alert("Error", "No se pudo acceder a la cámara o galería.");
    }
  };

  const showImageOptions = () => {
    if (Platform.OS === "web") {
      handleScanReceipt(false);
      return;
    }
    Alert.alert("Escanear Recibo", "¿Cómo deseas agregar el recibo?", [
      { text: "Tomar foto", onPress: () => handleScanReceipt(true) },
      { text: "Elegir de galería", onPress: () => handleScanReceipt(false) },
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  const handleSave = async () => {
    const amountNum = parseFloat(amount.replace(",", "."));
    if (!amount || isNaN(amountNum) || amountNum <= 0) {
      Alert.alert("Error", "Por favor ingresa un monto válido.");
      return;
    }

    setIsSaving(true);
    try {
      await addExpense({
        amount: amountNum,
        description: description.trim() || CATEGORIES.find((c) => c.id === selectedCategory)?.name || "Gasto",
        categoryId: selectedCategory,
        date,
        paymentMethod: selectedPayment,
        receiptImageUrl: receiptImage ?? undefined,
      });
      setAmount("");
      setDescription("");
      setSelectedCategory("other");
      setSelectedPayment("cash");
      setDate(new Date().toISOString().split("T")[0]);
      setReceiptImage(null);
      router.replace("/(tabs)");
    } catch {
      Alert.alert("Error", "No se pudo guardar el gasto.");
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
    headerTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.foreground,
      flex: 1,
      textAlign: "center",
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
    scanButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingVertical: 14,
      borderWidth: 1.5,
      borderColor: colors.primary,
      borderStyle: "dashed",
      gap: 8,
    },
    scanButtonText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.primary,
    },
    receiptPreview: {
      width: "100%",
      height: 160,
      borderRadius: 12,
      resizeMode: "cover",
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
    processingOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
    },
    processingText: {
      color: "#FFFFFF",
      fontSize: 13,
      marginTop: 8,
      fontWeight: "600",
    },
  });

  return (
    <ScreenContainer containerClassName="bg-background">
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Nuevo Gasto</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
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

        {/* Scan Receipt */}
        <View style={styles.section}>
          <Text style={styles.label}>Recibo</Text>
          {receiptImage ? (
            <View>
              <Image source={{ uri: receiptImage }} style={styles.receiptPreview} />
              {isProcessing && (
                <View style={styles.processingOverlay}>
                  <ActivityIndicator size="large" color="#FFFFFF" />
                  <Text style={styles.processingText}>Analizando recibo...</Text>
                </View>
              )}
              <TouchableOpacity
                style={[styles.scanButton, { marginTop: 8 }]}
                onPress={showImageOptions}
                activeOpacity={0.7}
              >
                <IconSymbol name="camera.fill" size={18} color={colors.primary} />
                <Text style={styles.scanButtonText}>Cambiar recibo</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.scanButton} onPress={showImageOptions} activeOpacity={0.7}>
              <IconSymbol name="camera.fill" size={20} color={colors.primary} />
              <Text style={styles.scanButtonText}>Escanear Recibo con IA</Text>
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
        style={[styles.saveButton, (isSaving || isProcessing) && { opacity: 0.6 }]}
        onPress={handleSave}
        disabled={isSaving || isProcessing}
        activeOpacity={0.8}
      >
        {isSaving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.saveButtonText}>Guardar Gasto</Text>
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
