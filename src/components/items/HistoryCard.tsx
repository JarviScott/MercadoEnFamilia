import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Compra } from '../../types/database.types';
import { formatUSD, formatBs, formatDate } from '../../utils/formatters';

interface HistoryCardProps {
  compra: Compra;
  onPress: () => void;
  onViewInvoice: () => void;
}

export const HistoryCard: React.FC<HistoryCardProps> = ({ compra, onPress, onViewInvoice }) => {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {/* Cabecera de la Tarjeta */}
      <View style={styles.header}>
        <View style={styles.titleCol}>
          <Text style={styles.title} numberOfLines={1}>
            {compra.titulo}
          </Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color="#64748b" />
            <Text style={styles.location} numberOfLines={1}>
              {compra.lugar}
            </Text>
          </View>
        </View>
        {compra.factura_url && (
          <Pressable onPress={onViewInvoice} style={styles.invoiceBadge}>
            <Ionicons name="receipt-outline" size={16} color="#10b981" />
            <Text style={styles.invoiceText}>Factura</Text>
          </Pressable>
        )}
      </View>

      {/* Fecha */}
      <Text style={styles.date}>{formatDate(compra.creado_en)}</Text>

      {/* Resumen de Montos */}
      <View style={styles.totalsContainer}>
        <View style={styles.totalBlock}>
          <Text style={styles.totalLabel}>Monto USD</Text>
          <Text style={styles.usdText}>{formatUSD(compra.total_usd)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.totalBlock}>
          <Text style={styles.totalLabel}>Monto Bs</Text>
          <Text style={styles.bsText}>{formatBs(compra.total_bs)}</Text>
        </View>
      </View>

      {/* Indicador de más detalles */}
      <View style={styles.footer}>
        <Text style={styles.viewDetailsText}>Ver productos comprados</Text>
        <Ionicons name="chevron-forward" size={14} color="#64748b" />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  titleCol: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc', // Slate-50
    marginBottom: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  location: {
    fontSize: 12,
    color: '#64748b', // Slate-500
    marginLeft: 4,
  },
  invoiceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#065f46', // Emerald-900 (Transparente o sólido oscuro)
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderColor: '#059669',
    borderWidth: 0.5,
  },
  invoiceText: {
    fontSize: 11,
    color: '#34d399', // Emerald-300
    fontWeight: '600',
    marginLeft: 4,
  },
  date: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 14,
  },
  totalsContainer: {
    flexDirection: 'row',
    backgroundColor: '#0f172a', // Slate-900
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  totalBlock: {
    flex: 1,
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 10,
    color: '#64748b',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  usdText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981', // Emerald-500
  },
  bsText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f59e0b', // Amber-500
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: '#334155',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopColor: '#334155',
    borderTopWidth: 0.5,
    paddingTop: 8,
  },
  viewDetailsText: {
    fontSize: 12,
    color: '#64748b',
  },
});
