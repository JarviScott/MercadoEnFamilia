import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../api/supabase';
import { Usuario } from '../types/database.types';
import { Session } from '@supabase/supabase-js';
import { Linking } from 'react-native';

interface AuthContextType {
  session: Session | null;
  user: Usuario | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, nombre: string) => Promise<void>;
  updateProfile: (updates: Partial<Omit<Usuario, 'id' | 'email' | 'creado_en'>>) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const extractParamsFromUrl = (url: string) => {
  const queryString = url.includes('#') ? url.split('#')[1] : url.split('?')[1];
  if (!queryString) return {};

  const params: { [key: string]: string } = {};
  const pairs = queryString.split('&');
  for (const pair of pairs) {
    const [key, value] = pair.split('=');
    if (key && value) {
      params[decodeURIComponent(key)] = decodeURIComponent(value);
    }
  }
  return params;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<Usuario | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Escuchar enlaces profundos (deep links) para confirmación de email
  useEffect(() => {
    const handleDeepLink = async (event: { url: string }) => {
      console.log('Recibido deep link:', event.url);
      const params = extractParamsFromUrl(event.url);
      const { access_token, refresh_token } = params;

      if (access_token && refresh_token) {
        setIsLoading(true);
        try {
          const { error } = await supabase.auth.setSession({
            access_token,
            refresh_token,
          });
          if (error) throw error;
          console.log('Sesión establecida correctamente desde deep link');
        } catch (err) {
          console.error('Error al establecer sesión desde deep link:', err);
        } finally {
          setIsLoading(false);
        }
      }
    };

    const subscription = Linking.addEventListener('url', handleDeepLink);

    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Obtener perfil desde la base de datos de usuarios
  const fetchProfile = async (userId: string): Promise<Usuario | null> => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // El perfil no existe todavía, lo creamos más adelante o devolvemos null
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
  const createProfile = async (userId: string, email: string, nombre: string): Promise<Usuario | null> => {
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
            // Fallback: Crear el perfil si no existe en la tabla usuarios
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
          // Fallback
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

  const login = async (email: string, password: string) => {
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

  const register = async (email: string, password: string, nombre: string) => {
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
        // Aseguramos la inserción en la tabla pública de usuarios
        await createProfile(data.user.id, email, nombre);
      }
    } catch (error) {
      throw error;
    }
  };

  const updateProfile = async (updates: Partial<Omit<Usuario, 'id' | 'email' | 'creado_en'>>) => {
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
