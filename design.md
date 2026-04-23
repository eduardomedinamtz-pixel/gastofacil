# Diseño de la Aplicación: GastoFácil

## Identidad Visual

- **Nombre**: GastoFácil
- **Paleta principal**: Verde oscuro (#1A7A5E), Verde medio (#2ECC71), Dorado (#F0A500)
- **Fondo**: Blanco (#FFFFFF) / Gris muy claro (#F5F7FA)
- **Texto**: Gris oscuro (#1A1A2E), Gris medio (#687076)
- **Superficie de tarjetas**: Blanco puro con sombra suave

## Pantallas

### 1. Home / Resumen (Tab: Inicio)
- **Contenido**:
  - Header con saludo y mes actual
  - Tarjeta grande con total de gastos del mes
  - Mini gráfica de barras de los últimos 7 días
  - Lista de últimas 5 transacciones (con ícono de categoría, nombre, monto, fecha)
  - Botón flotante (+) para agregar gasto
- **Funcionalidad**: Ver resumen rápido, acceder a detalle de transacción

### 2. Agregar Gasto (Modal / Tab: Agregar)
- **Contenido**:
  - Campo de monto (teclado numérico grande)
  - Campo de descripción
  - Selector de categoría (chips horizontales con íconos)
  - Selector de fecha
  - Botón "Escanear Recibo" (abre cámara o galería)
  - Botón "Guardar"
- **Funcionalidad**: Registro manual o asistido por OCR

### 3. Captura de Recibo (Modal)
- **Contenido**:
  - Opciones: Tomar foto / Elegir de galería
  - Vista previa de la imagen
  - Indicador de procesamiento (IA analizando...)
  - Campos pre-llenados editables (monto, descripción, categoría sugerida)
  - Botón "Confirmar y Guardar"
- **Funcionalidad**: OCR con IA para extraer datos del recibo

### 4. Dashboard / Análisis (Tab: Análisis)
- **Contenido**:
  - Selector de vista: "Por Categoría" / "Por Día"
  - Selector de período: Semana / Mes / Año
  - Vista "Por Categoría": Gráfica de donut + lista de categorías con montos y porcentajes
  - Vista "Por Día": Gráfica de barras por día con total
  - Resumen estadístico: promedio diario, mayor gasto, categoría más frecuente
- **Funcionalidad**: Análisis visual de gastos

### 5. Historial (Tab: Historial)
- **Contenido**:
  - Barra de búsqueda
  - Filtros: Por categoría, por fecha, por monto
  - Lista agrupada por fecha (secciones por día)
  - Cada ítem: ícono categoría, descripción, monto, hora, imagen de recibo (si existe)
  - Swipe para eliminar
- **Funcionalidad**: Explorar, buscar y gestionar todos los gastos

### 6. Exportar (dentro de Historial o Ajustes)
- **Contenido**:
  - Selector de período
  - Opciones: Exportar CSV / Compartir resumen
  - Vista previa del reporte
- **Funcionalidad**: Exportar datos para análisis externo

## Flujos Clave

### Flujo 1: Agregar gasto manual
1. Tab "+" → Pantalla Agregar Gasto
2. Ingresar monto → Seleccionar categoría → Añadir descripción → Guardar
3. Regresa a Home con el nuevo gasto visible

### Flujo 2: Escanear recibo
1. Tab "+" → Pantalla Agregar Gasto → Tap "Escanear Recibo"
2. Elegir: Cámara o Galería → Capturar/seleccionar imagen
3. IA procesa el recibo → Campos pre-llenados
4. Usuario confirma/edita → Guardar
5. Regresa a Home con el nuevo gasto

### Flujo 3: Ver análisis
1. Tab "Análisis" → Vista por defecto: Categoría del mes actual
2. Cambiar a "Por Día" → Ver barras por día
3. Cambiar período a "Semana" o "Año"

### Flujo 4: Exportar datos
1. Tab "Historial" → Botón "Exportar"
2. Seleccionar período → Elegir formato (CSV)
3. Compartir archivo

## Categorías Predefinidas
- 🍔 Comida y Bebida
- 🚗 Transporte
- 🏠 Hogar
- 💊 Salud
- 🎬 Entretenimiento
- 🛍️ Compras
- 📚 Educación
- 💼 Trabajo
- ✈️ Viajes
- 📦 Otros
