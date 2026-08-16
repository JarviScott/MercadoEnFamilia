import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Modal, FlatList, Alert, Share, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../context/AuthContext';
import { useGroup } from '../../context/GroupContext';
import { groupService, GroupMemberDetail } from '../../services/groupService';
import { userService } from '../../services/userService';
import { Usuario, Compra } from '../../types/database.types';
import { CustomButton } from '../../components/common/CustomButton';
import { CustomInput } from '../../components/common/CustomInput';
import { InvitationsModal } from '../../components/common/InvitationsModal';
import { GroupStackParamList } from '../../navigation/MainTabs';
import { Image } from 'react-native';
import { supabase } from '../../api/supabase';
import { shoppingService } from '../../services/shoppingService';

type GroupScreenNavigationProp = NativeStackNavigationProp<GroupStackParamList, 'GroupDetails'>;

export const GroupDetailsScreen: React.FC = () => {
  const navigation = useNavigation<GroupScreenNavigationProp>();
  const isFocused = useIsFocused();
  const { logout } = useAuth();
  const { group, role, leaveGroup, sendInvitation } = useGroup();

  const [members, setMembers] = useState<GroupMemberDetail[]>([]);
  const [nonGroupUsers, setNonGroupUsers] = useState<Usuario[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<Usuario[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);
  const [isInvitationsVisible, setIsInvitationsVisible] = useState(false);
  const [isLoadingInvites, setIsLoadingInvites] = useState(false);
  const [activePurchase, setActivePurchase] = useState<Compra | null>(null);
  const [isLoadingActive, setIsLoadingActive] = useState(false);

  // Cargar miembros del grupo familiar
  const loadMembers = async () => {
    if (!group) return;
    setIsLoadingMembers(true);
    try {
      const data = await groupService.getGroupMembers(group.id);
      setMembers(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingMembers(false);
    }
  };

  // Cargar compra activa del grupo
  const loadActivePurchase = async () => {
    if (!group) return;
    setIsLoadingActive(true);
    try {
      const data = await shoppingService.getActivePurchase(group.id);
      setActivePurchase(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingActive(false);
    }
  };

  // Cargar usuarios sin grupo familiar para el modal de invitaciones
  const loadNonGroupUsers = async () => {
    setIsLoadingInvites(true);
    try {
      const data = await userService.getUsersWithoutGroup();
      setNonGroupUsers(data);
      setFilteredUsers(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingInvites(false);
    }
  };

  useEffect(() => {
    if (isFocused && group) {
      loadMembers();
      loadActivePurchase();
    }
  }, [isFocused, group]);

  // Suscribirse a cambios de la compra activa en tiempo real
  useEffect(() => {
    if (!group) return;

    const channel = supabase
      .channel(`group-details-compra-${group.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'compras',
          filter: `grupo_id=eq.${group.id}`,
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const newCompra = payload.new as Compra;
            if (newCompra.estado === 'pendiente') {
              setActivePurchase(newCompra);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedCompra = payload.new as Compra;
            if (updatedCompra.estado === 'pendiente') {
              setActivePurchase(updatedCompra);
            } else {
              setActivePurchase(null);
            }
          } else if (payload.eventType === 'DELETE') {
            setActivePurchase(null);
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [group]);

  // Manejar búsqueda en modal de invitación
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredUsers(nonGroupUsers);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = nonGroupUsers.filter(
        (u) =>
          u.nombre.toLowerCase().includes(query) ||
          u.email.toLowerCase().includes(query)
      );
      setFilteredUsers(filtered);
    }
  }, [searchQuery, nonGroupUsers]);

  const handleShareCode = async () => {
    if (!group) return;
    try {
      await Share.share({
        message: `¡Únete a mi grupo familiar "${group.nombre}" en MercadoEnFamilia! Usa mi código de invitación: ${group.codigo_invitacion}`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleSendInvite = async (usuario: Usuario) => {
    try {
      await sendInvitation(usuario.id);
      Alert.alert('Éxito', `Invitación enviada a ${usuario.nombre}.`);
      // Remover usuario de la lista local
      setNonGroupUsers((prev) => prev.filter((u) => u.id !== usuario.id));
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo enviar la invitación.');
    }
  };

  const handleLeaveGroup = () => {
    Alert.alert(
      'Salir del grupo',
      '¿Estás seguro de que quieres salir del grupo familiar? Para unirte a otro grupo, deberás salir de este.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, salir',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveGroup();
              Alert.alert('Saliste del grupo', 'Ya no perteneces al grupo familiar.');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'No se pudo completar la operación.');
            }
          },
        },
      ]
    );
  };

  const renderMember = ({ item }: { item: GroupMemberDetail }) => (
    <View style={styles.memberCard}>
      {item.usuario.avatar_url ? (
        <Image source={{ uri: item.usuario.avatar_url }} style={styles.avatarImage} />
      ) : (
        <View style={styles.avatarPlaceholder}>
          <Text style={styles.avatarText}>
            {item.usuario.nombre.substring(0, 2).toUpperCase()}
          </Text>
        </View>
      )}
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{item.usuario.nombre}</Text>
        <Text style={styles.memberEmail}>{item.usuario.email}</Text>
        {item.usuario.telefono && (
          <Text style={styles.memberPhone}>{item.usuario.telefono}</Text>
        )}
      </View>
      <View style={[styles.roleBadge, item.rol === 'admin' ? styles.roleAdmin : styles.roleMember]}>
        <Text style={styles.roleText}>{item.rol === 'admin' ? 'Admin' : 'Miembro'}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={logout} style={styles.headerButton}>
          <Ionicons name="log-out-outline" size={24} color="#ef4444" />
        </Pressable>
        <Text style={styles.headerTitle}>Mi Grupo</Text>
        <Pressable onPress={() => setIsInvitationsVisible(true)} style={styles.headerButton}>
          <Ionicons name="notifications-outline" size={24} color="#10b981" />
        </Pressable>
      </View>

      {group ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Nombre y Código */}
          <View style={styles.groupInfoContainer}>
            <Text style={styles.groupName}>{group.nombre}</Text>
            
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>Código de invitación</Text>
              <Text style={styles.codeText}>{group.codigo_invitacion}</Text>
              <Pressable onPress={handleShareCode} style={styles.shareBtn}>
                <Ionicons name="share-social-outline" size={16} color="#10b981" />
                <Text style={styles.shareBtnText}>Compartir</Text>
              </Pressable>
            </View>
          </View>

          {/* Tarjeta de Lista Activa / Pendiente */}
          {activePurchase && (
            <View style={styles.activeListCard}>
              <View style={styles.activeCardHeader}>
                <Ionicons name="cart-outline" size={20} color="#10b981" />
                <Text style={styles.activeCardTitle}>Lista de Compras Activa</Text>
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingBadgeText}>Pendiente</Text>
                </View>
              </View>
              <Text style={styles.activeListName}>{activePurchase.titulo}</Text>
              <Text style={styles.activeListLugar}>
                <Ionicons name="location-outline" size={14} color="#94a3b8" /> {activePurchase.lugar}
              </Text>
              <Pressable
                onPress={() => {
                  navigation.getParent()?.navigate('ListaTab');
                }}
                style={styles.activeListBtn}
              >
                <Text style={styles.activeListBtnText}>Ver / Editar Lista</Text>
                <Ionicons name="chevron-forward-outline" size={16} color="#f8fafc" />
              </Pressable>
            </View>
          )}

          {/* Menú de Acciones rápidas */}
          <View style={styles.actionSection}>
            <CustomButton
              title="Histórico de Compras"
              variant="outline"
              onPress={() => navigation.navigate('History')}
              style={styles.menuBtn}
              textStyle={styles.menuBtnText}
            />
            <CustomButton
              title="Estadísticas Familiares"
              variant="outline"
              onPress={() => navigation.navigate('GroupStats')}
              style={styles.menuBtn}
              textStyle={styles.menuBtnText}
            />
            {role === 'admin' && (
              <CustomButton
                title="Invitar Personas"
                variant="primary"
                onPress={() => {
                  loadNonGroupUsers();
                  setIsInviteModalVisible(true);
                }}
                style={styles.menuBtn}
              />
            )}
          </View>

          {/* Lista de Miembros */}
          <View style={styles.membersSection}>
            <Text style={styles.sectionTitle}>Integrantes del Grupo</Text>
            {isLoadingMembers ? (
              <ActivityIndicator size="small" color="#10b981" style={{ padding: 20 }} />
            ) : (
              members.map((member) => (
                <View key={member.id}>
                  {renderMember({ item: member })}
                </View>
              ))
            )}
          </View>

          {/* Salir del Grupo */}
          <Pressable onPress={handleLeaveGroup} style={styles.leaveBtn}>
            <Ionicons name="exit-outline" size={20} color="#ef4444" />
            <Text style={styles.leaveBtnText}>Salir del Grupo Familiar</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      )}

      {/* MODAL PARA INVITAR PERSONAS */}
      <Modal visible={isInviteModalVisible} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Invitar Integrantes</Text>
              <Pressable onPress={() => setIsInviteModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color="#94a3b8" />
              </Pressable>
            </View>

            <View style={styles.modalPadding}>
              <CustomInput
                placeholder="Buscar por nombre o correo..."
                iconName="search-outline"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            {isLoadingInvites ? (
              <ActivityIndicator size="large" color="#10b981" style={{ padding: 20 }} />
            ) : (
              <FlatList
                data={filteredUsers}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.modalList}
                ListEmptyComponent={
                  <View style={styles.emptySearch}>
                    <Ionicons name="people-outline" size={40} color="#64748b" />
                    <Text style={styles.emptySearchText}>
                      No hay usuarios disponibles sin grupo
                    </Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <View style={styles.userRow}>
                    <View style={styles.userDetails}>
                      <Text style={styles.userName}>{item.nombre}</Text>
                      <Text style={styles.userEmail}>{item.email}</Text>
                    </View>
                    <Pressable
                      onPress={() => handleSendInvite(item)}
                      style={styles.userInviteBtn}
                    >
                      <Ionicons name="paper-plane-outline" size={16} color="#f8fafc" />
                      <Text style={styles.userInviteText}>Invitar</Text>
                    </Pressable>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Modal de Invitaciones Recibidas */}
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
  },
  groupInfoContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  groupName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 16,
  },
  codeBox: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 16,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    width: '100%',
    alignItems: 'center',
  },
  codeLabel: {
    fontSize: 11,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  codeText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f59e0b', // Amber-500
    letterSpacing: 1,
    marginBottom: 12,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderColor: '#10b981',
    borderWidth: 1,
  },
  shareBtnText: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  actionSection: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  menuBtn: {
    flex: 1,
    marginHorizontal: 4,
    height: 44,
  },
  menuBtnText: {
    fontSize: 14,
  },
  membersSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 12,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  memberInfo: {
    flex: 1,
    marginRight: 8,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 2,
  },
  memberEmail: {
    fontSize: 12,
    color: '#64748b',
  },
  memberPhone: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roleAdmin: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: '#f59e0b',
    borderWidth: 0.5,
  },
  roleMember: {
    backgroundColor: 'rgba(148, 163, 184, 0.1)',
    borderColor: '#64748b',
    borderWidth: 0.5,
  },
  roleText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#f8fafc',
  },
  leaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderColor: '#ef4444',
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 30,
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
  },
  leaveBtnText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Modal de Invitación
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'flex-end',
  },
  modalBody: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '75%',
    borderColor: '#334155',
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
  },
  closeBtn: {
    padding: 4,
  },
  modalPadding: {
    paddingHorizontal: 20,
    paddingTop: 15,
  },
  modalList: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  emptySearch: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptySearchText: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderColor: '#334155',
    borderWidth: 0.5,
  },
  userDetails: {
    flex: 1,
    marginRight: 12,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    color: '#64748b',
  },
  userInviteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  userInviteText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  // Tarjeta de lista activa en el grupo
  activeListCard: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 16,
    padding: 16,
    borderColor: '#10b981', // Emerald-500
    borderWidth: 1,
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  activeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  activeCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: 6,
    flex: 1,
  },
  pendingBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderWidth: 0.5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pendingBadgeText: {
    color: '#f59e0b',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  activeListName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 4,
  },
  activeListLugar: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 16,
  },
  activeListBtn: {
    backgroundColor: '#10b981',
    borderRadius: 10,
    height: 42,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeListBtnText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
    marginRight: 4,
  },
});
