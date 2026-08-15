import { supabase } from '../api/supabase';
import { Usuario } from '../types/database.types';

export interface GroupMemberDetail {
  id: string; // ID en miembros_grupo
  rol: 'admin' | 'miembro';
  usuario: Usuario;
}

export const groupService = {
  /**
   * Obtiene la lista de miembros de un grupo con sus detalles de usuario.
   * @param grupoId ID del grupo familiar
   */
  getGroupMembers: async (grupoId: string): Promise<GroupMemberDetail[]> => {
    try {
      const { data, error } = await supabase
        .from('miembros_grupo')
        .select(`
          id,
          rol,
          usuarios:usuario_id (
            id,
            email,
            nombre,
            telefono,
            avatar_url,
            creado_en
          )
        `)
        .eq('grupo_id', grupoId);

      if (error) throw error;

      // Formatear la respuesta para tipado correcto
      return (data || []).map((row: any) => ({
        id: row.id,
        rol: row.rol,
        usuario: row.usuarios as Usuario,
      }));
    } catch (error) {
      console.error('Error al obtener miembros del grupo:', error);
      throw error;
    }
  },
};
