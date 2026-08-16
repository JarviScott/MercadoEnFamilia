import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../api/supabase';

const AuthContext = createContext(undefined);

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Obtener perfil desde la base de datos de usuarios
  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }
      return data;
    } catch (err) {
      console.error('Error al obtener perfil:', err);
      return null;
    }
  };

  // Crear perfil del usuario si no existe
  const createProfile = async (userId, email, nombre) => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .upsert({
          id: userId,
          email,
          nombre,
          telefono: null,
          avatar_url: null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Error al crear perfil:', err);
      return null;
    }
  };

  // Manejar el cambio de estado de sesión
  useEffect(() => {
    // 1. Obtener sesión inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchProfile(session.user.id).then((profile) => {
          if (profile) {
            setUser(profile);
          } else {
            createProfile(session.user.id, session.user.email || '', session.user.user_metadata?.nombre || 'Usuario').then(setUser);
          }
          setIsLoading(false);
        });
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    // 2. Escuchar cambios de sesión
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      setSession(currentSession);
      if (currentSession?.user) {
        setIsLoading(true);
        const profile = await fetchProfile(currentSession.user.id);
        if (profile) {
          setUser(profile);
        } else {
          const newProfile = await createProfile(
            currentSession.user.id,
            currentSession.user.email || '',
            currentSession.user.user_metadata?.nombre || 'Usuario'
          );
          setUser(newProfile);
        }
        setIsLoading(false);
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
    } catch (error) {
      throw error;
    }
  };

  const register = async (email, password, nombre) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nombre,
          },
        },
      });
      if (error) throw error;

      if (data.user) {
        await createProfile(data.user.id, email, nombre);
      }
    } catch (error) {
      throw error;
    }
  };

  const updateProfile = async (updates) => {
    if (!user) throw new Error('No hay usuario autenticado');
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();

      if (error) throw error;
      if (data) setUser(data);
    } catch (error) {
      console.error('Error al actualizar perfil:', error);
      throw error;
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    } finally {
      setUser(null);
      setSession(null);
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ session, user, isLoading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
};
