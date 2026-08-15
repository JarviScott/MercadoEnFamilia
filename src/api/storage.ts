import { supabase } from './supabase';

/**
 * Convierte un URI de archivo local de React Native a un Blob para su subida.
 */
async function uriToBlob(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  const blob = await response.blob();
  return blob;
}

/**
 * Sube una factura al bucket 'facturas' y devuelve su URL pública.
 * @param uri URI local de la imagen (de expo-image-picker)
 * @param compraId ID de la compra a la que pertenece
 */
export async function uploadInvoice(uri: string, compraId: string): Promise<string> {
  try {
    const blob = await uriToBlob(uri);
    const fileExtension = uri.split('.').pop() || 'jpg';
    const filePath = `facturas/compra_${compraId}_${Date.now()}.${fileExtension}`;

    const { error } = await supabase.storage
      .from('facturas')
      .upload(filePath, blob, {
        contentType: `image/${fileExtension === 'png' ? 'png' : 'jpeg'}`,
        upsert: true,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from('facturas')
      .getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error('Error al subir la factura:', error);
    throw error;
  }
}

/**
 * Sube un avatar de usuario al bucket 'facturas' (en la carpeta avatars) y devuelve su URL pública.
 * @param uri URI local de la imagen
 * @param userId ID del usuario
 */
export async function uploadAvatar(uri: string, userId: string): Promise<string> {
  try {
    const blob = await uriToBlob(uri);
    const fileExtension = uri.split('.').pop() || 'jpg';
    const filePath = `avatars/user_${userId}_${Date.now()}.${fileExtension}`;

    const { error } = await supabase.storage
      .from('facturas')
      .upload(filePath, blob, {
        contentType: `image/${fileExtension === 'png' ? 'png' : 'jpeg'}`,
        upsert: true,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from('facturas')
      .getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error('Error al subir el avatar:', error);
    throw error;
  }
}
