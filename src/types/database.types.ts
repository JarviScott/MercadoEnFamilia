export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      usuarios: {
        Row: {
          id: string;
          email: string;
          nombre: string;
          telefono: string | null;
          avatar_url: string | null;
          creado_en: string;
        };
        Insert: {
          id: string;
          email: string;
          nombre: string;
          telefono?: string | null;
          avatar_url?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          email?: string;
          nombre?: string;
          telefono?: string | null;
          avatar_url?: string | null;
          creado_en?: string;
        };
        Relationships: [];
      };
      grupos_familiares: {
        Row: {
          id: string;
          nombre: string;
          codigo_invitacion: string;
          creado_por: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          codigo_invitacion: string;
          creado_por: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          codigo_invitacion?: string;
          creado_por?: string;
          creado_en?: string;
        };
        Relationships: [];
      };
      miembros_grupo: {
        Row: {
          id: string;
          grupo_id: string;
          usuario_id: string;
          rol: 'admin' | 'miembro';
        };
        Insert: {
          id?: string;
          grupo_id: string;
          usuario_id: string;
          rol: 'admin' | 'miembro';
        };
        Update: {
          id?: string;
          grupo_id?: string;
          usuario_id?: string;
          rol?: 'admin' | 'miembro';
        };
        Relationships: [];
      };
      invitaciones: {
        Row: {
          id: string;
          grupo_id: string;
          usuario_id: string;
          invitado_por: string | null;
          estado: 'pendiente' | 'aceptada' | 'rechazada';
          creado_en: string;
        };
        Insert: {
          id?: string;
          grupo_id: string;
          usuario_id: string;
          invitado_por?: string | null;
          estado?: 'pendiente' | 'aceptada' | 'rechazada';
          creado_en?: string;
        };
        Update: {
          id?: string;
          grupo_id?: string;
          usuario_id?: string;
          invitado_por?: string | null;
          estado?: 'pendiente' | 'aceptada' | 'rechazada';
          creado_en?: string;
        };
        Relationships: [];
      };
      compras: {
        Row: {
          id: string;
          grupo_id: string;
          titulo: string;
          lugar: string;
          tasa_bcv_dia: number | null;
          total_usd: number;
          total_bs: number;
          factura_url: string | null;
          estado: 'pendiente' | 'completada' | 'cancelada';
          creado_por: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          grupo_id: string;
          titulo: string;
          lugar: string;
          tasa_bcv_dia?: number | null;
          total_usd?: number;
          total_bs?: number;
          factura_url?: string | null;
          estado?: 'pendiente' | 'completada' | 'cancelada';
          creado_por: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          grupo_id?: string;
          titulo?: string;
          lugar?: string;
          tasa_bcv_dia?: number | null;
          total_usd?: number;
          total_bs?: number;
          factura_url?: string | null;
          estado?: 'pendiente' | 'completada' | 'cancelada';
          creado_por?: string;
          creado_en?: string;
        };
        Relationships: [];
      };
      productos_compra: {
        Row: {
          id: string;
          compra_id: string;
          nombre: string;
          cantidad: number;
          precio_usd: number;
          comprado: boolean;
          creado_en: string;
        };
        Insert: {
          id?: string;
          compra_id: string;
          nombre: string;
          cantidad?: number;
          precio_usd?: number;
          comprado?: boolean;
          creado_en?: string;
        };
        Update: {
          id?: string;
          compra_id?: string;
          nombre?: string;
          cantidad?: number;
          precio_usd?: number;
          comprado?: boolean;
          creado_en?: string;
        };
        Relationships: [];
      };
    };
    Views: {};
    Functions: {};
    Enums: {};
    CompositeTypes: {};
  };
};

// Mapeos de tipo para compatibilidad con código existente
export type Usuario = Database['public']['Tables']['usuarios']['Row'];
export type GrupoFamiliar = Database['public']['Tables']['grupos_familiares']['Row'];
export type MiembroGrupo = Database['public']['Tables']['miembros_grupo']['Row'];
export type Compra = Database['public']['Tables']['compras']['Row'];
export type ProductoCompra = Database['public']['Tables']['productos_compra']['Row'];

export type Invitacion = Database['public']['Tables']['invitaciones']['Row'] & {
  // Joins opcionales
  grupos_familiares?: {
    nombre: string;
  };
  invitado_por_usuario?: {
    nombre: string;
    email: string;
  };
};
