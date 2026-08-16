import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProductoCompra } from '../../types/database.types';

interface ProductItemRowProps {
  product: ProductoCompra;
  step: 1 | 2;
  onToggleComprado?: (id: string, comprado: boolean) => void;
  onChangePrecio?: (id: string, precio: number) => void;
  onDelete?: (id: string) => void;
}

export const ProductItemRow: React.FC<ProductItemRowProps> = ({
  product,
  step,
  onToggleComprado,
  onChangePrecio,
  onDelete,
}) => {
  const [precioInput, setPrecioInput] = useState(product.precio_usd === 0 ? '' : product.precio_usd.toString());

  // Sincronizar el input si el valor del producto cambia externamente
  useEffect(() => {
    // Evitar sobreescribir si el usuario está editando y el input termina en punto
    if (precioInput.endsWith('.') || precioInput === '.') {
      return;
    }
    const parsedLocal = parseFloat(precioInput);
    if (product.precio_usd !== parsedLocal) {
      setPrecioInput(product.precio_usd === 0 ? '' : product.precio_usd.toString());
    }
  }, [product.precio_usd]);

  const handlePriceChange = (text: string) => {
    // Reemplazar coma por punto para soportar ambos separadores
    const sanitizedText = text.replace(',', '.');
    // Permitir solo números y un punto decimal
    if (/^\d*\.?\d*$/.test(sanitizedText)) {
      setPrecioInput(sanitizedText);
      const parsedPrice = parseFloat(sanitizedText);
      if (onChangePrecio) {
        onChangePrecio(product.id, isNaN(parsedPrice) ? 0 : parsedPrice);
      }
    }
  };

  return (
    <View style={[styles.container, product.comprado && step === 2 && styles.compradoContainer]}>
      {step === 1 ? (
        // --- VISTA PASO 1: PLANIFICACIÓN ---
        <View style={styles.step1Row}>
          <View style={styles.quantityBadge}>
            <Text style={styles.quantityText}>{product.cantidad}x</Text>
          </View>
          <Text style={styles.productNameStep1} numberOfLines={1}>
            {product.nombre}
          </Text>
          {onDelete && (
            <Pressable onPress={() => onDelete(product.id)} style={styles.deleteButton}>
              <Ionicons name="trash-outline" size={20} color="#ef4444" />
            </Pressable>
          )}
        </View>
      ) : (
        // --- VISTA PASO 2: CARRITO EN VIVO ---
        <View style={styles.step2Row}>
          {/* Checkbox */}
          <Pressable
            onPress={() => onToggleComprado && onToggleComprado(product.id, !product.comprado)}
            style={styles.checkbox}
          >
            <Ionicons
              name={product.comprado ? 'checkbox' : 'square-outline'}
              size={24}
              color={product.comprado ? '#10b981' : '#64748b'}
            />
          </Pressable>

          {/* Información del Producto */}
          <View style={styles.productInfo}>
            <Text
              style={[
                styles.productNameStep2,
                product.comprado && styles.strikethroughText,
              ]}
              numberOfLines={1}
            >
              {product.nombre}
            </Text>
            <Text style={styles.qtyLabel}>{product.cantidad} unidades</Text>
          </View>

          {/* Input de Precio */}
          <View style={styles.priceInputContainer}>
            <Text style={styles.dollarSign}>$</Text>
            <TextInput
              style={[styles.priceInput, product.comprado && styles.priceInputActive]}
              placeholder="0.00"
              placeholderTextColor="#475569"
              keyboardType="decimal-pad"
              value={precioInput}
              onChangeText={handlePriceChange}
            />
          </View>

          {/* Eliminar */}
          {onDelete && (
            <Pressable onPress={() => onDelete(product.id)} style={styles.deleteButtonStep2}>
              <Ionicons name="trash-outline" size={18} color="#ef4444" />
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
  },
  compradoContainer: {
    borderColor: '#065f46', // Borde verde oscuro
    backgroundColor: '#0f172a', // Fondo más oscuro (Slate-900)
  },
  // Paso 1
  step1Row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quantityBadge: {
    backgroundColor: '#334155', // Slate-700
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 12,
    minWidth: 40,
    alignItems: 'center',
  },
  quantityText: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  productNameStep1: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#f8fafc',
  },
  deleteButton: {
    padding: 4,
    marginLeft: 8,
  },
  // Paso 2
  step2Row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    marginRight: 10,
    padding: 2,
  },
  productInfo: {
    flex: 1,
    marginRight: 8,
  },
  productNameStep2: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 2,
  },
  strikethroughText: {
    textDecorationLine: 'line-through',
    color: '#64748b', // Slate-500
  },
  qtyLabel: {
    fontSize: 12,
    color: '#64748b', // Slate-500
  },
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a', // Slate-900
    borderRadius: 8,
    borderColor: '#334155',
    borderWidth: 1,
    width: 80,
    height: 38,
    paddingHorizontal: 8,
  },
  dollarSign: {
    color: '#64748b',
    fontSize: 14,
    fontWeight: '600',
    marginRight: 2,
  },
  priceInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
    padding: 0, // Remover padding interno en Android
  },
  priceInputActive: {
    color: '#10b981', // Verde esmeralda si ya está marcado
  },
  deleteButtonStep2: {
    padding: 4,
    marginLeft: 8,
  },
});
