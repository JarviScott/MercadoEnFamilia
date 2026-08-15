import React, { useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import { uploadAvatar } from '../../api/storage';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { InvitationsModal } from '../../components/common/InvitationsModal';
import { Image } from 'react-native';

export const ProfileScreen: React.FC = () => {
  const { user, updateProfile, logout } = useAuth();

  const [nombre, setNombre] = useState(user?.nombre || '');
  const [telefono, setTelefono] = useState(user?.telefono || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isInvitationsVisible, setIsInvitationsVisible] = useState(false);

  const handleUpdateProfile = async () => {
    if (!nombre.trim()) {
      Alert.alert('Error', 'El nombre no puede estar vacío.');
      return;
    }
    setIsUpdatingProfile(true);
    try {
      await updateProfile({
        nombre: nombre.trim(),
        telefono: telefono.trim() || null,
      });
      Alert.alert('Éxito', 'Perfil actualizado correctamente.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo actualizar el perfil.');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handlePickAvatar = async () => {
    Alert.alert(
      'Foto de Perfil',
      'Selecciona una opción para cambiar tu foto:',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Tomar Foto', onPress: () => captureAvatar(true) },
        { text: 'Seleccionar de Galería', onPress: () => captureAvatar(false) },
      ]
    );
  };

  const captureAvatar = async (fromCamera: boolean) => {
    if (!user) return;
    try {
      let result;
      if (fromCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permiso denegado', 'Acceso a la cámara denegado.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.5,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permiso denegado', 'Acceso a la galería denegado.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.5,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsUploadingAvatar(true);
        const uploadedUrl = await uploadAvatar(result.assets[0].uri, user.id);
        await updateProfile({ avatar_url: uploadedUrl });
        setIsUploadingAvatar(false);
        Alert.alert('Éxito', 'Foto de perfil actualizada correctamente.');
      }
    } catch (error: any) {
      setIsUploadingAvatar(false);
      Alert.alert('Error', error.message || 'No se pudo cargar la imagen.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabecera */}
      <View style={styles.header}>
        <Pressable onPress={logout} style={styles.headerButton}>
          <Ionicons name="log-out-outline" size={24} color="#ef4444" />
        </Pressable>
        <Text style={styles.headerTitle}>Mi Perfil</Text>
        <Pressable onPress={() => setIsInvitationsVisible(true)} style={styles.headerButton}>
          <Ionicons name="notifications-outline" size={24} color="#10b981" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Sección de Avatar */}
        <View style={styles.avatarSection}>
          <Pressable onPress={handlePickAvatar} style={styles.avatarWrapper}>
            {isUploadingAvatar ? (
              <View style={styles.avatarLoading}>
                <ActivityIndicator size="small" color="#10b981" />
              </View>
            ) : user?.avatar_url ? (
              <Image source={{ uri: user.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>
                  {user?.nombre?.substring(0, 2).toUpperCase() || 'U'}
                </Text>
              </View>
            )}
            <View style={styles.editBadge}>
              <Ionicons name="camera" size={14} color="#f8fafc" />
            </View>
          </Pressable>
          <Text style={styles.userEmailText}>{user?.email}</Text>
          <Text style={styles.userRoleInfo}>Miembro activo de la aplicación</Text>
        </View>

        {/* Formulario de Detalles */}
        <View style={styles.formCard}>
          <CustomInput
            label="Nombre Completo"
            placeholder="Ingresa tu nombre"
            value={nombre}
            onChangeText={setNombre}
            iconName="person-outline"
          />

          <CustomInput
            label="Número de Teléfono"
            placeholder="Ej. +58 412 1234567"
            value={telefono}
            onChangeText={setTelefono}
            keyboardType="phone-pad"
            iconName="phone-portrait-outline"
          />

          <CustomButton
            title="Guardar Cambios"
            onPress={handleUpdateProfile}
            isLoading={isUpdatingProfile}
            style={styles.saveBtn}
          />
        </View>

        {/* Botón de Cierre de Sesión en la parte inferior */}
        <Pressable onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out" size={20} color="#ef4444" />
          <Text style={styles.logoutBtnText}>Cerrar Sesión</Text>
        </Pressable>
      </ScrollView>

      {/* Modal de Invitaciones */}
      <InvitationsModal visible={isInvitationsVisible} onClose={() => setIsInvitationsVisible(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a', // Slate-900
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b', // Slate-800
  },
  headerButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc', // Slate-50
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
  },
  avatarSection: {
    alignItems: 'center',
    marginVertical: 24,
  },
  avatarWrapper: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderColor: '#334155',
    borderWidth: 2,
    marginBottom: 12,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
    resizeMode: 'cover',
  },
  avatarLoading: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    color: '#f8fafc',
    fontSize: 32,
    fontWeight: '800',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#10b981', // Emerald-500
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderColor: '#0f172a',
    borderWidth: 2,
  },
  userEmailText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 4,
  },
  userRoleInfo: {
    fontSize: 12,
    color: '#64748b', // Slate-500
  },
  formCard: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 20,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 24,
  },
  saveBtn: {
    marginTop: 8,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderColor: '#ef4444',
    borderWidth: 1,
    width: '100%',
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
    marginBottom: 30,
  },
  logoutBtnText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
});
