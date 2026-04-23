# GastoFácil - TODO

## Branding y Configuración
- [x] Generar logo de la aplicación
- [x] Copiar logo a assets (icon, splash, favicon, android)
- [x] Actualizar app.config.ts con nombre y logo URL
- [x] Configurar tema de colores (verde, dorado)

## Estructura Base
- [x] Configurar navegación con 4 tabs (Inicio, Agregar, Análisis, Historial)
- [x] Crear contexto global de gastos con AsyncStorage
- [x] Definir tipos TypeScript para Gasto y Categoría
- [x] Crear constantes de categorías con íconos y colores

## Backend / API
- [x] Crear endpoint tRPC para OCR de recibos con LLM
- [x] Crear endpoint para subir imagen a S3 y procesarla

## Pantalla Home
- [x] Header con saludo y mes actual
- [x] Tarjeta de total del mes
- [x] Mini gráfica de últimos 7 días
- [x] Lista de últimas transacciones
- [x] Botón flotante para agregar gasto

## Pantalla Agregar Gasto
- [x] Campo de monto con teclado numérico
- [x] Selector de categoría con chips
- [x] Campo de descripción
- [x] Selector de fecha
- [x] Botón de escanear recibo
- [x] Lógica de guardar gasto

## Captura y OCR de Recibo
- [x] Integrar expo-image-picker (cámara y galería)
- [x] Subir imagen al servidor
- [x] Llamar LLM para extraer datos del recibo
- [x] Mostrar campos pre-llenados editables
- [x] Confirmar y guardar gasto desde recibo

## Dashboard / Análisis
- [x] Selector de vista (Por Categoría / Por Día)
- [x] Selector de período (Semana / Mes / Año)
- [x] Gráfica de donut por categoría (react-native-svg)
- [x] Gráfica de barras por día
- [x] Estadísticas resumen

## Historial
- [x] Lista agrupada por fecha
- [x] Barra de búsqueda
- [x] Filtros por categoría y fecha
- [x] Swipe para eliminar gasto
- [x] Ver imagen de recibo adjunto

## Exportación
- [x] Exportar a CSV
- [x] Compartir resumen via Share API

## Método de Pago
- [x] Agregar tipo PaymentMethod a expense-types.ts
- [x] Actualizar interfaz Expense con campo paymentMethod
- [x] Actualizar contexto para filtrar/agrupar por método de pago
- [x] Agregar selector de método de pago en pantalla Agregar Gasto
- [x] Mostrar método de pago en Historial
- [x] Agregar filtro por método de pago en Historial
- [x] Mostrar desglose por método de pago en Dashboard
- [x] Actualizar OCR para detectar método de pago del recibo
- [x] Actualizar exportación CSV con columna de método de pago

## Edición de Gastos
- [x] Agregar función updateExpense al contexto
- [x] Crear pantalla de edición con formulario pre-llenado
- [x] Agregar botón de editar en cada ítem del Historial
- [x] Conectar navegación con parámetro de ID del gasto
- [x] Actualizar tests para cubrir updateExpense

## Corrección de Fecha de Operación
- [x] Revisar campo de fecha en formulario de agregar gasto
- [x] Implementar selector de calendario visual en formulario de agregar
- [x] Implementar selector de calendario visual en formulario de editar
- [x] Asegurar que el OCR use la fecha del recibo (no la de hoy) cuando la detecta

## Bug: Zona Horaria en Historial
- [x] Corregir formateo de fecha en historial (new Date("YYYY-MM-DD") interpreta UTC, no local)
- [x] Verificar que el mismo bug no afecte el Dashboard ni la pantalla Home

## Soporte de Múltiples Monedas
- [x] Investigar API de tipo de cambio gratuita (open.er-api.com)
- [x] Agregar endpoint currency.getRate al servidor tRPC
- [x] Agregar campos currency, amountMXN y exchangeRate a la interfaz Expense
- [x] Agregar selector de moneda (MXN/USD) en formulario de agregar gasto
- [x] Agregar selector de moneda en formulario de editar gasto
- [x] Convertir automáticamente USD a MXN al guardar usando tipo de cambio actual
- [x] Mostrar monto original + equivalente MXN en historial
- [x] Mostrar tipo de cambio actual en la app al seleccionar USD
- [x] Usar amountMXN para todos los cálculos de totales y gráficas
- [x] Actualizar exportación CSV con columnas de moneda original y equivalente MXN

## Nueva Categoría: Tecnología
- [x] Agregar "tech" a CategoryId en expense-types.ts
- [x] Agregar categoría Tecnología con ícono y color a CATEGORIES
- [x] Actualizar el servidor OCR para reconocer la categoría "tech"
- [x] Agregar emoji de tecnología en getCategoryEmoji de add.tsx y edit/[id].tsx

## Mejoras al Historial
- [x] Corregir layout de filtros de categorías (segunda línea oculta)
- [x] Agregar selector de período (día/mes/año específico) en el historial
- [x] Navegación con flechas anterior/siguiente para cambiar el período seleccionado
- [x] Mostrar total del período seleccionado en el historial

## Múltiples Gastos por Recibo
- [x] Actualizar endpoint OCR para devolver array de gastos detectados
- [x] Crear pantalla de revisión de múltiples gastos (/review-receipt)
- [x] Permitir editar cada gasto individual (monto, descripción, categoría, método de pago)
- [x] Permitir eliminar ítems no deseados antes de confirmar
- [x] Botón "Guardar todos" que registra todos los gastos confirmados
- [x] Integrar flujo en el formulario de agregar gasto

## Sincronización en la Nube
- [x] Crear esquema de base de datos PostgreSQL para gastos
- [x] Ejecutar migración de base de datos
- [x] Implementar endpoints tRPC: getAll, create, update, delete, bulkCreate
- [x] Actualizar contexto para usar API en la nube cuando autenticado, AsyncStorage cuando no
- [x] Migrar datos locales existentes a la nube al primer inicio (bulkCreate)
- [x] Mantener AsyncStorage como fallback cuando no hay autenticación
- [x] Agregar indicador de sincronización en la pantalla Home
- [x] Agregar botón "Activar nube" con OAuth cuando no está autenticado

## Bug: Sincronización Móvil → Nube
- [x] Diagnosticar por qué los datos locales del móvil no se migran a la nube al hacer login
- [x] Corregir el flujo de migración de AsyncStorage → PostgreSQL (eliminada llave de bloqueo permanente)
- [x] Verificar que la sincronización bidireccional funcione correctamente

## Bug: Botón "Activar Nube" no aparece en móvil
- [x] Revisar cómo se muestra el botón "Activar nube" en index.tsx
- [x] Verificar que el flujo OAuth funcione en Expo Go (deep link callback)
- [x] Corregir el flujo de login en móvil usando openAuthSessionAsync (in-app browser)

## Bug: Datos del móvil no aparecen en la web
- [x] Diagnosticar por qué los gastos del móvil no se sincronizan aunque la sesión esté activa
- [x] Corregir la migración de datos locales a la nube (AuthContext compartido para evitar instancias desincronizadas)
- [x] Verificar que los datos aparezcan en la web después de la corrección
