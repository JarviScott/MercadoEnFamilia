import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Modal, ActivityIndicator, Alert, RefreshControl, FlatList, TextInput, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useGroup } from '../../context/GroupContext';
import { shoppingService } from '../../services/shoppingService';
import { Compra, ProductoCompra } from '../../types/database.types';
import { HistoryCard } from '../../components/items/HistoryCard';
import { CustomButton } from '../../components/common/CustomButton';
import { CustomInput } from '../../components/common/CustomInput';
import { formatUSD, formatBs, formatDate } from '../../utils/formatters';
import { Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { uploadInvoice } from '../../api/storage';

export const HistoryScreen: React.FC = () => {
  const isFocused = useIsFocused();
  const navigation = useNavigation();
  const { group, role } = useGroup();

  const [history, setHistory] = useState<Compra[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Detalle de Compra Modal
  const [selectedCompra, setSelectedCompra] = useState<Compra | null>(null);
  const [compraProducts, setCompraProducts] = useState<ProductoCompra[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Factura Modal
  const [invoiceUrlToShow, setInvoiceUrlToShow] = useState<string | null>(null);

  // Estados para Edición de Administrador
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editLugar, setEditLugar] = useState('');
  const [editTasa, setEditTasa] = useState('45.00');
  const [editProducts, setEditProducts] = useState<ProductoCompra[]>([]);
  const [editInvoiceUri, setEditInvoiceUri] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [editPriceTexts, setEditPriceTexts] = useState<{[key: string]: string}>({});

  // Campos para nuevo producto en edición
  const [newProdName, setNewProdName] = useState('');
  const [newProdQty, setNewProdQty] = useState('1');
  const [newProdPrice, setNewProdPrice] = useState('0.00');

  const loadHistory = async (showLoadingIndicator = true) => {
    if (!group) return;
    if (showLoadingIndicator) setIsLoading(true);
    try {
      const data = await shoppingService.getPurchaseHistory(group.id);
      setHistory(data);
    } catch (error) {
      console.error('Error al cargar historial:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isFocused && group) {
      loadHistory();
    }
  }, [isFocused, group]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadHistory(false);
  };

  const handleOpenDetails = async (compra: Compra) => {
    setSelectedCompra(compra);
    setIsLoadingDetails(true);
    try {
      const prods = await shoppingService.getPurchaseProducts(compra.id);
      setCompraProducts(prods);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudieron cargar los productos de esta compra.');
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
    
    const initialPriceTexts: {[key: string]: string} = {};
    compraProducts.forEach(p => {
      initialPriceTexts[p.id] = p.precio_usd === 0 ? '' : p.precio_usd.toString();
    });
    setEditPriceTexts(initialPriceTexts);
    
    setNewProdName('');
    setNewProdQty('1');
    setNewProdPrice('0.00');
    
    setIsEditModalVisible(true);
  };

  const handleSelectInvoiceImage = async (useCamera: boolean) => {
    try {
      const permissionResult = useCamera 
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        Alert.alert('Permiso Requerido', 'Necesitamos permisos para acceder a tu cámara o galería.');
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7,
          });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setEditInvoiceUri(result.assets[0].uri);
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'No se pudo seleccionar la imagen.');
    }
  };

  const handleEditProductField = (id: string, field: keyof ProductoCompra, value: any) => {
    setEditProducts((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          return { ...p, [field]: value };
        }
        return p;
      })
    );
  };

  const handleRemoveEditProduct = (id: string) => {
    setEditProducts((prev) => prev.filter((p) => p.id !== id));
    setEditPriceTexts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleAddEditProduct = () => {
    if (!newProdName.trim()) {
      Alert.alert('Error', 'Escribe el nombre del producto.');
      return;
    }
    const qty = parseInt(newProdQty) || 1;
    const price = parseFloat(newProdPrice) || 0;
    
    const tempId = `temp-${Date.now()}`;
    const newProd: ProductoCompra = {
      id: tempId,
      compra_id: selectedCompra!.id,
      nombre: newProdName.trim(),
      cantidad: qty,
      precio_usd: price,
      comprado: true,
      creado_en: new Date().toISOString(),
    };
    
    setEditProducts((prev) => [...prev, newProd]);
    setEditPriceTexts((prev) => ({ ...prev, [tempId]: price.toString() }));
    setNewProdName('');
    setNewProdQty('1');
    setNewProdPrice('0.00');
  };

  const handleSaveChanges = async () => {
    if (!selectedCompra) return;
    if (!editTitle.trim()) {
      Alert.alert('Error', 'El título de la compra no puede estar vacío.');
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

      // 1. Guardar los datos generales de la compra
      await shoppingService.updatePurchaseDetails(selectedCompra.id, {
        titulo: editTitle.trim(),
        lugar: editLugar.trim(),
        tasa_bcv_dia: newTasa,
        total_usd: newTotalUsd,
        total_bs: newTotalBs,
        factura_url: uploadedUrl,
      });

      // 2. Eliminar productos quitados
      const deletedProds = compraProducts.filter((p) => !editProducts.some((ep) => ep.id === p.id));
      for (const dp of deletedProds) {
        await shoppingService.deleteProduct(dp.id);
      }

      // 3. Insertar nuevos productos
      const newProds = editProducts.filter((p) => p.id.startsWith('temp-'));
      for (const np of newProds) {
        await shoppingService.addProductToCompletedPurchase(
          selectedCompra.id,
          np.nombre,
          np.cantidad,
          np.precio_usd
        );
      }

      // 4. Actualizar productos modificados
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

      Alert.alert('Éxito', 'La compra ha sido actualizada.');
      setIsEditModalVisible(false);
      setSelectedCompra(null);
      loadHistory(false);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudieron guardar los cambios.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeletePurchase = (compra: Compra) => {
    Alert.alert(
      'Eliminar Compra',
      `¿Estás seguro de que quieres eliminar la compra "${compra.titulo}"? Esta acción borrará la compra y todos sus productos permanentemente de la base de datos.`,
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
              Alert.alert('Eliminado', 'La compra ha sido eliminada con éxito.');
              loadHistory(false);
            } catch (err) {
              console.error(err);
              Alert.alert('Error', 'No se pudo eliminar la compra.');
            } finally {
              setIsLoadingDetails(false);
            }
          },
        },
      ]
    );
  };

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
        <Text style={styles.headerTitle}>Historial de Compras</Text>
        <View style={styles.placeholderBtn} />
      </View>

      {/* Listado de Historial */}
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#10b981" />
          }
        >
          {history.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={60} color="#334155" />
              <Text style={styles.emptyText}>No hay compras completadas en este grupo familiar.</Text>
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
      )}

      {/* ================= MODAL DETALLES DE COMPRA ================= */}
      <Modal visible={!!selectedCompra} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            {/* Header Modal */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleBox}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {selectedCompra?.titulo}
                </Text>
                <Text style={styles.modalSubtitle}>{selectedCompra && formatDate(selectedCompra.creado_en)}</Text>
              </View>
              <Pressable onPress={() => setSelectedCompra(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color="#94a3b8" />
              </Pressable>
            </View>

            {/* Content */}
            {isLoadingDetails ? (
              <View style={styles.centerDetails}>
                <ActivityIndicator size="large" color="#10b981" />
              </View>
            ) : (
              <View style={styles.modalContent}>
                {/* Lugar y tasa */}
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    <Ionicons name="location-outline" size={14} color="#64748b" /> {selectedCompra?.lugar}
                  </Text>
                  {selectedCompra?.tasa_bcv_dia && (
                    <Text style={styles.metaText}>
                      Tasa: {selectedCompra.tasa_bcv_dia.toFixed(2)} Bs/$
                    </Text>
                  )}
                </View>

                {/* Listado de Productos */}
                <FlatList
                  data={compraProducts}
                  keyExtractor={(item) => item.id}
                  renderItem={renderProductItem}
                  contentContainerStyle={styles.productList}
                  ListEmptyComponent={
                    <Text style={styles.emptyListText}>No hay artículos registrados</Text>
                  }
                />

                {/* Resumen de totales inferior */}
                <View style={styles.totalsCard}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total Dólares:</Text>
                    <Text style={styles.totalUsdVal}>{selectedCompra && formatUSD(selectedCompra.total_usd)}</Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total Bolívares:</Text>
                    <Text style={styles.totalBsVal}>{selectedCompra && formatBs(selectedCompra.total_bs)}</Text>
                  </View>
                </View>

                {/* Botón ver factura en modal */}
                {selectedCompra?.factura_url && (
                  <CustomButton
                    title="Ver Factura Adjunta"
                    onPress={() => setInvoiceUrlToShow(selectedCompra.factura_url)}
                    style={styles.viewInvoiceBtn}
                  />
                )}

                {/* Acciones de Administrador */}
                {role === 'admin' && selectedCompra && (
                  <View style={styles.adminActionContainer}>
                    <Pressable
                      onPress={handleStartEdit}
                      style={[styles.adminActionBtn, styles.adminEditBtn]}
                    >
                      <Ionicons name="create-outline" size={16} color="#f8fafc" />
                      <Text style={styles.adminActionBtnText}>Editar Compra</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeletePurchase(selectedCompra)}
                      style={[styles.adminActionBtn, styles.adminDeleteBtn]}
                    >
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

      {/* ================= MODAL DE EDICIÓN PARA ADMINISTRADOR ================= */}
      <Modal visible={isEditModalVisible} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ width: '100%', height: '80%', justifyContent: 'flex-end' }}
          >
            <View style={[styles.modalBody, { height: '100%' }]}>
              {/* Header Modal */}
              <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleBox}>
                <Text style={styles.modalTitle}>Editar Compra</Text>
                <Text style={styles.modalSubtitle}>Gestión de Administrador</Text>
              </View>
              <Pressable onPress={() => setIsEditModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color="#94a3b8" />
              </Pressable>
            </View>

            {/* Content Scroll */}
            <ScrollView contentContainerStyle={styles.editScrollContent} keyboardShouldPersistTaps="handled">
              {/* Datos generales */}
              <View style={styles.editSection}>
                <Text style={styles.editSectionTitle}>Datos Generales</Text>
                <CustomInput
                  label="Título de la Compra"
                  placeholder="Ej. Compras Mensuales"
                  value={editTitle}
                  onChangeText={setEditTitle}
                />
                <CustomInput
                  label="Establecimiento / Lugar"
                  placeholder="Ej. Supermercado Central"
                  value={editLugar}
                  onChangeText={setEditLugar}
                />
                <CustomInput
                  label="Tasa BCV del Día (Bs/$)"
                  placeholder="Ej. 45.00"
                  value={editTasa}
                  onChangeText={setEditTasa}
                  keyboardType="numeric"
                />
              </View>

              {/* Factura / Comprobante */}
              <View style={styles.editSection}>
                <Text style={styles.editSectionTitle}>Factura / Comprobante de Pago</Text>
                {editInvoiceUri ? (
                  <View style={styles.invoicePreviewContainer}>
                    <Image source={{ uri: editInvoiceUri }} style={styles.invoicePreviewImage} />
                    <Pressable
                      onPress={() => setEditInvoiceUri(null)}
                      style={styles.removeInvoiceBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color="#ef4444" />
                      <Text style={styles.removeInvoiceText}>Quitar Factura</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.invoiceButtonsContainer}>
                    <Pressable
                      onPress={() => handleSelectInvoiceImage(true)}
                      style={styles.invoiceUploadBtn}
                    >
                      <Ionicons name="camera-outline" size={20} color="#10b981" />
                      <Text style={styles.invoiceUploadBtnText}>Cámara</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleSelectInvoiceImage(false)}
                      style={[styles.invoiceUploadBtn, { marginLeft: 12 }]}
                    >
                      <Ionicons name="image-outline" size={20} color="#10b981" />
                      <Text style={styles.invoiceUploadBtnText}>Galería</Text>
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Listado de Productos */}
              <View style={styles.editSection}>
                <Text style={styles.editSectionTitle}>Artículos de la Compra</Text>

                {/* Formulario rápido para añadir producto en la edición */}
                <View style={styles.addProdRow}>
                  <CustomInput
                    placeholder="Nuevo artículo..."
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
                  <CustomInput
                    placeholder="Precio $"
                    value={newProdPrice}
                    onChangeText={setNewProdPrice}
                    keyboardType="numeric"
                    containerStyle={{ width: 80, marginLeft: 8, marginBottom: 0 }}
                  />
                  <Pressable onPress={handleAddEditProduct} style={styles.addProdBtn}>
                    <Ionicons name="add" size={22} color="#f8fafc" />
                  </Pressable>
                </View>

                {/* Lista de productos actuales en la edición */}
                {editProducts.length === 0 ? (
                  <Text style={styles.noProdsText}>No hay artículos en esta compra.</Text>
                ) : (
                  editProducts.map((prod) => (
                    <View key={prod.id} style={styles.editProdRow}>
                      <View style={styles.editProdInputs}>
                        <TextInput
                          style={styles.editProdNameInput}
                          value={prod.nombre}
                          onChangeText={(val) => handleEditProductField(prod.id, 'nombre', val)}
                          placeholder="Nombre..."
                          placeholderTextColor="#94a3b8"
                        />
                        <TextInput
                          style={styles.editProdQtyInput}
                          value={prod.cantidad.toString()}
                          onChangeText={(val) => {
                            const parsed = parseInt(val) || 0;
                            handleEditProductField(prod.id, 'cantidad', parsed);
                          }}
                          keyboardType="numeric"
                          placeholder="Cant"
                          placeholderTextColor="#94a3b8"
                        />
                        <TextInput
                          style={styles.editProdPriceInput}
                          value={editPriceTexts[prod.id] !== undefined ? editPriceTexts[prod.id] : (prod.precio_usd === 0 ? '' : prod.precio_usd.toString())}
                          onChangeText={(val) => {
                            const clean = val.replace(',', '.').replace(/[^0-9.]/g, '');
                            if (/^\d*\.?\d*$/.test(clean)) {
                              setEditPriceTexts(prev => ({ ...prev, [prod.id]: clean }));
                              const parsed = parseFloat(clean) || 0;
                              handleEditProductField(prod.id, 'precio_usd', parsed);
                            }
                          }}
                          keyboardType="decimal-pad"
                          placeholder="Precio $"
                          placeholderTextColor="#94a3b8"
                        />
                      </View>
                      <Pressable
                        onPress={() => handleRemoveEditProduct(prod.id)}
                        style={styles.removeProdBtn}
                      >
                        <Ionicons name="trash-outline" size={18} color="#ef4444" />
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>

            {/* Footer Modal Acciones */}
            <View style={styles.modalFooter}>
              {isSavingEdit ? (
                <ActivityIndicator size="small" color="#10b981" style={{ marginVertical: 10 }} />
              ) : (
                <View style={styles.editActionRow}>
                  <Pressable
                    onPress={() => setIsEditModalVisible(false)}
                    style={[styles.editActionBtn, styles.cancelBtn]}
                  >
                    <Text style={styles.editActionBtnText}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveChanges}
                    style={[styles.editActionBtn, styles.saveBtn]}
                  >
                    <Text style={styles.editActionBtnText}>Guardar Cambios</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>

      {/* ================= MODAL VISUALIZADOR DE FACTURA ================= */}
      <Modal visible={!!invoiceUrlToShow} animationType="fade" transparent>
        <View style={styles.invoiceModalBg}>
          <Pressable 
            onPress={() => {
              setInvoiceUrlToShow(null);
              setIsZoomed(false);
            }} 
            style={styles.invoiceCloseTop}
          >
            <Ionicons name="close" size={32} color="#f8fafc" />
          </Pressable>
          
          <View style={styles.invoiceContentContainer}>
            {isZoomed ? (
              <ScrollView
                horizontal={true}
                showsHorizontalScrollIndicator={true}
                showsVerticalScrollIndicator={true}
                style={{ width: '100%', height: '100%' }}
              >
                <ScrollView
                  showsVerticalScrollIndicator={true}
                >
                  <Pressable 
                    onPress={() => setIsZoomed(false)} 
                    style={styles.invoiceImageWrapperZoomed}
                  >
                    {invoiceUrlToShow && (
                      <Image 
                        source={{ uri: invoiceUrlToShow }} 
                        style={styles.invoiceZoomedImage} 
                        resizeMode="contain"
                      />
                    )}
                  </Pressable>
                </ScrollView>
              </ScrollView>
            ) : (
              <Pressable 
                onPress={() => setIsZoomed(true)} 
                style={styles.invoiceImageWrapper}
              >
                {invoiceUrlToShow && (
                  <Image 
                    source={{ uri: invoiceUrlToShow }} 
                    style={styles.invoiceFullScreenImage} 
                    resizeMode="contain"
                  />
                )}
              </Pressable>
            )}
          </View>

          <Text style={styles.zoomInstructions}>
            {isZoomed ? 'Toca la imagen para reducir vista 🔍' : 'Toca la imagen para hacer zoom 🔍'}
          </Text>
        </View>
      </Modal>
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
  backBtn: {
    padding: 8,
  },
  placeholderBtn: {
    width: 40,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc', // Slate-50
  },
  scrollContent: {
    padding: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 16,
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Modal de Detalle
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'flex-end',
  },
  modalBody: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '80%',
    borderColor: '#334155',
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalHeaderTitleBox: {
    flex: 1,
    marginRight: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 2,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748b',
  },
  closeBtn: {
    padding: 4,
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
    alignItems: 'center',
    paddingVertical: 10,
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
    fontSize: 14,
    marginRight: 8,
    minWidth: 28,
  },
  prodName: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '500',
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
    fontWeight: '600',
  },
  emptyListText: {
    color: '#64748b',
    textAlign: 'center',
    marginVertical: 20,
  },
  totalsCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    borderColor: '#334155',
    borderWidth: 0.5,
    marginBottom: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  totalLabel: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  totalUsdVal: {
    color: '#10b981',
    fontSize: 15,
    fontWeight: '700',
  },
  totalBsVal: {
    color: '#f59e0b',
    fontSize: 15,
    fontWeight: '700',
  },
  viewInvoiceBtn: {
    height: 44,
  },
  // Acciones de Administrador en el modal del historial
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
    paddingBottom: 280, // Aumentado para permitir hacer scroll y ver productos bajo el teclado
  },
  editSection: {
    marginBottom: 20,
    backgroundColor: '#1e293b', // Slate-800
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
  // Modal de Factura Full Screen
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
  invoiceImageWrapperZoomed: {
    width: Dimensions.get('window').width * 2,
    height: Dimensions.get('window').height * 1.5,
  },
  invoiceZoomedImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  invoiceContentContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomInstructions: {
    position: 'absolute',
    bottom: 40,
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    overflow: 'hidden',
  },
});
