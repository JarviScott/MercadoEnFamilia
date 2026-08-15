import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../api/supabase';
import { GrupoFamiliar, MiembroGrupo, Invitacion } from '../types/database.types';
import { useAuth } from './AuthContext';

interface GroupContextType {
  group: GrupoFamiliar | null;
  role: 'admin' | 'miembro' | null;
  isLoadingGroup: boolean;
  createGroup: (nombre: string) => Promise<void>;
  joinGroup: (codigo: string) => Promise<void>;
  leaveGroup: () => Promise<void>;
  sendInvitation: (usuarioId: string) => Promise<void>;
  fetchPendingInvitations: () => Promise<Invitacion[]>;
  acceptInvitation: (invitacionId: string, grupoId: string) => Promise<void>;
  rejectInvitation: (invitacionId: string) => Promise<void>;
  refreshGroup: () => Promise<void>;
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

export const GroupProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [group, setGroup] = useState<GrupoFamiliar | null>(null);
  const [role, setRole] = useState<'admin' | 'miembro' | null>(null);
  const [isLoadingGroup, setIsLoadingGroup] = useState(true);

  const fetchGroupData = async (userId: string) => {
    setIsLoadingGroup(true);
    try {
      // 1. Buscar si el usuario es miembro de algún grupo
      const { data: memberData, error: memberError } = await supabase
        .from('miembros_grupo')
        .select('*')
        .eq('usuario_id', userId)
        .maybeSingle();

      if (memberError) throw memberError;

      if (memberData) {
        setRole(memberData.rol);
        // 2. Si es miembro, obtener los detalles del grupo familiar
        const { data: groupData, error: groupError } = await supabase
          .from('grupos_familiares')
          .select('*')
          .eq('id', memberData.grupo_id)
          .single();

        if (groupError) throw groupError;
        setGroup(groupData);
      } else {
        setGroup(null);
        setRole(null);
      }
    } catch (error) {
      console.error('Error al cargar grupo del usuario:', error);
      setGroup(null);
      setRole(null);
    } finally {
      setIsLoadingGroup(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchGroupData(user.id);
    } else {
      setGroup(null);
      setRole(null);
      setIsLoadingGroup(false);
    }
  }, [user]);

  const refreshGroup = async () => {
    if (user) {
      await fetchGroupData(user.id);
    }
  };

  // Generar código de invitación único FAM-XXXXXX
  const generateUniqueCode = async (): Promise<string> => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    let isUnique = false;

    while (!isUnique) {
      code = 'FAM-';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }

      const { data } = await supabase
        .from('grupos_familiares')
        .select('id')
        .eq('codigo_invitacion', code)
        .maybeSingle();

      if (!data) {
        isUnique = true;
      }
    }
    return code;
  };

  const createGroup = async (nombre: string) => {
    if (!user) throw new Error('Usuario no autenticado');
    setIsLoadingGroup(true);
    try {
      const codigo = await generateUniqueCode();

      // 1. Crear el grupo familiar
      const { data: newGroup, error: groupError } = await supabase
        .from('grupos_familiares')
        .insert({
          nombre,
          codigo_invitacion: codigo,
          creado_por: user.id,
        })
        .select()
        .single();

      if (groupError) throw groupError;

      // 2. Agregar al creador como miembro admin
      const { error: memberError } = await supabase
        .from('miembros_grupo')
        .insert({
          grupo_id: newGroup.id,
          usuario_id: user.id,
          rol: 'admin',
        });

      if (memberError) throw memberError;

      setGroup(newGroup);
      setRole('admin');
    } catch (error) {
      console.error('Error al crear el grupo:', error);
      throw error;
    } finally {
      setIsLoadingGroup(false);
    }
  };

  const joinGroup = async (codigo: string) => {
    if (!user) throw new Error('Usuario no autenticado');
    setIsLoadingGroup(true);
    try {
      // 1. Buscar grupo por código
      const { data: targetGroup, error: groupError } = await supabase
        .from('grupos_familiares')
        .select('*')
        .eq('codigo_invitacion', codigo.trim())
        .maybeSingle();

      if (groupError) throw groupError;
      if (!targetGroup) throw new Error('Código de invitación no válido');

      // 2. Unirse como miembro estándar
      const { error: memberError } = await supabase
        .from('miembros_grupo')
        .insert({
          grupo_id: targetGroup.id,
          usuario_id: user.id,
          rol: 'miembro',
        });

      if (memberError) throw memberError;

      setGroup(targetGroup);
      setRole('miembro');
    } catch (error) {
      console.error('Error al unirse al grupo:', error);
      throw error;
    } finally {
      setIsLoadingGroup(false);
    }
  };

  const leaveGroup = async () => {
    if (!user || !group) throw new Error('Operación no permitida');
    setIsLoadingGroup(true);
    try {
      const { error } = await supabase
        .from('miembros_grupo')
        .delete()
        .eq('grupo_id', group.id)
        .eq('usuario_id', user.id);

      if (error) throw error;

      setGroup(null);
      setRole(null);
    } catch (error) {
      console.error('Error al salir del grupo:', error);
      throw error;
    } finally {
      setIsLoadingGroup(false);
    }
  };

  const sendInvitation = async (usuarioId: string) => {
    if (!user || !group) throw new Error('No estás en un grupo activo');
    try {
      const { error } = await supabase
        .from('invitaciones')
        .insert({
          grupo_id: group.id,
          usuario_id: usuarioId,
          invitado_por: user.id,
          estado: 'pendiente',
        });

      if (error) throw error;
    } catch (error) {
      console.error('Error al enviar invitación:', error);
      throw error;
    }
  };

  const fetchPendingInvitations = async (): Promise<Invitacion[]> => {
    if (!user) return [];
    try {
      const { data, error } = await supabase
        .from('invitaciones')
        .select(`
          *,
          grupos_familiares ( nombre ),
          invitado_por_usuario:usuarios!invitaciones_invitado_por_fkey ( nombre, email )
        `)
        .eq('usuario_id', user.id)
        .eq('estado', 'pendiente');

      if (error) throw error;
      return (data as any) as Invitacion[];
    } catch (error) {
      console.error('Error al obtener invitaciones:', error);
      return [];
    }
  };

  const acceptInvitation = async (invitacionId: string, grupoId: string) => {
    if (!user) throw new Error('Usuario no autenticado');
    setIsLoadingGroup(true);
    try {
      // 1. Agregar a miembros_grupo
      const { error: memberError } = await supabase
        .from('miembros_grupo')
        .insert({
          grupo_id: grupoId,
          usuario_id: user.id,
          rol: 'miembro',
        });

      if (memberError) throw memberError;

      // 2. Eliminar o actualizar la invitación
      const { error: inviteError } = await supabase
        .from('invitaciones')
        .delete()
        .eq('id', invitacionId);

      if (inviteError) throw inviteError;

      // 3. Recargar grupo
      await fetchGroupData(user.id);
    } catch (error) {
      console.error('Error al aceptar invitación:', error);
      setIsLoadingGroup(false);
      throw error;
    }
  };

  const rejectInvitation = async (invitacionId: string) => {
    try {
      const { error } = await supabase
        .from('invitaciones')
        .delete()
        .eq('id', invitacionId);

      if (error) throw error;
    } catch (error) {
      console.error('Error al rechazar invitación:', error);
      throw error;
    }
  };

  return (
    <GroupContext.Provider
      value={{
        group,
        role,
        isLoadingGroup,
        createGroup,
        joinGroup,
        leaveGroup,
        sendInvitation,
        fetchPendingInvitations,
        acceptInvitation,
        rejectInvitation,
        refreshGroup,
      }}
    >
      {children}
    </GroupContext.Provider>
  );
};

export const useGroup = () => {
  const context = useContext(GroupContext);
  if (context === undefined) {
    throw new Error('useGroup debe usarse dentro de un GroupProvider');
  }
  return context;
};
