import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Alert, ActivityIndicator, Keyboard, Image, TextInput, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../api/supabase';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import { useGroup } from '../../context/GroupContext';
import { shoppingService } from '../../services/shoppingService';
import { Compra, ProductoCompra } from '../../types/database.types';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { TotalBanner } from '../../components/common/TotalBanner';
import { ProductItemRow } from '../../components/items/ProductItemRow';
import { InvitationsModal } from '../../components/common/InvitationsModal';
import { uploadInvoice } from '../../api/storage';
import { formatUSD, formatBs } from '../../utils/formatters';

export const ActiveListScreen: React.FC = () => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { logout, user } = useAuth();
  const { group } = useGroup();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [activePurchase, setActivePurchase] = useState<Compra | null>(null);
  const [products, setProducts] = useState<ProductoCompra[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredProducts = products.filter((p) =>
    p.nombre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Formularios de Creación (Paso 1)
  const [listTitle, setListTitle] = useState('');
  const [listLugar, setListLugar] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newProdQty, setNewProdQty] = useState('1');

  // Valores de Carrito (Paso 2)
  const [tasaBcvInput, setTasaBcvInput] = useState('45.00'); // Tasa base inicial
  const [tasaBcv, setTasaBcv] = useState(45.00);

  // Valores de Cierre (Paso 3)
  const [invoiceImageUri, setInvoiceImageUri] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  const [isInvitationsVisible, setIsInvitationsVisible] = useState(false);
  const [isKeyboardActive, setIsKeyboardActive] = useState(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
      setIsKeyboardActive(true);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setIsKeyboardActive(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  // Cargar datos de la compra activa del grupo familiar
  const loadActivePurchase = async (showLoadingSpinner = true) => {
    if (!group) return;
    if (showLoadingSpinner) setIsLoading(true);
    try {
      const purchase = await shoppingService.getActivePurchase(group.id);
      setActivePurchase(purchase);
      if (purchase) {
        const prodList = await shoppingService.getPurchaseProducts(purchase.id);
        setProducts(prodList);
        if (purchase.tasa_bcv_dia) {
          setTasaBcv(purchase.tasa_bcv_dia);
          setTasaBcvInput(purchase.tasa_bcv_dia.toString());
        }
      } else {
        setProducts([]);
        // Volver al Paso 1 si no hay compra activa
        setCurrentStep(1);
      }
    } catch (error) {
      console.error('Error al cargar la lista activa:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadActivePurchase(false);
    setIsRefreshing(false);
  };

  useEffect(() => {
    if (isFocused && group) {
      loadActivePurchase();
    }
  }, [isFocused, group]);

  // Suscribirse a Supabase Realtime para cambios en tiempo real
  useEffect(() => {
    if (!group) return;

    // 1. Suscripción a la tabla 'compras' del grupo familiar
    const comprasChannel = supabase
      .channel(`group-compras-${group.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'compras',
          filter: `grupo_id=eq.${group.id}`,
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const newCompra = payload.new as Compra;
            if (newCompra.estado === 'pendiente') {
              setActivePurchase(newCompra);
              setProducts([]);
              setCurrentStep(1);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedCompra = payload.new as Compra;
            // Si la compra que se actualizó es la que tenemos activa
            if (activePurchase && updatedCompra.id === activePurchase.id) {
              if (updatedCompra.estado === 'completada' || updatedCompra.estado === 'cancelada') {
                setActivePurchase(null);
                setProducts([]);
                setCurrentStep(1);
              } else {
                setActivePurchase(updatedCompra);
                if (updatedCompra.tasa_bcv_dia && updatedCompra.tasa_bcv_dia !== tasaBcv) {
                  setTasaBcv(updatedCompra.tasa_bcv_dia);
                  setTasaBcvInput(updatedCompra.tasa_bcv_dia.toString());
                }
              }
            } else if (!activePurchase && updatedCompra.estado === 'pendiente') {
              // Si no teníamos compra y otra persona abrió una
              setActivePurchase(updatedCompra);
              const prods = await shoppingService.getPurchaseProducts(updatedCompra.id);
              setProducts(prods);
              setCurrentStep(1);
            }
          }
        }
      )
      .subscribe();

    return () => {
      comprasChannel.unsubscribe();
    };
  }, [group, activePurchase?.id, tasaBcv]);

  useEffect(() => {
    if (!activePurchase) return;

    // 2. Suscripción a la tabla 'productos_compra' de la compra activa
    const productosChannel = supabase
      .channel(`compra-productos-${activePurchase.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'productos_compra',
          filter: `compra_id=eq.${activePurchase.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newProd = payload.new as ProductoCompra;
            setProducts((prev) => {
              if (prev.some((p) => p.id === newProd.id)) return prev;
              return [...prev, newProd];
            });
          } else if (payload.eventType === 'UPDATE') {
            const updatedProd = payload.new as ProductoCompra;
            setProducts((prev) =>
              prev.map((p) => (p.id === updatedProd.id ? updatedProd : p))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedProd = payload.old as { id: string };
            setProducts((prev) => prev.filter((p) => p.id !== deletedProd.id));
          }
        }
      )
      .subscribe();

    return () => {
      productosChannel.unsubscribe();
    };
  }, [activePurchase?.id]);

  // Manejar el cambio de la Tasa BCV en el Paso 2
  const handleTasaChange = async (text: string) => {
    const sanitized = text.replace(',', '.');
    if (/^\d*\.?\d*$/.test(sanitized)) {
      setTasaBcvInput(sanitized);
      const parsed = parseFloat(sanitized);
      const newTasa = isNaN(parsed) ? 0 : parsed;
      setTasaBcv(newTasa);

      // Guardar en la base de datos en tiempo real para que otros lo vean
      if (activePurchase && newTasa > 0) {
        try {
          await shoppingService.updatePurchaseTasa(activePurchase.id, newTasa);
        } catch (error) {
          console.error('Error al actualizar tasa en DB:', error);
        }
      }
    }
  };

  // Paso 1: Crear la lista de compras
  const handleCreateList = async () => {
    if (!group || !user) return;
    if (!listTitle.trim() || !listLugar.trim()) {
      Alert.alert('Campos requeridos', 'Por favor ingresa un título y el lugar de compra.');
      return;
    }
    setIsLoading(true);
    try {
      const newPurchase = await shoppingService.createPurchaseList(
        group.id,
        listTitle.trim(),
        listLugar.trim(),
        user.id
      );
      setActivePurchase(newPurchase);
      setListTitle('');
      setListLugar('');
      setProducts([]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo crear la lista.');
    } finally {
      setIsLoading(false);
    }
  };

  // Paso 1: Añadir artículo
  const handleAddProduct = async () => {
    if (!activePurchase) return;
    if (!newProdName.trim()) {
      Alert.alert('Error', 'Ingresa el nombre del producto.');
      return;
    }
    const qty = parseInt(newProdQty);
    if (isNaN(qty) || qty <= 0) {
      Alert.alert('Error', 'Ingresa una cantidad válida.');
      return;
    }

    const nameTrimmed = newProdName.trim();
    const duplicate = products.find(
      (p) => p.nombre.toLowerCase() === nameTrimmed.toLowerCase()
    );

    if (duplicate) {
      Alert.alert(
        'Producto Duplicado',
        `"${nameTrimmed}" ya está en la lista. ¿Deseas sumar la cantidad (${qty}) al artículo existente?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Sí, sumar',
            onPress: async () => {
              try {
                const newQty = duplicate.cantidad + qty;
                const updated = await shoppingService.updateProduct(duplicate.id, { cantidad: newQty });
                setProducts((prev) => prev.map((p) => (p.id === duplicate.id ? updated : p)));
                setNewProdName('');
                setNewProdQty('1');
                Keyboard.dismiss();
              } catch (error: any) {
                Alert.alert('Error', 'No se pudo actualizar la cantidad.');
              }
            },
          },
        ]
      );
      return;
    }

    try {
      const newProduct = await shoppingService.addProductToPurchase(
        activePurchase.id,
        nameTrimmed,
        qty
      );
      setProducts((prev) => [...prev, newProduct]);
      setNewProdName('');
      setNewProdQty('1');
      Keyboard.dismiss();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo agregar el producto.');
    }
  };

  // Eliminar artículo (Paso 1 o Paso 2)
  const handleDeleteProduct = async (id: string) => {
    try {
      await shoppingService.deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo eliminar el producto.');
    }
  };

  // Paso 2: Alternar checkbox comprado
  const handleToggleComprado = async (id: string, comprado: boolean) => {
    try {
      const updated = await shoppingService.updateProduct(id, { comprado });
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (error: any) {
      console.error(error);
    }
  };

  // Paso 2: Actualizar precio USD unitario
  const handlePriceChange = async (id: string, precio: number) => {
    try {
      const updated = await shoppingService.updateProduct(id, { precio_usd: precio });
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (error: any) {
      console.error(error);
    }
  };

  // Obtener Totales
  const totalUsd = products
    .filter((p) => p.comprado)
    .reduce((sum, p) => sum + p.precio_usd * p.cantidad, 0);
  const totalBs = totalUsd * tasaBcv;

  // Paso 3: Lanzar cámara para foto de factura
  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso denegado', 'Necesitamos acceso a la cámara para tomar fotos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setInvoiceImageUri(result.assets[0].uri);
    }
  };

  // Paso 3: Seleccionar factura desde galería
  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso denegado', 'Necesitamos acceso a tu galería para seleccionar imágenes.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setInvoiceImageUri(result.assets[0].uri);
    }
  };

  // Paso 3: Finalizar Compra
  const handleFinishPurchase = async () => {
    if (!activePurchase) return;
    setIsFinishing(true);
    try {
      let finalInvoiceUrl = null;

      // 1. Subir factura si se seleccionó una
      if (invoiceImageUri) {
        finalInvoiceUrl = await uploadInvoice(invoiceImageUri, activePurchase.id);
      }

      // 2. Completar compra en la BD
      await shoppingService.completePurchase(
        activePurchase.id,
        tasaBcv,
        totalUsd,
        totalBs,
        finalInvoiceUrl
      );

      Alert.alert('Compra Finalizada', 'Los datos de la compra han sido guardados y archivados.');
      
      // 3. Resetear estados locales
      setActivePurchase(null);
      setProducts([]);
      setInvoiceImageUri(null);
      setCurrentStep(1);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Ocurrió un error al guardar la compra.');
    } finally {
      setIsFinishing(false);
    }
  };

  // Cancelar compra activa (Paso 1 o Paso 2)
  const handleCancelPurchase = () => {
    if (!activePurchase) return;
    Alert.alert(
      'Cancelar Lista',
      '¿Estás seguro de que quieres cancelar y eliminar esta lista de compras activa?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: async () => {
            setIsLoading(true);
            try {
              await shoppingService.cancelPurchaseList(activePurchase.id);
              setActivePurchase(null);
              setProducts([]);
              setCurrentStep(1);
            } catch (error: any) {
              Alert.alert('Error', error.message || 'No se pudo cancelar la lista.');
            } finally {
              setIsLoading(false);
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabecera */}
      <View style={styles.header}>
        <Pressable onPress={logout} style={styles.headerButton}>
          <Ionicons name="log-out-outline" size={24} color="#ef4444" />
        </Pressable>
        <Text style={styles.headerTitle}>MercadoActivo</Text>
        
        {/* Cabecera derecha: Refrescar + Campana/Atrás */}
        <View style={styles.headerRightContainer}>
          {activePurchase && (
            <Pressable onPress={handleRefresh} style={[styles.headerButton, { marginRight: 10 }]}>
              <Ionicons name="refresh-outline" size={22} color="#10b981" />
            </Pressable>
          )}

          {currentStep === 1 ? (
            <Pressable onPress={() => setIsInvitationsVisible(true)} style={styles.headerButton}>
              <Ionicons name="notifications-outline" size={24} color="#10b981" />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3)}
              style={styles.backBtnHeader}
            >
              <Ionicons name="arrow-back-outline" size={16} color="#94a3b8" />
              <Text style={styles.backBtnTextHeader}>Atrás</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* --- FLUJO DE PANTALLA --- */}
      {!group ? (
        // ================= SIN GRUPO FAMILIAR =================
        <View style={styles.noGroupContainer}>
          <Ionicons name="people-outline" size={64} color="#475569" style={styles.noGroupIcon} />
          <Text style={styles.noGroupTitle}>No tienes un Grupo Familiar</Text>
          <Text style={styles.noGroupSubtitle}>
            Para planificar y realizar compras en familia, necesitas unirte a un grupo existente o crear uno nuevo.
          </Text>
          <CustomButton
            title="Crear o Unirse a un Grupo"
            onPress={() => {
              navigation.navigate('GrupoTab' as never);
            }}
            style={styles.noGroupBtn}
          />
        </View>
      ) : !activePurchase ? (
        // ================= SIN COMPRA ACTIVA: FORMULARIO CREAR LISTA =================
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.welcomeCard}>
            <Ionicons name="list-circle-outline" size={48} color="#10b981" style={styles.welcomeIcon} />
            <Text style={styles.welcomeTitle}>Nueva Lista de Compras</Text>
            <Text style={styles.welcomeSubtitle}>
              Crea una lista para planificar los productos que comprarás en casa antes de ir al supermercado.
            </Text>
          </View>

          <View style={styles.formCard}>
            <CustomInput
              label="Título de la Lista"
              placeholder="Ej. Compras Mensuales, Asado Familiar"
              value={listTitle}
              onChangeText={setListTitle}
            />
            <CustomInput
              label="Establecimiento / Lugar"
              placeholder="Ej. Supermercado Central, Abasto"
              value={listLugar}
              onChangeText={setListLugar}
              iconName="location-outline"
            />
            <CustomButton title="Comenzar Planificación" onPress={handleCreateList} />
          </View>
        </ScrollView>
      ) : (
        // ================= COMPRA ACTIVA: FLUJO EN 3 PASOS =================
        <View style={styles.flexContainer}>
          {/* Indicador visual de los pasos */}
          <View style={styles.stepperIndicator}>
            <View style={[styles.stepDot, currentStep >= 1 && styles.stepDotActive]} />
            <View style={[styles.stepLine, currentStep >= 2 && styles.stepLineActive]} />
            <View style={[styles.stepDot, currentStep >= 2 && styles.stepDotActive]} />
            <View style={[styles.stepLine, currentStep === 3 && styles.stepLineActive]} />
            <View style={[styles.stepDot, currentStep === 3 && styles.stepDotActive]} />
          </View>

          {currentStep === 1 && (
            // ================= PASO 1: PLANIFICACIÓN (CASA) =================
            <View style={styles.flexContainer}>
              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <View style={styles.titleInfo}>
                    <Text style={styles.listActiveTitle}>{activePurchase.titulo}</Text>
                    <Text style={styles.listActiveLugar}>
                      <Ionicons name="location-sharp" size={12} color="#64748b" /> {activePurchase.lugar}
                    </Text>
                  </View>
                  <Pressable onPress={handleCancelPurchase} style={styles.cancelListBtn}>
                    <Ionicons name="close-circle-outline" size={20} color="#ef4444" />
                    <Text style={styles.cancelListText}>Cancelar</Text>
                  </Pressable>
                </View>
              </View>

              {/* Formulario rápido para añadir producto */}
              <View style={styles.quickProductForm}>
                <CustomInput
                  placeholder="Nombre..."
                  value={newProdName}
                  onChangeText={setNewProdName}
                  containerStyle={{ flex: 3, marginBottom: 0 }}
                />
                <CustomInput
                  placeholder="Cant"
                  value={newProdQty}
                  onChangeText={setNewProdQty}
                  keyboardType="numeric"
                  containerStyle={{ width: 70, marginLeft: 8, marginBottom: 0 }}
                />
                <Pressable onPress={handleAddProduct} style={styles.addProductBtn}>
                  <Ionicons name="add" size={24} color="#f8fafc" />
                </Pressable>
              </View>

              {/* Buscador de productos */}
              {products.length > 0 && (
                <View style={styles.searchBarContainer}>
                  <Ionicons name="search-outline" size={18} color="#64748b" style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar producto en la lista..."
                    placeholderTextColor="#64748b"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoCapitalize="none"
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
                      <Ionicons name="close-circle" size={16} color="#64748b" />
                    </Pressable>
                  )}
                </View>
              )}

              {/* Listado de productos */}
              <ScrollView 
                contentContainerStyle={[styles.listContent, isKeyboardActive && { paddingBottom: 280 }]}
                refreshControl={
                  <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />
                }
              >
                {products.length === 0 ? (
                  <View style={styles.emptyProducts}>
                    <Ionicons name="basket-outline" size={48} color="#475569" />
                    <Text style={styles.emptyProductsText}>Tu lista está vacía. Agrega productos arriba.</Text>
                  </View>
                ) : filteredProducts.length === 0 ? (
                  <View style={styles.emptyProducts}>
                    <Ionicons name="search-outline" size={48} color="#475569" />
                    <Text style={styles.emptyProductsText}>No se encontraron productos para "{searchQuery}".</Text>
                  </View>
                ) : (
                  filteredProducts.map((prod) => (
                    <ProductItemRow
                      key={prod.id}
                      product={prod}
                      step={1}
                      onDelete={handleDeleteProduct}
                    />
                  ))
                )}
              </ScrollView>

              {/* Botón inferior central para ir al Paso 2 */}
              {!isKeyboardActive && (
                <View style={styles.footerButtonContainer}>
                  <CustomButton
                    title="Ir al Supermercado →"
                    onPress={() => {
                      if (products.length === 0) {
                        Alert.alert('Lista vacía', 'Agrega al menos un artículo antes de comprar.');
                        return;
                      }
                      setCurrentStep(2);
                    }}
                    style={styles.stepNextBtn}
                  />
                </View>
              )}
            </View>
          )}

          {currentStep === 2 && (
            // ================= PASO 2: CARRITO EN VIVO (SUPERMERCADO) =================
            <View style={styles.flexContainer}>
              {/* Controles de Tasa BCV */}
              <View style={styles.tasaRowContainer}>
                <View style={styles.tasaLeft}>
                  <Ionicons name="trending-up-outline" size={20} color="#f59e0b" style={styles.tasaIcon} />
                  <Text style={styles.tasaLabel}>Tasa BCV del día</Text>
                </View>
                <View style={styles.tasaInputBox}>
                  <TextInput
                    style={styles.tasaTextInput}
                    placeholder="0.00"
                    placeholderTextColor="#475569"
                    keyboardType="decimal-pad"
                    value={tasaBcvInput}
                    onChangeText={handleTasaChange}
                  />
                  <Text style={styles.tasaUnit}>Bs/$</Text>
                </View>
              </View>

              {/* Acumulador de Totales */}
              <TotalBanner totalUsd={totalUsd} totalBs={totalBs} tasaBcv={tasaBcv} />

              <Text style={styles.helpText}>Marcar checkbox cuando agregues el producto al carrito físico:</Text>

              {/* Buscador de productos */}
              {products.length > 0 && (
                <View style={styles.searchBarContainer}>
                  <Ionicons name="search-outline" size={18} color="#64748b" style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar producto en el carrito..."
                    placeholderTextColor="#64748b"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoCapitalize="none"
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
                      <Ionicons name="close-circle" size={16} color="#64748b" />
                    </Pressable>
                  )}
                </View>
              )}

              {/* Listado interactivo de productos */}
              <ScrollView 
                contentContainerStyle={[styles.listContent, isKeyboardActive && { paddingBottom: 280 }]}
                refreshControl={
                  <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />
                }
              >
                {filteredProducts.length === 0 ? (
                  <View style={styles.emptyProducts}>
                    <Ionicons name="search-outline" size={48} color="#475569" />
                    <Text style={styles.emptyProductsText}>No se encontraron productos para "{searchQuery}".</Text>
                  </View>
                ) : (
                  filteredProducts.map((prod) => (
                    <ProductItemRow
                      key={prod.id}
                      product={prod}
                      step={2}
                      onToggleComprado={handleToggleComprado}
                      onChangePrecio={handlePriceChange}
                      onDelete={handleDeleteProduct}
                    />
                  ))
                )}
              </ScrollView>

              {/* Botón inferior central para ir al Paso 3 */}
              {!isKeyboardActive && (
                <View style={styles.footerButtonContainer}>
                  <CustomButton
                    title="Proceder al Resumen →"
                    onPress={() => {
                      const compradosCount = products.filter((p) => p.comprado).length;
                      if (compradosCount === 0) {
                        Alert.alert(
                          'Ningún producto comprado',
                          'Debes marcar al menos un producto como comprado para avanzar.'
                        );
                        return;
                      }
                      if (tasaBcv <= 0) {
                        Alert.alert('Tasa requerida', 'Por favor ingresa una tasa BCV válida.');
                        return;
                      }
                      setCurrentStep(3);
                    }}
                    style={styles.stepNextBtn}
                  />
                </View>
              )}
            </View>
          )}

          {currentStep === 3 && (
            // ================= PASO 3: RESUMEN Y CIERRE (CAJA) =================
            <View style={styles.flexContainer}>
              <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Tarjeta de Resumen */}
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryHeader}>Resumen de la Compra</Text>
                  
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Lista:</Text>
                    <Text style={styles.summaryValue}>{activePurchase.titulo}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Lugar:</Text>
                    <Text style={styles.summaryValue}>{activePurchase.lugar}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Fecha:</Text>
                    <Text style={styles.summaryValue}>
                      {new Date().toLocaleDateString('es-ES', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Tasa Aplicada:</Text>
                    <Text style={styles.summaryValue}>{tasaBcv.toFixed(2)} Bs/$</Text>
                  </View>

                  <View style={styles.dividerSummary} />

                  <View style={styles.summaryRow}>
                    <Text style={styles.totalLabelSummary}>Total en USD ($):</Text>
                    <Text style={styles.totalUsdVal}>{formatUSD(totalUsd)}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.totalLabelSummary}>Total en Bs:</Text>
                    <Text style={styles.totalBsVal}>{formatBs(totalBs)}</Text>
                  </View>
                </View>

                {/* Subida de Factura */}
                <View style={styles.uploadSection}>
                  <Text style={styles.sectionTitle}>Comprobante de Pago</Text>
                  <Text style={styles.sectionSubtitle}>
                    Carga una foto de la factura física o recibo para mantener un registro transparente.
                  </Text>

                  {invoiceImageUri ? (
                    <View style={styles.previewContainer}>
                      <Image source={{ uri: invoiceImageUri }} style={styles.invoicePreview} />
                      <Pressable onPress={() => setInvoiceImageUri(null)} style={styles.removeImageBtn}>
                        <Ionicons name="close-circle" size={26} color="#ef4444" />
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.uploadButtonsRow}>
                      <Pressable onPress={handleTakePhoto} style={styles.mediaBtn}>
                        <Ionicons name="camera" size={24} color="#10b981" />
                        <Text style={styles.mediaBtnText}>Tomar Foto</Text>
                      </Pressable>
                      <Pressable onPress={handlePickImage} style={styles.mediaBtn}>
                        <Ionicons name="image" size={24} color="#f59e0b" />
                        <Text style={styles.mediaBtnText}>Galería</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              </ScrollView>

              {/* Botón inferior central para finalizar */}
              {!isKeyboardActive && (
                <View style={styles.footerButtonContainer}>
                  <CustomButton
                    title="✓ Finalizar Compra"
                    onPress={handleFinishPurchase}
                    isLoading={isFinishing}
                    style={styles.stepNextBtn}
                  />
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* Modal de Invitaciones */}
      <InvitationsModal visible={isInvitationsVisible} onClose={() => setIsInvitationsVisible(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a', // Slate-900
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b', // Slate-800
  },
  headerButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc', // Slate-50
  },
  backBtnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  backBtnTextHeader: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  flexContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 80, // Espacio para el botón flotante inferior
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 80, // Espacio para el botón flotante inferior
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
  },
  // Formulario Crear Lista
  welcomeCard: {
    alignItems: 'center',
    marginVertical: 30,
    paddingHorizontal: 10,
  },
  welcomeIcon: {
    marginBottom: 16,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
  },
  formCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderColor: '#334155',
    borderWidth: 1,
  },
  // Stepper Indicator
  stepperIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#334155',
  },
  stepDotActive: {
    backgroundColor: '#10b981',
  },
  stepLine: {
    width: 60,
    height: 2,
    backgroundColor: '#334155',
    marginHorizontal: 4,
  },
  stepLineActive: {
    backgroundColor: '#10b981',
  },
  // Paso 1 Info Card
  infoCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleInfo: {
    flex: 1,
    marginRight: 10,
  },
  listActiveTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 2,
  },
  listActiveLugar: {
    fontSize: 12,
    color: '#64748b',
  },
  cancelListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 0.5,
  },
  cancelListText: {
    color: '#ef4444',
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  // Paso 1: Formulario rápido
  quickProductForm: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addProductBtn: {
    width: 48,
    height: 50,
    backgroundColor: '#10b981',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  emptyProducts: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyProductsText: {
    color: '#475569',
    fontSize: 13,
    marginTop: 10,
    textAlign: 'center',
  },
  // Paso 2: Tasa BCV Row
  tasaRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  tasaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tasaIcon: {
    marginRight: 8,
  },
  tasaLabel: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
  },
  tasaInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tasaTextInput: {
    backgroundColor: '#0f172a', // Slate-900 para contraste
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 8,
    width: 80,
    height: 38,
    paddingHorizontal: 8,
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  tasaUnit: {
    color: '#64748b',
    fontSize: 12,
    marginLeft: 8,
    fontWeight: '600',
  },
  helpText: {
    color: '#64748b',
    fontSize: 12,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  // Paso 3: Resumen
  summaryCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderColor: '#334155',
    borderWidth: 1,
  },
  summaryHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 14,
    borderBottomColor: '#334155',
    borderBottomWidth: 0.5,
    paddingBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryLabel: {
    color: '#94a3b8',
    fontSize: 13,
  },
  summaryValue: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
  },
  dividerSummary: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 12,
  },
  totalLabelSummary: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  totalUsdVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#10b981',
  },
  totalBsVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f59e0b',
  },
  // Paso 3: Upload Factura
  uploadSection: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    borderColor: '#334155',
    borderWidth: 1,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
    marginBottom: 16,
  },
  uploadButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mediaBtn: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 6,
  },
  mediaBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  previewContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    borderColor: '#334155',
    borderWidth: 1,
  },
  invoicePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  removeImageBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 13,
  },
  // Botón inferior flotante
  footerButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.85)', // Difuminado
    paddingTop: 10,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderTopColor: '#1e293b',
    borderTopWidth: 0.5,
  },
  stepNextBtn: {
    width: '100%',
  },
  // Placeholder cuando no hay grupo familiar
  noGroupContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  noGroupIcon: {
    marginBottom: 16,
  },
  noGroupTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  noGroupSubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  noGroupBtn: {
    width: '100%',
  },
  // Buscador de productos
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginHorizontal: 20,
    marginBottom: 12,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 14,
    padding: 0,
  },
  searchClearBtn: {
    padding: 4,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
