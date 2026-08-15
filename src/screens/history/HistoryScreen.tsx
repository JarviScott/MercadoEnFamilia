import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Modal, ActivityIndicator, Alert, RefreshControl, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useGroup } from '../../context/GroupContext';
import { shoppingService } from '../../services/shoppingService';
import { Compra, ProductoCompra } from '../../types/database.types';
import { HistoryCard } from '../../components/items/HistoryCard';
import { CustomButton } from '../../components/common/CustomButton';
import { formatUSD, formatBs, formatDate } from '../../utils/formatters';
import { Image } from 'react-native';

export const HistoryScreen: React.FC = () => {
  const isFocused = useIsFocused();
  const navigation = useNavigation();
  const { group } = useGroup();

  const [history, setHistory] = useState<Compra[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Detalle de Compra Modal
  const [selectedCompra, setSelectedCompra] = useState<Compra | null>(null);
  const [compraProducts, setCompraProducts] = useState<ProductoCompra[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Factura Modal
  const [invoiceUrlToShow, setInvoiceUrlToShow] = useState<string | null>(null);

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
              </View>
            )}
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
});
