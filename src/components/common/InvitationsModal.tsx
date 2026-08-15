import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Modal, Pressable, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGroup } from '../../context/GroupContext';
import { Invitacion } from '../../types/database.types';
import { CustomButton } from './CustomButton';

interface InvitationsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const InvitationsModal: React.FC<InvitationsModalProps> = ({ visible, onClose }) => {
  const { fetchPendingInvitations, acceptInvitation, rejectInvitation } = useGroup();
  const [invitations, setInvitations] = useState<Invitacion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadInvitations = async () => {
    setIsLoading(true);
    try {
      const data = await fetchPendingInvitations();
      setInvitations(data);
    } catch (error) {
      console.error('Error al cargar invitaciones:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      loadInvitations();
    }
  }, [visible]);

  const handleAccept = async (id: string, grupoId: string) => {
    setIsLoading(true);
    try {
      await acceptInvitation(id, grupoId);
      Alert.alert('Éxito', 'Te has unido al grupo familiar.');
      onClose();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo aceptar la invitación.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async (id: string) => {
    setIsLoading(true);
    try {
      await rejectInvitation(id);
      setInvitations((prev) => prev.filter((inv) => inv.id !== id));
      Alert.alert('Invitación rechazada', 'Se ha eliminado la invitación.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo rechazar la invitación.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalBackground}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="notifications-outline" size={24} color="#10b981" style={styles.bellIcon} />
              <Text style={styles.title}>Invitaciones</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#94a3b8" />
            </Pressable>
          </View>

          {/* List Content */}
          {isLoading && invitations.length === 0 ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#10b981" />
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.scrollContent}>
              {invitations.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="mail-open-outline" size={48} color="#64748b" />
                  <Text style={styles.emptyText}>No tienes invitaciones pendientes</Text>
                </View>
              ) : (
                invitations.map((inv) => (
                  <View key={inv.id} style={styles.card}>
                    <Text style={styles.groupName}>
                      {inv.grupos_familiares?.nombre || 'Grupo Familiar'}
                    </Text>
                    <Text style={styles.invitedBy}>
                      Invitado por:{' '}
                      <Text style={styles.senderHighlight}>
                        {inv.invitado_por_usuario?.nombre || 'Miembro'}
                      </Text>
                    </Text>
                    <View style={styles.buttonRow}>
                      <CustomButton
                        title="Rechazar"
                        variant="outline"
                        onPress={() => handleReject(inv.id)}
                        style={styles.actionBtn}
                        textStyle={styles.rejectText}
                      />
                      <CustomButton
                        title="Aceptar"
                        variant="primary"
                        onPress={() => handleAccept(inv.id, inv.grupo_id)}
                        style={[styles.actionBtn, styles.acceptBtn]}
                      />
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)', // Opacidad de Slate-900
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#0f172a', // Slate-900
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: '50%',
    maxHeight: '80%',
    borderColor: '#334155', // Slate-700
    borderTopWidth: 1,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b', // Slate-800
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bellIcon: {
    marginRight: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc', // Slate-50
  },
  closeButton: {
    padding: 4,
  },
  center: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: '#64748b', // Slate-500
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc', // Slate-50
    marginBottom: 4,
  },
  invitedBy: {
    fontSize: 13,
    color: '#94a3b8', // Slate-400
    marginBottom: 16,
  },
  senderHighlight: {
    color: '#10b981', // Emerald-500
    fontWeight: '500',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
  },
  acceptBtn: {
    marginLeft: 12,
  },
  rejectText: {
    fontSize: 14,
    color: '#ef4444',
  },
});
