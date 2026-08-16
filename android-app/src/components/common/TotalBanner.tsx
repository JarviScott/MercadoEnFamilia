import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatUSD, formatBs } from '../../utils/formatters';

interface TotalBannerProps {
  totalUsd: number;
  totalBs: number;
  tasaBcv: number;
}

export const TotalBanner: React.FC<TotalBannerProps> = ({ totalUsd, totalBs, tasaBcv }) => {
  return (
    <View style={styles.bannerContainer}>
      <View style={styles.row}>
        <View style={styles.currencyBlock}>
          <Text style={styles.label}>Total en Dólares</Text>
          <Text style={styles.usdValue}>{formatUSD(totalUsd)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.currencyBlock}>
          <Text style={styles.label}>Total en Bolívares</Text>
          <Text style={styles.bsValue}>{formatBs(totalBs)}</Text>
        </View>
      </View>
      {tasaBcv > 0 && (
        <View style={styles.rateRow}>
          <Text style={styles.rateText}>
            Tasa BCV del día: <Text style={styles.rateHighlight}>{formatBs(tasaBcv).replace('Bs. ', '')} Bs/$</Text>
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 16,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  currencyBlock: {
    flex: 1,
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    color: '#94a3b8', // Slate-400
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  usdValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#10b981', // Emerald-500
  },
  bsValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f59e0b', // Amber-500
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: '#334155', // Slate-700
  },
  rateRow: {
    marginTop: 10,
    borderTopColor: '#334155',
    borderTopWidth: 1,
    paddingTop: 8,
    alignItems: 'center',
  },
  rateText: {
    fontSize: 12,
    color: '#64748b', // Slate-500
  },
  rateHighlight: {
    color: '#94a3b8', // Slate-400
    fontWeight: '600',
  },
});
