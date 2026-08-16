import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useGroup } from '../../context/GroupContext';
import { shoppingService } from '../../services/shoppingService';
import { formatUSD, formatBs } from '../../utils/formatters';

interface TopProduct {
  nombre: string;
  cantidad: number;
  count: number;
}

export const GroupStatsScreen: React.FC = () => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { group } = useGroup();

  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [monthlySpent, setMonthlySpent] = useState({ currentMonth: 0, prevMonth: 0 });
  const [monthlySpentBs, setMonthlySpentBs] = useState({ currentMonth: 0, prevMonth: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadStats = async (showLoading = true) => {
    if (!group) return;
    if (showLoading) setIsLoading(true);
    try {
      const stats = await shoppingService.getGroupStats(group.id);
      setTopProducts(stats.topProducts);
      setMonthlySpent(stats.monthlySpent);
      setMonthlySpentBs(stats.monthlySpentBs);
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isFocused && group) {
      loadStats();
    }
  }, [isFocused, group]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadStats(false);
  };

  // Encontrar el valor máximo de cantidad para escalar las barras de progreso
  const maxQuantity = topProducts.length > 0 ? Math.max(...topProducts.map((p) => p.cantidad)) : 1;

  // Formatear el porcentaje de diferencia entre meses
  const getPercentageChange = () => {
    if (monthlySpent.prevMonth === 0) {
      return monthlySpent.currentMonth > 0 ? '+100%' : '0%';
    }
    const diff = ((monthlySpent.currentMonth - monthlySpent.prevMonth) / monthlySpent.prevMonth) * 100;
    return `${diff > 0 ? '+' : ''}${diff.toFixed(0)}%`;
  };

  const isMoreSpent = monthlySpent.currentMonth > monthlySpent.prevMonth;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back-outline" size={24} color="#10b981" />
        </Pressable>
        <Text style={styles.headerTitle}>Estadísticas</Text>
        <View style={styles.placeholderBtn} />
      </View>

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
          {/* Comparativa mensual de gastos */}
          <Text style={styles.sectionTitle}>Resumen de Gastos</Text>
          <View style={styles.statsCard}>
            <View style={styles.spentRow}>
              <View style={styles.spentBlock}>
                <Text style={styles.spentLabel}>Mes Actual</Text>
                <Text style={styles.spentUsdValue}>{formatUSD(monthlySpent.currentMonth)}</Text>
                <Text style={styles.spentBsValue}>{formatBs(monthlySpentBs.currentMonth)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.spentBlock}>
                <Text style={styles.spentLabel}>Mes Anterior</Text>
                <Text style={styles.spentUsdPrevValue}>{formatUSD(monthlySpent.prevMonth)}</Text>
                <Text style={styles.spentBsPrevValue}>{formatBs(monthlySpentBs.prevMonth)}</Text>
              </View>
            </View>

            {/* Comparación y Tendencia */}
            <View style={styles.trendRow}>
              <View style={[styles.trendBadge, isMoreSpent ? styles.trendBadgeRed : styles.trendBadgeGreen]}>
                <Ionicons
                  name={isMoreSpent ? 'trending-up' : 'trending-down'}
                  size={16}
                  color={isMoreSpent ? '#f87171' : '#34d399'}
                  style={styles.trendIcon}
                />
                <Text style={[styles.trendText, isMoreSpent ? styles.trendTextRed : styles.trendTextGreen]}>
                  {getPercentageChange()} {isMoreSpent ? 'más' : 'menos'} que el mes anterior
                </Text>
              </View>
            </View>
          </View>

          {/* Ranking de Productos */}
          <Text style={styles.sectionTitle}>Top 5 Productos más Comprados</Text>
          <View style={styles.rankingContainer}>
            {topProducts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="stats-chart-outline" size={40} color="#334155" />
                <Text style={styles.emptyText}>
                  Aún no hay compras completadas suficientes para generar estadísticas.
                </Text>
              </View>
            ) : (
              topProducts.map((prod, index) => {
                const percentage = (prod.cantidad / maxQuantity) * 100;
                return (
                  <View key={prod.nombre} style={styles.rankingItem}>
                    <View style={styles.rankingHeader}>
                      <View style={styles.rankingLabelRow}>
                        <Text style={styles.rankingIndex}>#{index + 1}</Text>
                        <Text style={styles.rankingName} numberOfLines={1}>
                          {prod.nombre}
                        </Text>
                      </View>
                      <Text style={styles.rankingQty}>
                        {prod.cantidad} {prod.cantidad === 1 ? 'unidad' : 'unidades'}
                      </Text>
                    </View>
                    {/* Barra de progreso */}
                    <View style={styles.progressBarBg}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${percentage}%` },
                          index === 0 && styles.barGold,
                          index === 1 && styles.barSilver,
                          index === 2 && styles.barBronze,
                        ]}
                      />
                    </View>
                    <Text style={styles.boughtCount}>
                      Comprado en {prod.count} {prod.count === 1 ? 'lista' : 'listas'} de compras
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 12,
    marginTop: 10,
  },
  statsCard: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 16,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  spentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  spentBlock: {
    flex: 1,
    alignItems: 'center',
  },
  spentLabel: {
    fontSize: 11,
    color: '#94a3b8',
    textTransform: 'uppercase',
    fontWeight: '600',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  spentUsdValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#10b981', // Emerald-500
  },
  spentBsValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f59e0b', // Amber-500
    marginTop: 2,
  },
  spentUsdPrevValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#94a3b8', // Slate-400
  },
  spentBsPrevValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b', // Slate-500
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 50,
    backgroundColor: '#334155',
  },
  trendRow: {
    borderTopColor: '#334155',
    borderTopWidth: 0.5,
    paddingTop: 12,
    alignItems: 'center',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  trendBadgeRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 0.5,
  },
  trendBadgeGreen: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
    borderWidth: 0.5,
  },
  trendIcon: {
    marginRight: 6,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  trendTextRed: {
    color: '#f87171', // Rojo claro
  },
  trendTextGreen: {
    color: '#34d399', // Verde claro
  },
  // Ranking
  rankingContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    borderColor: '#334155',
    borderWidth: 1,
    marginBottom: 40,
  },
  rankingItem: {
    marginBottom: 16,
  },
  rankingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  rankingLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rankingIndex: {
    fontSize: 14,
    fontWeight: '800',
    color: '#10b981',
    marginRight: 6,
    minWidth: 24,
  },
  rankingName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
  },
  rankingQty: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#0f172a',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 4,
  },
  barGold: {
    backgroundColor: '#f59e0b', // Dorado para el #1
  },
  barSilver: {
    backgroundColor: '#34d399', // Verde claro para #2
  },
  barBronze: {
    backgroundColor: '#10b981', // Verde esmeralda para #3
  },
  boughtCount: {
    fontSize: 11,
    color: '#64748b',
    marginLeft: 30,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 10,
    textAlign: 'center',
    lineHeight: 18,
  },
});
