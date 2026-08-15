import { supabase } from '../api/supabase';
import { Compra, ProductoCompra } from '../types/database.types';

export const shoppingService = {
  /**
   * Obtiene la compra activa (estado = 'pendiente') para un grupo familiar.
   * @param grupoId ID del grupo familiar
   */
  getActivePurchase: async (grupoId: string): Promise<Compra | null> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .select('*')
        .eq('grupo_id', grupoId)
        .eq('estado', 'pendiente')
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al obtener la compra activa:', error);
      throw error;
    }
  },

  /**
   * Crea una nueva lista de compra activa (estado = 'pendiente').
   */
  createPurchaseList: async (
    grupoId: string,
    titulo: string,
    lugar: string,
    userId: string
  ): Promise<Compra> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .insert({
          grupo_id: grupoId,
          titulo,
          lugar,
          estado: 'pendiente',
          creado_por: userId,
          total_usd: 0,
          total_bs: 0,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al crear la lista de compra:', error);
      throw error;
    }
  },

  /**
   * Cancela la compra activa actual.
   */
  cancelPurchaseList: async (compraId: string): Promise<void> => {
    try {
      const { error } = await supabase
        .from('compras')
        .update({ estado: 'cancelada' })
        .eq('id', compraId);

      if (error) throw error;
    } catch (error) {
      console.error('Error al cancelar la lista de compra:', error);
      throw error;
    }
  },

  /**
   * Obtiene todos los productos asociados a una compra.
   */
  getPurchaseProducts: async (compraId: string): Promise<ProductoCompra[]> => {
    try {
      const { data, error } = await supabase
        .from('productos_compra')
        .select('*')
        .eq('compra_id', compraId)
        .order('creado_en', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error al obtener productos de la compra:', error);
      throw error;
    }
  },

  /**
   * Agrega un producto a la lista de compra activa.
   */
  addProductToPurchase: async (
    compraId: string,
    nombre: string,
    cantidad: number
  ): Promise<ProductoCompra> => {
    try {
      const { data, error } = await supabase
        .from('productos_compra')
        .insert({
          compra_id: compraId,
          nombre,
          cantidad,
          precio_usd: 0,
          comprado: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al agregar producto:', error);
      throw error;
    }
  },

  /**
   * Actualiza el estado o atributos de un producto (ej. marcar comprado, editar precio o cantidad).
   */
  updateProduct: async (
    productoId: string,
    updates: Partial<Omit<ProductoCompra, 'id' | 'compra_id' | 'creado_en'>>
  ): Promise<ProductoCompra> => {
    try {
      const { data, error } = await supabase
        .from('productos_compra')
        .update(updates)
        .eq('id', productoId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al actualizar el producto:', error);
      throw error;
    }
  },

  /**
   * Elimina un producto de la lista de compras.
   */
  deleteProduct: async (productoId: string): Promise<void> => {
    try {
      const { error } = await supabase
        .from('productos_compra')
        .delete()
        .eq('id', productoId);

      if (error) throw error;
    } catch (error) {
      console.error('Error al eliminar producto:', error);
      throw error;
    }
  },

  /**
   * Finaliza la compra y la marca como 'completada'.
   */
  completePurchase: async (
    compraId: string,
    tasaBcv: number,
    totalUsd: number,
    totalBs: number,
    facturaUrl: string | null
  ): Promise<void> => {
    try {
      const { error } = await supabase
        .from('compras')
        .update({
          estado: 'completada',
          tasa_bcv_dia: tasaBcv,
          total_usd: totalUsd,
          total_bs: totalBs,
          factura_url: facturaUrl,
        })
        .eq('id', compraId);

      if (error) throw error;
    } catch (error) {
      console.error('Error al finalizar la compra:', error);
      throw error;
    }
  },

  /**
   * Obtiene el historial de compras completadas de un grupo familiar.
   */
  getPurchaseHistory: async (grupoId: string): Promise<Compra[]> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .select('*')
        .eq('grupo_id', grupoId)
        .eq('estado', 'completada')
        .order('creado_en', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error al obtener historial de compras:', error);
      throw error;
    }
  },
};
