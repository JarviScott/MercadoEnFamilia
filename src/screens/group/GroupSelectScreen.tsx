import React, { useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useGroup } from '../../context/GroupContext';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { InvitationsModal } from '../../components/common/InvitationsModal';

export const GroupSelectScreen: React.FC = () => {
  const { logout, user } = useAuth();
  const { createGroup, joinGroup } = useGroup();

  const [nombreGrupo, setNombreGrupo] = useState('');
  const [codigoGrupo, setCodigoGrupo] = useState('');
  const [isLoadingCreate, setIsLoadingCreate] = useState(false);
  const [isLoadingJoin, setIsLoadingJoin] = useState(false);
  const [isInvitationsVisible, setIsInvitationsVisible] = useState(false);

  const handleCreate = async () => {
    if (!nombreGrupo.trim()) {
      Alert.alert('Error', 'Por favor ingresa un nombre para el grupo.');
      return;
    }
    setIsLoadingCreate(true);
    try {
      await createGroup(nombreGrupo.trim());
      Alert.alert('Éxito', 'Grupo familiar creado correctamente.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo crear el grupo.');
    } finally {
      setIsLoadingCreate(false);
    }
  };

  const handleJoin = async () => {
    if (!codigoGrupo.trim()) {
      Alert.alert('Error', 'Por favor ingresa el código del grupo.');
      return;
    }
    setIsLoadingJoin(true);
    try {
      await joinGroup(codigoGrupo.toUpperCase().trim());
      Alert.alert('Éxito', 'Te has unido al grupo familiar.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo unir al grupo. Verifica el código.');
    } finally {
      setIsLoadingJoin(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabecera Personalizada */}
      <View style={styles.header}>
        <Pressable onPress={logout} style={styles.headerButton}>
          <Ionicons name="log-out-outline" size={24} color="#ef4444" />
        </Pressable>
        <Text style={styles.headerTitle}>Mercado en Familia</Text>
        <Pressable onPress={() => setIsInvitationsVisible(true)} style={styles.headerButton}>
          <Ionicons name="notifications-outline" size={24} color="#10b981" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeTitle}>¡Hola, {user?.nombre || 'Usuario'}!</Text>
            <Text style={styles.welcomeSubtitle}>
              Para comenzar a gestionar tus compras colaborativas, necesitas crear un nuevo grupo familiar o unirte a uno existente.
            </Text>
          </View>

          {/* Tarjeta 1: Crear Grupo */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="add-circle-outline" size={26} color="#10b981" />
              <Text style={styles.cardTitle}>Crear Grupo Familiar</Text>
            </View>
            <Text style={styles.cardDescription}>
              Crea un nuevo grupo y comparte el código de invitación generado con otros miembros de tu familia.
            </Text>
            <CustomInput
              label="Nombre de la Familia"
              placeholder="Ej. Familia Rodríguez"
              value={nombreGrupo}
              onChangeText={setNombreGrupo}
            />
            <CustomButton
              title="Crear Grupo"
              onPress={handleCreate}
              isLoading={isLoadingCreate}
              style={styles.actionBtn}
            />
          </View>

          {/* Tarjeta 2: Unirse a Grupo */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="enter-outline" size={26} color="#f59e0b" />
              <Text style={styles.cardTitle}>Unirse con Código</Text>
            </View>
            <Text style={styles.cardDescription}>
              Si tu familia ya tiene un grupo creado, ingresa su código de invitación (formato FAM-XXXXXX) a continuación.
            </Text>
            <CustomInput
              label="Código de Invitación"
              placeholder="Ej. FAM-A1B2C3"
              value={codigoGrupo}
              onChangeText={setCodigoGrupo}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <CustomButton
              title="Unirse al Grupo"
              onPress={handleJoin}
              variant="secondary"
              isLoading={isLoadingJoin}
              style={styles.actionBtn}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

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
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  welcomeContainer: {
    alignItems: 'center',
    marginBottom: 28,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#94a3b8', // Slate-400
    textAlign: 'center',
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#f8fafc',
    marginLeft: 10,
  },
  cardDescription: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 16,
    lineHeight: 18,
  },
  actionBtn: {
    marginTop: 8,
  },
});
