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
   * Actualiza la tasa BCV de una compra activa.
   */
  updatePurchaseTasa: async (compraId: string, tasaBcv: number): Promise<void> => {
    try {
      const { error } = await supabase
        .from('compras')
        .update({ tasa_bcv_dia: tasaBcv })
        .eq('id', compraId);

      if (error) throw error;
    } catch (error) {
      console.error('Error al actualizar la tasa de la compra:', error);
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

  /**
   * Obtiene las estadísticas de compras completadas del grupo familiar (gasto mensual y productos más comprados).
   */
  getGroupStats: async (grupoId: string): Promise<{
    topProducts: { nombre: string; cantidad: number; count: number }[];
    monthlySpent: { currentMonth: number; prevMonth: number };
    monthlySpentBs: { currentMonth: number; prevMonth: number };
  }> => {
    try {
      // 1. Obtener todas las compras completadas del grupo
      const { data: compras, error: comprasError } = await supabase
        .from('compras')
        .select('id, total_usd, total_bs, creado_en')
        .eq('grupo_id', grupoId)
        .eq('estado', 'completada');

      if (comprasError) throw comprasError;

      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonthIndex = now.getMonth(); // 0-11

      let spentCurrent = 0;
      let spentPrev = 0;
      let spentCurrentBs = 0;
      let spentPrevBs = 0;

      const completedIds: string[] = [];

      (compras || []).forEach((c) => {
        completedIds.push(c.id);
        const date = new Date(c.creado_en);
        const y = date.getFullYear();
        const m = date.getMonth();

        if (y === currentYear && m === currentMonthIndex) {
          spentCurrent += c.total_usd;
          spentCurrentBs += c.total_bs;
        } else {
          // Chequear si es el mes anterior
          const targetMonth = currentMonthIndex === 0 ? 11 : currentMonthIndex - 1;
          const targetYear = currentMonthIndex === 0 ? currentYear - 1 : currentYear;
          if (y === targetYear && m === targetMonth) {
            spentPrev += c.total_usd;
            spentPrevBs += c.total_bs;
          }
        }
      });

      // 2. Obtener los productos correspondientes a estas compras completadas
      const topProducts: { nombre: string; cantidad: number; count: number }[] = [];

      if (completedIds.length > 0) {
        const { data: products, error: productsError } = await supabase
          .from('productos_compra')
          .select('nombre, cantidad, comprado')
          .in('compra_id', completedIds)
          .eq('comprado', true);

        if (productsError) throw productsError;

        // Agrupar productos por nombre en minúsculas y sumar cantidades
        const prodMap: { [key: string]: { originalName: string; cantidad: number; count: number } } = {};
        (products || []).forEach((p) => {
          const key = p.nombre.toLowerCase().trim();
          if (prodMap[key]) {
            prodMap[key].cantidad += p.cantidad;
            prodMap[key].count += 1;
          } else {
            prodMap[key] = {
              originalName: p.nombre,
              cantidad: p.cantidad,
              count: 1,
            };
          }
        });

        // Ordenar por cantidad y tomar top 5
        const sorted = Object.values(prodMap)
          .map((item) => ({
            nombre: item.originalName,
            cantidad: item.cantidad,
            count: item.count,
          }))
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 5);

        topProducts.push(...sorted);
      }

      return {
        topProducts,
        monthlySpent: {
          currentMonth: spentCurrent,
          prevMonth: spentPrev,
        },
        monthlySpentBs: {
          currentMonth: spentCurrentBs,
          prevMonth: spentPrevBs,
        },
      };
    } catch (error) {
      console.error('Error al calcular estadísticas:', error);
      throw error;
    }
  },

  /**
   * Actualiza los detalles de una compra (para edición de admin).
   */
  updatePurchaseDetails: async (
    compraId: string,
    updates: Partial<Omit<Compra, 'id' | 'creado_en'>>
  ): Promise<Compra> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .update(updates)
        .eq('id', compraId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al actualizar detalles de compra:', error);
      throw error;
    }
  },

  /**
   * Añade un producto comprado directamente a una compra ya archivada.
   */
  addProductToCompletedPurchase: async (
    compraId: string,
    nombre: string,
    cantidad: number,
    precioUsd: number
  ): Promise<ProductoCompra> => {
    try {
      const { data, error } = await supabase
        .from('productos_compra')
        .insert({
          compra_id: compraId,
          nombre,
          cantidad,
          precio_usd: precioUsd,
          comprado: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al añadir producto a compra completada:', error);
      throw error;
    }
  },

  /**
   * Elimina permanentemente una compra y todos sus productos relacionados.
   */
  deletePurchaseFromDb: async (compraId: string): Promise<void> => {
    try {
      // Eliminar productos relacionados primero
      await supabase.from('productos_compra').delete().eq('compra_id', compraId);
      // Eliminar compra
      const { error } = await supabase.from('compras').delete().eq('id', compraId);
      if (error) throw error;
    } catch (error) {
      console.error('Error al eliminar compra de la DB:', error);
      throw error;
    }
  },

  /**
   * Obtiene la compra privada activa (grupo_id = NULL) de un usuario.
   */
  getActivePrivatePurchase: async (userId: string): Promise<Compra | null> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .select('*')
        .is('grupo_id', null)
        .eq('creado_por', userId)
        .eq('estado', 'pendiente')
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al obtener compra privada activa:', error);
      throw error;
    }
  },

  /**
   * Crea una nueva lista de compra privada activa.
   */
  createPrivatePurchaseList: async (
    titulo: string,
    lugar: string,
    userId: string
  ): Promise<Compra> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .insert({
          grupo_id: null as any,
          titulo,
          lugar,
          estado: 'pendiente',
          creado_por: userId,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error al crear lista privada:', error);
      throw error;
    }
  },

  /**
   * Obtiene el historial de compras privadas completadas de un usuario.
   */
  getPrivatePurchaseHistory: async (userId: string): Promise<Compra[]> => {
    try {
      const { data, error } = await supabase
        .from('compras')
        .select('*')
        .is('grupo_id', null)
        .eq('creado_por', userId)
        .eq('estado', 'completada')
        .order('creado_en', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error al obtener historial privado:', error);
      throw error;
    }
  },

  /**
   * Obtiene estadísticas de gastos privados del usuario.
   */
  getPrivateStats: async (
    userId: string
  ): Promise<{ topProducts: any[]; monthlySpent: any; monthlySpentBs: any }> => {
    try {
      // 1. Obtener todas las compras privadas completadas del usuario
      const { data: purchases, error } = await supabase
        .from('compras')
        .select('*')
        .is('grupo_id', null)
        .eq('creado_por', userId)
        .eq('estado', 'completada');

      if (error) throw error;

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      let prevMonth = currentMonth - 1;
      let prevYear = currentYear;
      if (prevMonth < 0) {
        prevMonth = 11;
        prevYear = currentYear - 1;
      }

      let spentCurrent = 0;
      let spentPrev = 0;
      let spentCurrentBs = 0;
      let spentPrevBs = 0;

      const completedIds: string[] = [];

      (purchases || []).forEach((compra) => {
        completedIds.push(compra.id);
        const date = new Date(compra.creado_en);
        const m = date.getMonth();
        const y = date.getFullYear();

        if (m === currentMonth && y === currentYear) {
          spentCurrent += compra.total_usd;
          spentCurrentBs += compra.total_bs;
        } else if (m === prevMonth && y === prevYear) {
          spentPrev += compra.total_usd;
          spentPrevBs += compra.total_bs;
        }
      });

      const topProducts: any[] = [];

      if (completedIds.length > 0) {
        const { data: products, error: productsError } = await supabase
          .from('productos_compra')
          .select('nombre, cantidad, comprado')
          .in('compra_id', completedIds)
          .eq('comprado', true);

        if (productsError) throw productsError;

        const prodMap: { [key: string]: { originalName: string; cantidad: number; count: number } } = {};
        (products || []).forEach((p) => {
          const key = p.nombre.toLowerCase().trim();
          if (prodMap[key]) {
            prodMap[key].cantidad += p.cantidad;
            prodMap[key].count += 1;
          } else {
            prodMap[key] = {
              originalName: p.nombre,
              cantidad: p.cantidad,
              count: 1,
            };
          }
        });

        const sorted = Object.values(prodMap)
          .map((item) => ({
            nombre: item.originalName,
            cantidad: item.cantidad,
            count: item.count,
          }))
          .sort((a, b) => b.cantidad - a.cantidad)
          .slice(0, 5);

        topProducts.push(...sorted);
      }

      return {
        topProducts,
        monthlySpent: {
          currentMonth: spentCurrent,
          prevMonth: spentPrev,
        },
        monthlySpentBs: {
          currentMonth: spentCurrentBs,
          prevMonth: spentPrevBs,
        },
      };
    } catch (error) {
      console.error('Error al obtener estadísticas privadas:', error);
      throw error;
    }
  },
};
