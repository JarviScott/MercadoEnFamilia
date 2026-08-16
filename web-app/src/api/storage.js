import { supabase } from './supabase';

async function inputToBlob(input) {
  if (typeof input === 'string') {
    const response = await fetch(input);
    return await response.blob();
  }
  return input;
}

/**
 * Sube una factura al bucket 'facturas' y devuelve su URL pública.
 */
export async function uploadInvoice(file, compraId) {
  try {
    const blob = await inputToBlob(file);
    const fileExtension = file instanceof File ? file.name.split('.').pop() || 'jpg' : 'jpg';
    const filePath = `facturas/compra_${compraId}_${Date.now()}.${fileExtension}`;

    const { error } = await supabase.storage
      .from('facturas')
      .upload(filePath, blob, {
        contentType: blob.type || 'image/jpeg',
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
 */
export async function uploadAvatar(file, userId) {
  try {
    const blob = await inputToBlob(file);
    const fileExtension = file instanceof File ? file.name.split('.').pop() || 'jpg' : 'jpg';
    const filePath = `avatars/user_${userId}_${Date.now()}.${fileExtension}`;

    const { error } = await supabase.storage
      .from('facturas')
      .upload(filePath, blob, {
        contentType: blob.type || 'image/jpeg',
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
