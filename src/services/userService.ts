import { supabase } from '../api/supabase';
import { Usuario } from '../types/database.types';

export const userService = {
  /**
   * Obtiene la lista de usuarios que no pertenecen a ningún grupo familiar.
   */
  getUsersWithoutGroup: async (): Promise<Usuario[]> => {
    try {
      // 1. Obtener todos los IDs de usuarios que ya están en algún grupo
      const { data: members, error: membersError } = await supabase
        .from('miembros_grupo')
        .select('usuario_id');

      if (membersError) throw membersError;

      const memberIds = members ? members.map((m) => m.usuario_id) : [];

      // 2. Obtener todos los usuarios registrados
      const { data: users, error: usersError } = await supabase
        .from('usuarios')
        .select('*');

      if (usersError) throw usersError;

      // 3. Filtrar los usuarios que no pertenecen a ningún grupo
      return users ? users.filter((u) => !memberIds.includes(u.id)) : [];
    } catch (error) {
      console.error('Error en getUsersWithoutGroup:', error);
      throw error;
    }
  },

  /**
   * Obtiene los datos del perfil de un usuario específico.
   */
  getUserProfile: async (userId: string): Promise<Usuario> => {
    const { data, error } = await supabase
      .from('usuarios')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) throw error;
    return data;
  },
};
