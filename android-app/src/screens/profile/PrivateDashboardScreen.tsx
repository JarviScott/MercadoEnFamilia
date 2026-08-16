import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Modal, ActivityIndicator, Alert, RefreshControl, FlatList, TextInput, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../api/supabase';
import { shoppingService } from '../../services/shoppingService';
import { Compra, ProductoCompra } from '../../types/database.types';
import { ProductItemRow } from '../../components/items/ProductItemRow';
import { HistoryCard } from '../../components/items/HistoryCard';
import { TotalBanner } from '../../components/common/TotalBanner';
import { CustomButton } from '../../components/common/CustomButton';
import { CustomInput } from '../../components/common/CustomInput';
import { formatUSD, formatBs, formatDate } from '../../utils/formatters';
import * as ImagePicker from 'expo-image-picker';
import { uploadInvoice } from '../../api/storage';

export const PrivateDashboardScreen: React.FC = () => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { session } = useAuth();
  const userId = session?.user?.id;

  const [activeTab, setActiveTab] = useState<'carrito' | 'historial' | 'stats'>('carrito');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // ================= ESTADOS DEL CARRITO PRIVADO =================
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [activePurchase, setActivePurchase] = useState<Compra | null>(null);
  const [products, setProducts] = useState<ProductoCompra[]>([]);
  
  // Paso 1
  const [listTitle, setListTitle] = useState('');
  const [listLugar, setListLugar] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newProdQty, setNewProdQty] = useState('1');
  const [searchQuery, setSearchQuery] = useState('');

  // Paso 2
  const [tasaBcvInput, setTasaBcvInput] = useState('45.00');
  const [tasaBcv, setTasaBcv] = useState(45.00);

  // Paso 3
  const [invoiceImageUri, setInvoiceImageUri] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  // ================= ESTADOS DEL HISTORIAL PRIVADO =================
  const [history, setHistory] = useState<Compra[]>([]);
  const [selectedCompra, setSelectedCompra] = useState<Compra | null>(null);
  const [compraProducts, setCompraProducts] = useState<ProductoCompra[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [invoiceUrlToShow, setInvoiceUrlToShow] = useState<string | null>(null);

  // Edición del Historial Privado (el dueño siempre puede editar sus privadas)
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editLugar, setEditLugar] = useState('');
  const [editTasa, setEditTasa] = useState('45.00');
  const [editProducts, setEditProducts] = useState<ProductoCompra[]>([]);
  const [editInvoiceUri, setEditInvoiceUri] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  
  const [newEditProdName, setNewEditProdName] = useState('');
  const [newEditProdQty, setNewEditProdQty] = useState('1');
  const [newEditProdPrice, setNewEditProdPrice] = useState('0.00');

  // ================= ESTADOS DE ESTADÍSTICAS PRIVADAS =================
  const [stats, setStats] = useState<{
    topProducts: { nombre: string; cantidad: number; count: number }[];
    monthlySpent: { currentMonth: number; prevMonth: number };
    monthlySpentBs: { currentMonth: number; prevMonth: number };
  } | null>(null);

  // ================= FILTROS LOCALES DE PRODUCTOS =================
  const filteredProducts = products.filter((p) =>
    p.nombre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Totales de la compra privada activa
  const totalUsd = products.reduce((sum, p) => sum + (p.comprado ? p.precio_usd * p.cantidad : 0), 0);
  const totalBs = totalUsd * tasaBcv;

  // Cargar datos
  const loadData = async (showSpinner = true) => {
    if (!userId) return;
    if (showSpinner) setIsLoading(true);
    try {
      if (activeTab === 'carrito') {
        const purchase = await shoppingService.getActivePrivatePurchase(userId);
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
          setCurrentStep(1);
        }
      } else if (activeTab === 'historial') {
        const historyList = await shoppingService.getPrivatePurchaseHistory(userId);
        setHistory(historyList);
      } else if (activeTab === 'stats') {
        const privateStats = await shoppingService.getPrivateStats(userId);
        setStats(privateStats);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isFocused && userId) {
      loadData();
    }
  }, [isFocused, activeTab, userId]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData(false);
  };

  // ================= FLUJOS DE CARRITO PRIVADO =================

  const handleCreatePrivateList = async () => {
    if (!userId) return;
    if (!listTitle.trim()) {
      Alert.alert('Error', 'Ingresa un título para tu lista.');
      return;
    }
    setIsLoading(true);
    try {
      const newPurchase = await shoppingService.createPrivatePurchaseList(
        listTitle.trim(),
        listLugar.trim() || 'Supermercado',
        userId
      );
      setActivePurchase(newPurchase);
      setProducts([]);
      setListTitle('');
      setListLugar('');
      setCurrentStep(1);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo crear la lista.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddProduct = async () => {
    if (!activePurchase) return;
    if (!newProdName.trim()) {
      Alert.alert('Error', 'Escribe el nombre del producto.');
      return;
    }

    const qty = parseInt(newProdQty) || 1;
    const cleanName = newProdName.trim();

    // Validar duplicados insensible a mayúsculas/minúsculas
    const duplicate = products.find(
      (p) => p.nombre.toLowerCase().trim() === cleanName.toLowerCase().trim()
    );

    if (duplicate) {
      Alert.alert(
        'Producto Duplicado',
        `"${cleanName}" ya está en la lista. ¿Quieres sumar la cantidad (${duplicate.cantidad} + ${qty})?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Sumar',
            onPress: async () => {
              try {
                const updatedQty = duplicate.cantidad + qty;
                await shoppingService.updateProduct(duplicate.id, { cantidad: updatedQty });
                loadData(false);
              } catch (err) {
                Alert.alert('Error', 'No se pudo actualizar el producto.');
              }
            },
          },
        ]
      );
      setNewProdName('');
      setNewProdQty('1');
      return;
    }

    try {
      await shoppingService.addProductToPurchase(activePurchase.id, cleanName, qty);
      setNewProdName('');
      setNewProdQty('1');
      loadData(false);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo añadir el producto.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await shoppingService.deleteProduct(id);
      loadData(false);
    } catch (error) {
      Alert.alert('Error', 'No se pudo eliminar el producto.');
    }
  };

  const handleToggleComprado = async (id: string, comprado: boolean) => {
    try {
      await shoppingService.updateProduct(id, { comprado });
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, comprado } : p))
      );
    } catch (error) {
      Alert.alert('Error', 'No se pudo actualizar el estado.');
    }
  };

  const handlePriceChange = async (id: string, price: number) => {
    try {
      await shoppingService.updateProduct(id, { precio_usd: price });
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, precio_usd: price } : p))
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleTasaChange = (val: string) => {
    setTasaBcvInput(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed > 0) {
      setTasaBcv(parsed);
      if (activePurchase) {
        shoppingService.updatePurchaseTasa(activePurchase.id, parsed).catch(console.error);
      }
    }
  };

  const handleSelectInvoiceImage = async (useCamera: boolean) => {
    try {
      const permission = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('Permiso Denegado', 'Se requiere acceso para cargar imágenes.');
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setInvoiceImageUri(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo cargar la imagen.');
    }
  };

  const handleFinishPurchase = async () => {
    if (!activePurchase) return;
    setIsFinishing(true);
    try {
      let finalInvoiceUrl = null;
      if (invoiceImageUri) {
        finalInvoiceUrl = await uploadInvoice(invoiceImageUri, activePurchase.id);
      }

      await shoppingService.completePurchase(
        activePurchase.id,
        tasaBcv,
        totalUsd,
        totalBs,
        finalInvoiceUrl
      );

      Alert.alert('Compra Finalizada', 'Tu compra privada se ha guardado en tu historial.');
      setActivePurchase(null);
      setProducts([]);
      setInvoiceImageUri(null);
      setCurrentStep(1);
      setActiveTab('historial');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo guardar la compra.');
    } finally {
      setIsFinishing(false);
    }
  };

  const handleCancelPurchase = () => {
    if (!activePurchase) return;
    Alert.alert(
      'Cancelar Compra',
      '¿Estás seguro de que quieres eliminar esta compra privada activa?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sí, Cancelar',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsLoading(true);
              await shoppingService.deletePurchaseFromDb(activePurchase.id);
              setActivePurchase(null);
              setProducts([]);
              setCurrentStep(1);
            } catch (err) {
              Alert.alert('Error', 'No se pudo cancelar la compra.');
            } finally {
              setIsLoading(false);
            }
          },
        },
      ]
    );
  };

  // ================= FLUJOS DE HISTORIAL PRIVADO =================

  const handleOpenDetails = async (compra: Compra) => {
    setSelectedCompra(compra);
    setIsLoadingDetails(true);
    try {
      const prods = await shoppingService.getPurchaseProducts(compra.id);
      setCompraProducts(prods);
    } catch (err) {
      Alert.alert('Error', 'No se pudieron cargar los productos.');
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleStartEdit = () => {
    if (!selectedCompra) return;
    setEditTitle(selectedCompra.titulo);
    setEditLugar(selectedCompra.lugar);
    setEditTasa(selectedCompra.tasa_bcv_dia ? selectedCompra.tasa_bcv_dia.toString() : '45.00');
    setEditProducts([...compraProducts]);
    setEditInvoiceUri(selectedCompra.factura_url || null);
    
    setNewEditProdName('');
    setNewEditProdQty('1');
    setNewEditProdPrice('0.00');
    setIsEditModalVisible(true);
  };

  const handleSelectEditInvoiceImage = async (useCamera: boolean) => {
    try {
      const permission = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('Permiso Denegado', 'Acceso requerido.');
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setEditInvoiceUri(result.assets[0].uri);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditProductField = (id: string, field: keyof ProductoCompra, value: any) => {
    setEditProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const handleRemoveEditProduct = (id: string) => {
    setEditProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddEditProduct = () => {
    if (!newEditProdName.trim()) {
      Alert.alert('Error', 'Ingresa un nombre.');
      return;
    }
    const qty = parseInt(newEditProdQty) || 1;
    const price = parseFloat(newEditProdPrice) || 0;

    const tempId = `temp-${Date.now()}`;
    const newProd: ProductoCompra = {
      id: tempId,
      compra_id: selectedCompra!.id,
      nombre: newEditProdName.trim(),
      cantidad: qty,
      precio_usd: price,
      comprado: true,
      creado_en: new Date().toISOString(),
    };

    setEditProducts((prev) => [...prev, newProd]);
    setNewEditProdName('');
    setNewEditProdQty('1');
    setNewEditProdPrice('0.00');
  };

  const handleSaveChanges = async () => {
    if (!selectedCompra) return;
    if (!editTitle.trim()) {
      Alert.alert('Error', 'El título no puede estar vacío.');
      return;
    }

    setIsSavingEdit(true);
    try {
      let uploadedUrl = editInvoiceUri;
      if (editInvoiceUri && !editInvoiceUri.startsWith('http')) {
        uploadedUrl = await uploadInvoice(editInvoiceUri, selectedCompra.id);
      }

      const newTasa = parseFloat(editTasa) || 0;
      const newTotalUsd = editProducts.reduce((sum, p) => sum + p.precio_usd * p.cantidad, 0);
      const newTotalBs = newTotalUsd * newTasa;

      await shoppingService.updatePurchaseDetails(selectedCompra.id, {
        titulo: editTitle.trim(),
        lugar: editLugar.trim(),
        tasa_bcv_dia: newTasa,
        total_usd: newTotalUsd,
        total_bs: newTotalBs,
        factura_url: uploadedUrl,
      });

      // Eliminar productos
      const deletedProds = compraProducts.filter((p) => !editProducts.some((ep) => ep.id === p.id));
      for (const dp of deletedProds) {
        await shoppingService.deleteProduct(dp.id);
      }

      // Nuevos productos
      const newProds = editProducts.filter((p) => p.id.startsWith('temp-'));
      for (const np of newProds) {
        await shoppingService.addProductToCompletedPurchase(
          selectedCompra.id,
          np.nombre,
          np.cantidad,
          np.precio_usd
        );
      }

      // Modificados
      const modifiedProds = editProducts.filter((ep) => {
        const orig = compraProducts.find((cp) => cp.id === ep.id);
        if (!orig) return false;
        return (
          orig.nombre !== ep.nombre ||
          orig.cantidad !== ep.cantidad ||
          orig.precio_usd !== ep.precio_usd
        );
      });
      for (const mp of modifiedProds) {
        await shoppingService.updateProduct(mp.id, {
          nombre: mp.nombre,
          cantidad: mp.cantidad,
          precio_usd: mp.precio_usd,
        });
      }

      Alert.alert('Éxito', 'Compra actualizada correctamente.');
      setIsEditModalVisible(false);
      setSelectedCompra(null);
      loadData(false);
    } catch (err) {
      Alert.alert('Error', 'No se pudieron guardar los cambios.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeletePurchase = (compra: Compra) => {
    Alert.alert(
      'Eliminar Compra',
      '¿Estás seguro de que quieres eliminar esta compra privada permanentemente?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsLoadingDetails(true);
              await shoppingService.deletePurchaseFromDb(compra.id);
              setSelectedCompra(null);
              loadData(false);
            } catch (err) {
              Alert.alert('Error', 'No se pudo eliminar.');
            } finally {
              setIsLoadingDetails(false);
            }
          },
        },
      ]
    );
  };

  // Renderizador de producto de historial
  const renderProductItem = ({ item }: { item: ProductoCompra }) => (
    <View style={styles.prodItem}>
      <View style={styles.prodLeft}>
        <Text style={styles.prodQty}>{item.cantidad}x</Text>
        <Text style={styles.prodName}>{item.nombre}</Text>
      </View>
      <View style={styles.prodRight}>
        <Text style={styles.prodPrice}>{formatUSD(item.precio_usd)} c/u</Text>
        <Text style={styles.prodTotal}>{formatUSD(item.precio_usd * item.cantidad)}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabecera */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back-outline" size={24} color="#10b981" />
        </Pressable>
        <Text style={styles.headerTitle}>CarritoPropio</Text>
        <View style={styles.placeholderBtn} />
      </View>

      {/* Sub-pestañas */}
      <View style={styles.tabBar}>
        <Pressable
          onPress={() => setActiveTab('carrito')}
          style={[styles.tabItem, activeTab === 'carrito' && styles.tabItemActive]}
        >
          <Ionicons name="cart" size={20} color={activeTab === 'carrito' ? '#10b981' : '#64748b'} />
          <Text style={[styles.tabLabel, activeTab === 'carrito' && styles.tabLabelActive]}>Carrito</Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('historial')}
          style={[styles.tabItem, activeTab === 'historial' && styles.tabItemActive]}
        >
          <Ionicons name="receipt" size={20} color={activeTab === 'historial' ? '#10b981' : '#64748b'} />
          <Text style={[styles.tabLabel, activeTab === 'historial' && styles.tabLabelActive]}>Historial</Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('stats')}
          style={[styles.tabItem, activeTab === 'stats' && styles.tabItemActive]}
        >
          <Ionicons name="stats-chart" size={20} color={activeTab === 'stats' ? '#10b981' : '#64748b'} />
          <Text style={[styles.tabLabel, activeTab === 'stats' && styles.tabLabelActive]}>Estadísticas</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : (
        <View style={styles.flexContainer}>
          {/* ================= VISTA CARRITO ================= */}
          {activeTab === 'carrito' && (
            <View style={styles.flexContainer}>
              {!activePurchase ? (
                // Sin lista activa: Crear una
                <ScrollView
                  contentContainerStyle={styles.scrollContent}
                  keyboardShouldPersistTaps="handled"
                  refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />}
                >
                  <View style={styles.welcomeCard}>
                    <Ionicons name="list-circle-outline" size={48} color="#10b981" style={styles.welcomeIcon} />
                    <Text style={styles.welcomeTitle}>Tu Carrito Personal</Text>
                    <Text style={styles.welcomeSubtitle}>
                      Crea una lista privada e independiente del grupo familiar para organizar tus compras personales.
                    </Text>
                  </View>

                  <View style={styles.formCard}>
                    <CustomInput
                      label="Título de la Lista"
                      placeholder="Ej. Compras del Mes, Regalos"
                      value={listTitle}
                      onChangeText={setListTitle}
                    />
                    <CustomInput
                      label="Establecimiento / Lugar"
                      placeholder="Ej. Supermercado, Farmacia"
                      value={listLugar}
                      onChangeText={setListLugar}
                      iconName="location-outline"
                    />
                    <CustomButton title="Comenzar Lista" onPress={handleCreatePrivateList} />
                  </View>
                </ScrollView>
              ) : (
                // Lista activa abierta
                <View style={styles.flexContainer}>
                  {/* Stepper */}
                  <View style={styles.stepperIndicator}>
                    <View style={[styles.stepDot, currentStep >= 1 && styles.stepDotActive]} />
                    <View style={[styles.stepLine, currentStep >= 2 && styles.stepLineActive]} />
                    <View style={[styles.stepDot, currentStep >= 2 && styles.stepDotActive]} />
                    <View style={[styles.stepLine, currentStep === 3 && styles.stepLineActive]} />
                    <View style={[styles.stepDot, currentStep === 3 && styles.stepDotActive]} />
                  </View>

                  {/* PASO 1: PLANIFICACIÓN */}
                  {currentStep === 1 && (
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

                      {/* Agregar producto */}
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
                          containerStyle={{ width: 60, marginLeft: 8, marginBottom: 0 }}
                        />
                        <Pressable onPress={handleAddProduct} style={styles.addProductBtn}>
                          <Ionicons name="add" size={24} color="#f8fafc" />
                        </Pressable>
                      </View>

                      {/* Buscador */}
                      {products.length > 0 && (
                        <View style={styles.searchBarContainer}>
                          <Ionicons name="search-outline" size={18} color="#64748b" style={styles.searchIcon} />
                          <TextInput
                            style={styles.searchInput}
                            placeholder="Buscar producto..."
                            placeholderTextColor="#64748b"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoCapitalize="none"
                          />
                        </View>
                      )}

                      {/* ScrollList */}
                      <ScrollView
                        contentContainerStyle={styles.listContent}
                        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />}
                      >
                        {products.length === 0 ? (
                          <View style={styles.emptyProducts}>
                            <Ionicons name="basket-outline" size={48} color="#475569" />
                            <Text style={styles.emptyProductsText}>Tu lista está vacía. Añade productos arriba.</Text>
                          </View>
                        ) : filteredProducts.length === 0 ? (
                          <Text style={styles.noSearchText}>No hay resultados para tu búsqueda.</Text>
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

                      <View style={styles.footerButtonContainer}>
                        <CustomButton
                          title="Ir a Comprar →"
                          onPress={() => {
                            if (products.length === 0) {
                              Alert.alert('Error', 'Añade productos antes de continuar.');
                              return;
                            }
                            setCurrentStep(2);
                          }}
                        />
                      </View>
                    </View>
                  )}

                  {/* PASO 2: COMPRANDO EN EL LOCAL */}
                  {currentStep === 2 && (
                    <View style={styles.flexContainer}>
                      <View style={styles.tasaRowContainer}>
                        <View style={styles.tasaLeft}>
                          <Ionicons name="trending-up-outline" size={20} color="#f59e0b" style={styles.tasaIcon} />
                          <Text style={styles.tasaLabel}>Tasa BCV personal</Text>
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

                      <TotalBanner totalUsd={totalUsd} totalBs={totalBs} tasaBcv={tasaBcv} />

                      {/* Buscador */}
                      {products.length > 0 && (
                        <View style={styles.searchBarContainer}>
                          <Ionicons name="search-outline" size={18} color="#64748b" style={styles.searchIcon} />
                          <TextInput
                            style={styles.searchInput}
                            placeholder="Buscar en carrito..."
                            placeholderTextColor="#64748b"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoCapitalize="none"
                          />
                        </View>
                      )}

                      <ScrollView
                        contentContainerStyle={styles.listContent}
                        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />}
                      >
                        {filteredProducts.map((prod) => (
                          <ProductItemRow
                            key={prod.id}
                            product={prod}
                            step={2}
                            onToggleComprado={handleToggleComprado}
                            onChangePrecio={handlePriceChange}
                            onDelete={handleDeleteProduct}
                          />
                        ))}
                      </ScrollView>

                      <View style={styles.footerButtonsRow}>
                        <Pressable onPress={() => setCurrentStep(1)} style={styles.prevBtn}>
                          <Ionicons name="arrow-back" size={20} color="#94a3b8" />
                        </Pressable>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <CustomButton
                            title="Ir al Cierre"
                            onPress={() => {
                              if (products.filter(p => p.comprado).length === 0) {
                                Alert.alert('Carrito Vacío', 'Marca al menos un producto comprado.');
                                return;
                              }
                              setCurrentStep(3);
                            }}
                          />
                        </View>
                      </View>
                    </View>
                  )}

                  {/* PASO 3: CIERRE */}
                  {currentStep === 3 && (
                    <ScrollView
                      contentContainerStyle={styles.scrollContent}
                      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />}
                    >
                      <View style={styles.totalsCardSummary}>
                        <Text style={styles.summaryTitle}>Resumen de Gastos</Text>
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>Total en Dólares:</Text>
                          <Text style={styles.summaryValUsd}>{formatUSD(totalUsd)}</Text>
                        </View>
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>Total en Bolívares:</Text>
                          <Text style={styles.summaryValBs}>{formatBs(totalBs)}</Text>
                        </View>
                      </View>

                      {/* Subida de Factura */}
                      <View style={styles.invoiceUploadCard}>
                        <Text style={styles.uploadCardTitle}>Foto del Comprobante (Opcional)</Text>
                        {invoiceImageUri ? (
                          <View style={styles.invoiceContainer}>
                            <Image source={{ uri: invoiceImageUri }} style={styles.invoicePreview} />
                            <Pressable onPress={() => setInvoiceImageUri(null)} style={styles.removeImageBtn}>
                              <Ionicons name="close-circle" size={26} color="#ef4444" />
                            </Pressable>
                          </View>
                        ) : (
                          <View style={styles.uploadButtons}>
                            <Pressable onPress={() => handleSelectInvoiceImage(true)} style={styles.camBtn}>
                              <Ionicons name="camera" size={32} color="#10b981" />
                              <Text style={styles.camBtnText}>Cámara</Text>
                            </Pressable>
                            <Pressable onPress={() => handleSelectInvoiceImage(false)} style={[styles.camBtn, { marginLeft: 16 }]}>
                              <Ionicons name="images" size={32} color="#10b981" />
                              <Text style={styles.camBtnText}>Galería</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>

                      <View style={styles.summaryActionsRow}>
                        <Pressable onPress={() => setCurrentStep(2)} style={styles.prevBtnAction}>
                          <Text style={styles.prevBtnActionText}>Atrás</Text>
                        </Pressable>
                        <View style={{ flex: 2, marginLeft: 12 }}>
                          <CustomButton
                            title="Finalizar Compra"
                            onPress={handleFinishPurchase}
                            isLoading={isFinishing}
                          />
                        </View>
                      </View>
                    </ScrollView>
                  )}
                </View>
              )}
            </View>
          )}

          {/* ================= VISTA HISTORIAL ================= */}
          {activeTab === 'historial' && (
            <View style={styles.flexContainer}>
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />}
              >
                {history.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Ionicons name="receipt-outline" size={60} color="#334155" />
                    <Text style={styles.emptyText}>No tienes compras privadas guardadas.</Text>
                  </View>
                ) : (
                  history.map((compra) => (
                    <HistoryCard
                      key={compra.id}
                      compra={compra}
                      onPress={() => handleOpenDetails(compra)}
                      onViewInvoice={() => setInvoiceUrlToShow(compra.factura_url)}
                    />
                  ))
                )}
              </ScrollView>
            </View>
          )}

          {/* ================= VISTA ESTADÍSTICAS ================= */}
          {activeTab === 'stats' && (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />}
            >
              {stats ? (
                <View style={styles.statsContainer}>
                  {/* Tarjeta de comparativa de gastos */}
                  <View style={styles.statsCard}>
                    <Text style={styles.statsCardTitle}>Resumen Mensual de Gastos</Text>
                    
                    <View style={styles.statDoubleRow}>
                      <View style={styles.statCol}>
                        <Text style={styles.statColLabel}>Este Mes ($)</Text>
                        <Text style={styles.statColValUsd}>{formatUSD(stats.monthlySpent.currentMonth)}</Text>
                        <Text style={styles.statColValBs}>{formatBs(stats.monthlySpentBs.currentMonth)}</Text>
                      </View>
                      <View style={styles.statColLine} />
                      <View style={styles.statCol}>
                        <Text style={styles.statColLabel}>Mes Anterior ($)</Text>
                        <Text style={styles.statColValUsd}>{formatUSD(stats.monthlySpent.prevMonth)}</Text>
                        <Text style={styles.statColValBs}>{formatBs(stats.monthlySpentBs.prevMonth)}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Top Productos */}
                  <View style={styles.statsCard}>
                    <Text style={styles.statsCardTitle}>Top 5 Productos más comprados</Text>
                    {stats.topProducts.length === 0 ? (
                      <Text style={styles.noStatsText}>Suficiente información no disponible todavía.</Text>
                    ) : (
                      stats.topProducts.map((p, idx) => {
                        const maxQty = stats.topProducts[0].cantidad;
                        const percentage = maxQty > 0 ? (p.cantidad / maxQty) * 100 : 0;
                        
                        return (
                          <View key={p.nombre} style={styles.rankingRow}>
                            <View style={styles.rankHeader}>
                              <Text style={styles.rankNum}>#{idx + 1}</Text>
                              <Text style={styles.rankName}>{p.nombre}</Text>
                              <Text style={styles.rankQty}>{p.cantidad} unids</Text>
                            </View>
                            <View style={styles.progressBarBg}>
                              <View style={[styles.progressBarFill, { width: `${percentage}%` }]} />
                            </View>
                          </View>
                        );
                      })
                    )}
                  </View>
                </View>
              ) : (
                <ActivityIndicator size="small" color="#10b981" />
              )}
            </ScrollView>
          )}
        </View>
      )}

      {/* ================= MODAL DETALLES DEL HISTORIAL ================= */}
      <Modal visible={!!selectedCompra} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleBox}>
                <Text style={styles.modalTitle} numberOfLines={1}>{selectedCompra?.titulo}</Text>
                <Text style={styles.modalSubtitle}>{selectedCompra && formatDate(selectedCompra.creado_en)}</Text>
              </View>
              <Pressable onPress={() => setSelectedCompra(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color="#94a3b8" />
              </Pressable>
            </View>

            {isLoadingDetails ? (
              <View style={styles.centerDetails}>
                <ActivityIndicator size="large" color="#10b981" />
              </View>
            ) : (
              <View style={styles.modalContent}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    <Ionicons name="location-outline" size={14} color="#64748b" /> {selectedCompra?.lugar}
                  </Text>
                  {selectedCompra?.tasa_bcv_dia && (
                    <Text style={styles.metaText}>Tasa: {selectedCompra.tasa_bcv_dia.toFixed(2)} Bs/$</Text>
                  )}
                </View>

                <FlatList
                  data={compraProducts}
                  keyExtractor={(item) => item.id}
                  renderItem={renderProductItem}
                  contentContainerStyle={styles.productList}
                />

                <View style={styles.totalsCard}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total USD:</Text>
                    <Text style={styles.totalUsdVal}>{selectedCompra && formatUSD(selectedCompra.total_usd)}</Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total Bs:</Text>
                    <Text style={styles.totalBsVal}>{selectedCompra && formatBs(selectedCompra.total_bs)}</Text>
                  </View>
                </View>

                {selectedCompra?.factura_url && (
                  <CustomButton
                    title="Ver Factura Adjunta"
                    onPress={() => setInvoiceUrlToShow(selectedCompra.factura_url)}
                    style={styles.viewInvoiceBtn}
                  />
                )}

                {/* Acciones del dueño de la compra (Editar / Eliminar) */}
                {selectedCompra && (
                  <View style={styles.adminActionContainer}>
                    <Pressable onPress={handleStartEdit} style={[styles.adminActionBtn, styles.adminEditBtn]}>
                      <Ionicons name="create-outline" size={16} color="#f8fafc" />
                      <Text style={styles.adminActionBtnText}>Editar Compra</Text>
                    </Pressable>
                    <Pressable onPress={() => handleDeletePurchase(selectedCompra)} style={[styles.adminActionBtn, styles.adminDeleteBtn]}>
                      <Ionicons name="trash-outline" size={16} color="#ef4444" />
                      <Text style={[styles.adminActionBtnText, { color: '#ef4444' }]}>Eliminar Compra</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* ================= MODAL EDICIÓN DEL HISTORIAL ================= */}
      <Modal visible={isEditModalVisible} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleBox}>
                <Text style={styles.modalTitle}>Editar Compra Privada</Text>
                <Text style={styles.modalSubtitle}>Modificación de Gastos</Text>
              </View>
              <Pressable onPress={() => setIsEditModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color="#94a3b8" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.editScrollContent} keyboardShouldPersistTaps="handled">
              <View style={styles.editSection}>
                <Text style={styles.editSectionTitle}>Datos Generales</Text>
                <CustomInput label="Título" value={editTitle} onChangeText={setEditTitle} />
                <CustomInput label="Lugar" value={editLugar} onChangeText={setEditLugar} />
                <CustomInput label="Tasa BCV (Bs/$)" value={editTasa} onChangeText={setEditTasa} keyboardType="numeric" />
              </View>

              <View style={styles.editSection}>
                <Text style={styles.editSectionTitle}>Factura / Comprobante</Text>
                {editInvoiceUri ? (
                  <View style={styles.invoicePreviewContainer}>
                    <Image source={{ uri: editInvoiceUri }} style={styles.invoicePreviewImage} />
                    <Pressable onPress={() => setEditInvoiceUri(null)} style={styles.removeInvoiceBtn}>
                      <Ionicons name="trash-outline" size={18} color="#ef4444" />
                      <Text style={styles.removeInvoiceText}>Quitar Factura</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.invoiceButtonsContainer}>
                    <Pressable onPress={() => handleSelectEditInvoiceImage(true)} style={styles.invoiceUploadBtn}>
                      <Ionicons name="camera-outline" size={20} color="#10b981" />
                      <Text style={styles.invoiceUploadBtnText}>Cámara</Text>
                    </Pressable>
                    <Pressable onPress={() => handleSelectEditInvoiceImage(false)} style={[styles.invoiceUploadBtn, { marginLeft: 12 }]}>
                      <Ionicons name="image-outline" size={20} color="#10b981" />
                      <Text style={styles.invoiceUploadBtnText}>Galería</Text>
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={styles.editSection}>
                <Text style={styles.editSectionTitle}>Productos Registrados</Text>

                <View style={styles.addProdRow}>
                  <CustomInput placeholder="Nombre..." value={newEditProdName} onChangeText={setNewEditProdName} containerStyle={{ flex: 3, marginBottom: 0 }} />
                  <CustomInput placeholder="Cant" value={newEditProdQty} onChangeText={setNewEditProdQty} keyboardType="numeric" containerStyle={{ width: 55, marginLeft: 8, marginBottom: 0 }} />
                  <CustomInput placeholder="Precio" value={newEditProdPrice} onChangeText={setNewEditProdPrice} keyboardType="numeric" containerStyle={{ width: 75, marginLeft: 8, marginBottom: 0 }} />
                  <Pressable onPress={handleAddEditProduct} style={styles.addProdBtn}>
                    <Ionicons name="add" size={22} color="#f8fafc" />
                  </Pressable>
                </View>

                {editProducts.length === 0 ? (
                  <Text style={styles.noProdsText}>No hay artículos.</Text>
                ) : (
                  editProducts.map((prod) => (
                    <View key={prod.id} style={styles.editProdRow}>
                      <View style={styles.editProdInputs}>
                        <TextInput
                          style={styles.editProdNameInput}
                          value={prod.nombre}
                          onChangeText={(val) => handleEditProductField(prod.id, 'nombre', val)}
                        />
                        <TextInput
                          style={styles.editProdQtyInput}
                          value={prod.cantidad.toString()}
                          keyboardType="numeric"
                          onChangeText={(val) => {
                            const parsed = parseInt(val) || 0;
                            handleEditProductField(prod.id, 'cantidad', parsed);
                          }}
                        />
                        <TextInput
                          style={styles.editProdPriceInput}
                          value={prod.precio_usd.toString()}
                          keyboardType="decimal-pad"
                          onChangeText={(val) => {
                            const clean = val.replace(/[^0-9.]/g, '');
                            const parsed = parseFloat(clean) || 0;
                            handleEditProductField(prod.id, 'precio_usd', parsed);
                          }}
                        />
                      </View>
                      <Pressable onPress={() => handleRemoveEditProduct(prod.id)} style={styles.removeProdBtn}>
                        <Ionicons name="trash-outline" size={18} color="#ef4444" />
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              {isSavingEdit ? (
                <ActivityIndicator size="small" color="#10b981" style={{ marginVertical: 10 }} />
              ) : (
                <View style={styles.editActionRow}>
                  <Pressable onPress={() => setIsEditModalVisible(false)} style={[styles.editActionBtn, styles.cancelBtn]}>
                    <Text style={styles.editActionBtnText}>Cancelar</Text>
                  </Pressable>
                  <Pressable onPress={handleSaveChanges} style={[styles.editActionBtn, styles.saveBtn]}>
                    <Text style={styles.editActionBtnText}>Guardar</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL VISUALIZADOR DE FACTURA ================= */}
      <Modal visible={!!invoiceUrlToShow} animationType="fade" transparent>
        <View style={styles.invoiceModalBg}>
          <Pressable onPress={() => setInvoiceUrlToShow(null)} style={styles.invoiceCloseTop}>
            <Ionicons name="close" size={32} color="#f8fafc" />
          </Pressable>
          <View style={styles.invoiceImageWrapper}>
            {invoiceUrlToShow && (
              <Image source={{ uri: invoiceUrlToShow }} style={styles.invoiceFullScreenImage} />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  flexContainer: {
    flex: 1,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  backBtn: {
    padding: 8,
  },
  placeholderBtn: {
    width: 40,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderBottomColor: '#334155',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#10b981',
  },
  tabLabel: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  tabLabelActive: {
    color: '#10b981',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
  },
  welcomeCard: {
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeIcon: {
    marginBottom: 8,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
  },
  formCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderColor: '#334155',
    borderWidth: 1,
    width: '100%',
  },
  stepperIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: '#0f172a',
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
    height: 2,
    width: 60,
    backgroundColor: '#334155',
  },
  stepLineActive: {
    backgroundColor: '#10b981',
  },
  infoCard: {
    backgroundColor: '#1e293b',
    padding: 14,
    marginHorizontal: 20,
    borderRadius: 12,
    borderColor: '#334155',
    borderWidth: 0.5,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleInfo: {
    flex: 1,
  },
  listActiveTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  listActiveLugar: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
  },
  cancelListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 0.5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  cancelListText: {
    color: '#ef4444',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  quickProductForm: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
  },
  addProductBtn: {
    backgroundColor: '#10b981',
    height: 48,
    width: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    marginHorizontal: 20,
    marginBottom: 12,
    borderColor: '#334155',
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
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 80,
  },
  emptyProducts: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  emptyProductsText: {
    color: '#475569',
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
  noSearchText: {
    textAlign: 'center',
    color: '#64748b',
    marginTop: 20,
  },
  footerButtonContainer: {
    padding: 20,
    backgroundColor: '#0f172a',
    borderTopColor: '#1e293b',
    borderTopWidth: 0.5,
  },
  tasaRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 20,
    borderRadius: 12,
    borderColor: '#334155',
    borderWidth: 0.5,
    marginBottom: 10,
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
    fontSize: 14,
    fontWeight: '600',
  },
  tasaInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 8,
    borderColor: '#334155',
    borderWidth: 1,
    paddingHorizontal: 8,
    height: 36,
  },
  tasaTextInput: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
    width: 60,
    textAlign: 'right',
    padding: 0,
  },
  tasaUnit: {
    color: '#64748b',
    fontSize: 11,
    marginLeft: 4,
    fontWeight: '600',
  },
  footerButtonsRow: {
    flexDirection: 'row',
    padding: 20,
    borderTopColor: '#1e293b',
    borderTopWidth: 0.5,
    backgroundColor: '#0f172a',
  },
  prevBtn: {
    width: 50,
    height: 48,
    borderRadius: 12,
    borderColor: '#334155',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  totalsCardSummary: {
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 16,
    borderColor: '#334155',
    borderWidth: 0.5,
    width: '100%',
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#10b981',
    marginBottom: 14,
    textTransform: 'uppercase',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryLabel: {
    color: '#94a3b8',
    fontSize: 14,
  },
  summaryValUsd: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
  summaryValBs: {
    color: '#10b981',
    fontSize: 16,
    fontWeight: '800',
  },
  invoiceUploadCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderColor: '#334155',
    borderWidth: 0.5,
    width: '100%',
    marginBottom: 24,
  },
  uploadCardTitle: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 14,
  },
  invoiceContainer: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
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
  uploadButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  camBtn: {
    flex: 1,
    height: 90,
    borderColor: '#334155',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.3)',
  },
  camBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 6,
    fontWeight: '600',
  },
  summaryActionsRow: {
    flexDirection: 'row',
    width: '100%',
  },
  prevBtnAction: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderColor: '#334155',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prevBtnActionText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  statsContainer: {
    width: '100%',
  },
  statsCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderColor: '#334155',
    borderWidth: 0.5,
    width: '100%',
    marginBottom: 20,
  },
  statsCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10b981',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDoubleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statColLine: {
    width: 0.5,
    height: 60,
    backgroundColor: '#334155',
  },
  statColLabel: {
    color: '#94a3b8',
    fontSize: 12,
    marginBottom: 4,
  },
  statColValUsd: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
  },
  statColValBs: {
    color: '#10b981',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  noStatsText: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 12,
  },
  rankingRow: {
    marginBottom: 14,
  },
  rankHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  rankNum: {
    fontSize: 12,
    fontWeight: '800',
    color: '#10b981',
    width: 24,
  },
  rankName: {
    fontSize: 13,
    color: '#f8fafc',
    fontWeight: '600',
    flex: 1,
  },
  rankQty: {
    fontSize: 12,
    color: '#94a3b8',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#0f172a',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 3,
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(9, 13, 22, 0.7)',
    justifyContent: 'flex-end',
  },
  modalBody: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '90%',
    borderColor: '#1e293b',
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 0.5,
  },
  modalHeaderTitleBox: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f8fafc',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  centerDetails: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  metaText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  productList: {
    paddingBottom: 20,
  },
  prodItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 0.5,
  },
  prodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  prodQty: {
    color: '#10b981',
    fontWeight: '700',
    marginRight: 8,
    fontSize: 14,
  },
  prodName: {
    color: '#f8fafc',
    fontSize: 14,
  },
  prodRight: {
    alignItems: 'flex-end',
  },
  prodPrice: {
    color: '#64748b',
    fontSize: 11,
  },
  prodTotal: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  totalsCard: {
    backgroundColor: '#1e293b',
    padding: 16,
    borderRadius: 12,
    borderColor: '#334155',
    borderWidth: 0.5,
    marginBottom: 16,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  totalLabel: {
    color: '#94a3b8',
    fontSize: 13,
  },
  totalUsdVal: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
  },
  totalBsVal: {
    color: '#10b981',
    fontSize: 14,
    fontWeight: '800',
  },
  viewInvoiceBtn: {
    height: 44,
  },
  adminActionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  adminActionBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  adminEditBtn: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
    marginRight: 8,
  },
  adminDeleteBtn: {
    backgroundColor: 'transparent',
    borderColor: '#ef4444',
    marginLeft: 8,
  },
  adminActionBtnText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  editScrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  editSection: {
    marginBottom: 20,
    backgroundColor: '#1e293b',
    padding: 16,
    borderRadius: 12,
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  editSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10b981',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  invoicePreviewContainer: {
    alignItems: 'center',
    marginTop: 8,
  },
  invoicePreviewImage: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    resizeMode: 'cover',
    marginBottom: 10,
  },
  removeInvoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderWidth: 0.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  removeInvoiceText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  invoiceButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  invoiceUploadBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 42,
    backgroundColor: 'transparent',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  invoiceUploadBtnText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  addProdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  addProdBtn: {
    backgroundColor: '#10b981',
    height: 42,
    width: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  noProdsText: {
    textAlign: 'center',
    color: '#64748b',
    fontSize: 14,
    marginVertical: 12,
  },
  editProdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  editProdInputs: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  editProdNameInput: {
    flex: 3,
    color: '#f8fafc',
    fontSize: 13,
    paddingVertical: 4,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 1,
  },
  editProdQtyInput: {
    width: 50,
    color: '#f8fafc',
    fontSize: 13,
    textAlign: 'center',
    marginLeft: 8,
    paddingVertical: 4,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 1,
  },
  editProdPriceInput: {
    width: 70,
    color: '#f8fafc',
    fontSize: 13,
    textAlign: 'right',
    marginRight: 8,
    paddingVertical: 4,
    borderBottomColor: '#1e293b',
    borderBottomWidth: 1,
  },
  removeProdBtn: {
    padding: 8,
  },
  modalFooter: {
    padding: 20,
    borderTopColor: '#1e293b',
    borderTopWidth: 0.5,
    backgroundColor: '#0f172a',
  },
  editActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  editActionBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#334155',
    marginRight: 8,
  },
  saveBtn: {
    backgroundColor: '#10b981',
    marginLeft: 8,
  },
  editActionBtnText: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  invoiceModalBg: {
    flex: 1,
    backgroundColor: '#090d16',
    justifyContent: 'center',
    alignItems: 'center',
  },
  invoiceCloseTop: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 10,
  },
  invoiceImageWrapper: {
    width: '90%',
    height: '70%',
    borderRadius: 16,
    overflow: 'hidden',
    borderColor: '#334155',
    borderWidth: 1,
  },
  invoiceFullScreenImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
});
