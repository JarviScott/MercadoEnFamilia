import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { supabase } from '../api/supabase';
import { shoppingService } from '../services/shoppingService';
import { uploadInvoice } from '../api/storage';
import { 
  User, Mail, Phone, LogOut, Bell, Group, ShieldCheck, Sparkles, 
  MapPin, X, TrendingUp, Plus, Trash2, Edit, CheckSquare, Square, 
  Search, RefreshCw, BarChart, Calendar, Eye, Image as ImageIcon,
  CheckCircle2, ArrowRight, ArrowLeft
} from 'lucide-react';
import { formatUSD, formatBs, formatDate } from '../utils/formatters';

export const DashboardScreen = ({ onOpenPrivateCart }) => {
  const { user, session, updateProfile, logout } = useAuth();
  const { 
    group, role, isLoadingGroup, createGroup, joinGroup, leaveGroup, 
    sendInvitation, fetchPendingInvitations, acceptInvitation, rejectInvitation, refreshGroup
  } = useGroup();

  const [activeTab, setActiveTab] = useState('perfil');
  const [isLoading, setIsLoading] = useState(false);

  // Invitaciones recibidas
  const [receivedInvitations, setReceivedInvitations] = useState([]);
  const [showInvitationsModal, setShowInvitationsModal] = useState(false);

  // ================= ESTADOS DE PERFIL =================
  const [profileName, setProfileName] = useState(user?.nombre || '');
  const [profilePhone, setProfilePhone] = useState(user?.telefono || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // ================= ESTADOS DE GRUPO =================
  const [newGroupName, setNewGroupName] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [inviteEmailInput, setInviteEmailInput] = useState('');
  const [groupMembers, setGroupMembers] = useState([]);
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  // ================= ESTADOS DE LA LISTA ACTIVA =================
  const [currentStep, setCurrentStep] = useState(1);
  const [activePurchase, setActivePurchase] = useState(null);
  const [products, setProducts] = useState([]);
  
  // Paso 1
  const [listTitle, setListTitle] = useState('');
  const [listLugar, setListLugar] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newProdQty, setNewProdQty] = useState('1');
  const [searchQuery, setSearchQuery] = useState('');

  // Paso 2
  const [tasaBcvInput, setTasaBcvInput] = useState('45.00');
  const [tasaBcv, setTasaBcv] = useState(45.00);

  // Paso 3
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [isFinishing, setIsFinishing] = useState(false);

  // ================= ESTADOS DEL HISTORIAL =================
  const [history, setHistory] = useState([]);
  const [selectedCompra, setSelectedCompra] = useState(null);
  const [compraProducts, setCompraProducts] = useState([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [invoiceUrlToShow, setInvoiceUrlToShow] = useState(null);

  // Edición del Historial (solo Administrador)
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editLugar, setEditLugar] = useState('');
  const [editTasa, setEditTasa] = useState('45.00');
  const [editProducts, setEditProducts] = useState([]);
  const [editInvoiceFile, setEditInvoiceFile] = useState(null);
  const [editInvoiceUrl, setEditInvoiceUrl] = useState(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [newEditProdName, setNewEditProdName] = useState('');
  const [newEditProdQty, setNewEditProdQty] = useState('1');
  const [newEditProdPrice, setNewEditProdPrice] = useState('0.00');

  // ================= ESTADOS DE ESTADÍSTICAS =================
  const [isZoomed, setIsZoomed] = useState(false);
  const [groupStats, setGroupStats] = useState(null);

  const isVerified = !!session?.user?.email_confirmed_at;

  // Cargar datos según la pestaña activa
  const loadTabContent = async () => {
    if (!session?.user) return;
    setIsLoading(true);
    try {
      // Cargar invitaciones recibidas
      const invs = await fetchPendingInvitations();
      setReceivedInvitations(invs);

      if (activeTab === 'perfil') {
        setProfileName(user?.nombre || '');
        setProfilePhone(user?.telefono || '');
      } else if (activeTab === 'grupo' && group) {
        // Cargar miembros del grupo
        const { data: members, error } = await supabase
          .from('miembros_grupo')
          .select('usuario_id, rol, usuarios(nombre, email, avatar_url)')
          .eq('grupo_id', group.id);

        if (error) throw error;
        setGroupMembers(members || []);
      } else if (activeTab === 'lista') {
        if (group) {
          const purchase = await shoppingService.getActivePurchase(group.id);
          setActivePurchase(purchase);
          if (purchase) {
            const prodList = await shoppingService.getPurchaseProducts(purchase.id);
            setProducts(prodList);
            if (purchase.tasa_bcv_dia) {
              setTasaBcv(purchase.tasa_bcv_dia);
              setTasaBcvInput(purchase.tasa_bcv_dia.toString());
            }
          }
        } else {
          setActivePurchase(null);
          setProducts([]);
        }
      } else if (activeTab === 'historial' && group) {
        const hist = await shoppingService.getPurchaseHistory(group.id);
        setHistory(hist);
      } else if (activeTab === 'stats' && group) {
        const statsData = await shoppingService.getGroupStats(group.id);
        setGroupStats(statsData);
      }
    } catch (err) {
      console.error('Error al cargar pestaña:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTabContent();
  }, [activeTab, group, user]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!profileName.trim()) {
      alert('El nombre no puede estar vacío.');
      return;
    }
    setIsUpdatingProfile(true);
    try {
      await updateProfile({
        nombre: profileName.trim(),
        telefono: profilePhone.trim() || null,
      });
      alert('Perfil actualizado correctamente.');
    } catch (err) {
      alert(err.message || 'No se pudo actualizar el perfil.');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!session?.user?.email) return;
    setIsVerifying(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: session.user.email,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      alert('Correo de verificación enviado. Por favor revisa tu bandeja de entrada.');
    } catch (err) {
      alert(err.message || 'No se pudo enviar el correo de verificación.');
    } finally {
      setIsVerifying(false);
    }
  };

  // ================= ACCIONES DE GRUPO =================
  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setIsLoading(true);
    try {
      await createGroup(newGroupName.trim());
      setNewGroupName('');
      setActiveTab('grupo');
    } catch (err) {
      alert(err.message || 'No se pudo crear el grupo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;
    setIsLoading(true);
    try {
      await joinGroup(inviteCodeInput.trim().toUpperCase());
      setInviteCodeInput('');
      setActiveTab('grupo');
    } catch (err) {
      alert(err.message || 'Código de invitación inválido.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmailInput.trim()) return;
    setIsSendingInvite(true);
    try {
      // Buscar ID del usuario por su email
      const { data: userProfile, error } = await supabase
        .from('usuarios')
        .select('id')
        .eq('email', inviteEmailInput.trim())
        .maybeSingle();

      if (error) throw error;
      if (!userProfile) {
        alert('No se encontró ningún usuario con ese correo electrónico registrado.');
        return;
      }

      await sendInvitation(userProfile.id);
      alert('Invitación enviada correctamente.');
      setInviteEmailInput('');
    } catch (err) {
      alert(err.message || 'No se pudo enviar la invitación.');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleLeaveGroup = () => {
    if (!confirm('¿Estás seguro de que quieres salir de este grupo familiar?')) return;
    leaveGroup().catch(console.error);
  };

  // ================= GESTIÓN DE COMPRAS =================
  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!group) return;
    if (!listTitle.trim()) {
      alert('Ingresa un título.');
      return;
    }
    setIsLoading(true);
    try {
      const newPurchase = await shoppingService.createPurchaseList(
        group.id,
        listTitle.trim(),
        listLugar.trim() || 'Supermercado',
        session.user.id
      );
      setActivePurchase(newPurchase);
      setProducts([]);
      setListTitle('');
      setListLugar('');
      setCurrentStep(1);
    } catch (err) {
      alert(err.message || 'No se pudo crear la lista.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!activePurchase) return;
    if (!newProdName.trim()) return;
    const qty = parseInt(newProdQty) || 1;

    try {
      await shoppingService.addProductToPurchase(activePurchase.id, newProdName.trim(), qty);
      setNewProdName('');
      setNewProdQty('1');
      loadTabContent();
    } catch (err) {
      alert('Error al agregar producto.');
    }
  };

  const handleDeleteProduct = async (prodId) => {
    try {
      await shoppingService.deleteProduct(prodId);
      loadTabContent();
    } catch (err) {
      alert('No se pudo eliminar el producto.');
    }
  };

  const handleToggleComprado = async (prodId, comprado) => {
    try {
      await shoppingService.updateProduct(prodId, { comprado });
      setProducts((prev) =>
        prev.map((p) => (p.id === prodId ? { ...p, comprado } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handlePriceChange = async (prodId, price) => {
    try {
      await shoppingService.updateProduct(prodId, { precio_usd: price });
      setProducts((prev) =>
        prev.map((p) => (p.id === prodId ? { ...p, precio_usd: price } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleTasaChange = (val) => {
    setTasaBcvInput(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed > 0) {
      setTasaBcv(parsed);
      if (activePurchase) {
        shoppingService.updatePurchaseTasa(activePurchase.id, parsed).catch(console.error);
      }
    }
  };

  const handleFinishPurchase = async () => {
    if (!activePurchase) return;
    setIsFinishing(true);
    try {
      let finalInvoiceUrl = null;
      if (invoiceFile) {
        finalInvoiceUrl = await uploadInvoice(invoiceFile, activePurchase.id);
      }

      const totalUsd = products.reduce((sum, p) => sum + (p.comprado ? p.precio_usd * p.cantidad : 0), 0);
      const totalBs = totalUsd * tasaBcv;

      await shoppingService.completePurchase(
        activePurchase.id,
        tasaBcv,
        totalUsd,
        totalBs,
        finalInvoiceUrl
      );

      alert('¡Compra completada con éxito!');
      setActivePurchase(null);
      setProducts([]);
      setInvoiceFile(null);
      setCurrentStep(1);
      setActiveTab('historial');
    } catch (err) {
      alert(err.message || 'No se pudo completar la compra.');
    } finally {
      setIsFinishing(false);
    }
  };

  const handleCancelPurchase = () => {
    if (!activePurchase) return;
    if (!confirm('¿Estás seguro de que quieres cancelar y eliminar esta lista activa?')) return;
    setIsLoading(true);
    shoppingService.deletePurchaseFromDb(activePurchase.id)
      .then(() => {
        setActivePurchase(null);
        setProducts([]);
        setCurrentStep(1);
        loadTabContent();
      })
      .catch((err) => {
        console.error(err);
        alert('No se pudo cancelar la compra.');
      })
      .finally(() => setIsLoading(false));
  };

  // ================= EDICIÓN E HISTORIAL =================
  const handleOpenDetails = async (compra) => {
    setSelectedCompra(compra);
    setIsLoadingDetails(true);
    try {
      const prods = await shoppingService.getPurchaseProducts(compra.id);
      setCompraProducts(prods);
    } catch (err) {
      alert('Error al cargar productos.');
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleStartEdit = () => {
    if (!selectedCompra) return;
    setEditTitle(selectedCompra.titulo);
    setEditLugar(selectedCompra.lugar);
    setEditTasa(selectedCompra.tasa_bcv_dia ? selectedCompra.tasa_bcv_dia.toString() : '45.00');
    setEditProducts([...compraProducts]);
    setEditInvoiceUrl(selectedCompra.factura_url);
    setEditInvoiceFile(null);
    
    setNewEditProdName('');
    setNewEditProdQty('1');
    setNewEditProdPrice('0.00');
    setIsEditModalVisible(true);
  };

  const handleEditProductField = (id, field, value) => {
    setEditProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const handleRemoveEditProduct = (id) => {
    setEditProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddEditProduct = (e) => {
    e.preventDefault();
    if (!newEditProdName.trim()) return;
    const qty = parseInt(newEditProdQty) || 1;
    const price = parseFloat(newEditProdPrice) || 0;

    const tempId = `temp-${Date.now()}`;
    const newProd = {
      id: tempId,
      compra_id: selectedCompra.id,
      nombre: newEditProdName.trim(),
      cantidad: qty,
      precio_usd: price,
      comprado: true,
      creado_en: new Date().toISOString(),
    };

    setEditProducts((prev) => [...prev, newProd]);
    setNewEditProdName('');
    setNewEditProdQty('1');
    setNewEditProdPrice('0.00');
  };

  const handleSaveChanges = async () => {
    if (!selectedCompra) return;
    if (!editTitle.trim()) {
      alert('El título no puede estar vacío.');
      return;
    }

    setIsSavingEdit(true);
    try {
      let uploadedUrl = editInvoiceUrl;
      if (editInvoiceFile) {
        uploadedUrl = await uploadInvoice(editInvoiceFile, selectedCompra.id);
      }

      const newTasa = parseFloat(editTasa) || 0;
      const newTotalUsd = editProducts.reduce((sum, p) => sum + p.precio_usd * p.cantidad, 0);
      const newTotalBs = newTotalUsd * newTasa;

      await shoppingService.updatePurchaseDetails(selectedCompra.id, {
        titulo: editTitle.trim(),
        lugar: editLugar.trim(),
        tasa_bcv_dia: newTasa,
        total_usd: newTotalUsd,
        total_bs: newTotalBs,
        factura_url: uploadedUrl,
      });

      // Eliminar productos quitados
      const deletedProds = compraProducts.filter((p) => !editProducts.some((ep) => ep.id === p.id));
      for (const dp of deletedProds) {
        await shoppingService.deleteProduct(dp.id);
      }

      // Agregar productos nuevos
      const newProds = editProducts.filter((p) => p.id.startsWith('temp-'));
      for (const np of newProds) {
        await shoppingService.addProductToCompletedPurchase(
          selectedCompra.id,
          np.nombre,
          np.cantidad,
          np.precio_usd
        );
      }

      // Modificados
      const modifiedProds = editProducts.filter((ep) => {
        const orig = compraProducts.find((cp) => cp.id === ep.id);
        if (!orig) return false;
        return (
          orig.nombre !== ep.nombre ||
          orig.cantidad !== ep.cantidad ||
          orig.precio_usd !== ep.precio_usd
        );
      });
      for (const mp of modifiedProds) {
        await shoppingService.updateProduct(mp.id, {
          nombre: mp.nombre,
          cantidad: mp.cantidad,
          precio_usd: mp.precio_usd,
        });
      }

      alert('Compra actualizada correctamente.');
      setIsEditModalVisible(false);
      setSelectedCompra(null);
      loadTabContent();
    } catch (err) {
      alert('Error al guardar cambios.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeletePurchase = (compra) => {
    if (!confirm('¿Estás seguro de que quieres eliminar esta compra permanentemente?')) return;
    setIsLoadingDetails(true);
    shoppingService.deletePurchaseFromDb(compra.id)
      .then(() => {
        setSelectedCompra(null);
        loadTabContent();
      })
      .catch((err) => {
        alert('No se pudo eliminar la compra.');
      })
      .finally(() => setIsLoadingDetails(false));
  };

  // Filtrado de buscador paso 1/2
  const filteredProducts = products.filter((p) =>
    p.nombre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalUsd = products.reduce((sum, p) => sum + (p.comprado ? p.precio_usd * p.cantidad : 0), 0);
  const totalBs = totalUsd * tasaBcv;

  return (
    <div className="container">
      {/* Cabecera */}
      <header className="header">
        <button onClick={logout} style={{ color: 'var(--error-color)' }} className="center-flex">
          <LogOut size={20} />
        </button>
        <span className="header-title">MercadoEnFamilia</span>
        <button 
          onClick={() => setShowInvitationsModal(true)} 
          className="center-flex" 
          style={{ position: 'relative', color: receivedInvitations.length > 0 ? 'var(--warning-color)' : 'var(--text-secondary)' }}
        >
          <Bell size={20} />
          {receivedInvitations.length > 0 && (
            <span style={styles.badgeCount}>{receivedInvitations.length}</span>
          )}
        </button>
      </header>

      {/* Cuerpo principal */}
      <main className="scroll-y">
        {isLoading ? (
          <div className="center-flex" style={{ height: '100%', flexDirection: 'column', gap: '12px' }}>
            <RefreshCw size={36} className="animate-spin" style={{ color: 'var(--accent-color)' }} />
            <p style={{ color: 'var(--text-secondary)' }}>Sincronizando con la nube...</p>
          </div>
        ) : (
          <>
            {/* ================= PESTAÑA PERFIL ================= */}
            {activeTab === 'perfil' && (
              <div>
                <div className="card text-center" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  <div style={styles.avatarCircle}>
                    {user?.nombre?.substring(0, 2).toUpperCase() || 'U'}
                  </div>
                  <h3 style={{ fontSize: '18px', fontWeight: '700' }}>{user?.nombre}</h3>
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{user?.email}</span>
                </div>

                {/* Verificar o CarritoPropio */}
                {!isVerified ? (
                  <div className="card" style={{ borderColor: 'var(--warning-color)', borderStyle: 'solid' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                      <ShieldCheck size={20} color="var(--warning-color)" />
                      <h4 style={{ fontWeight: '700' }}>Verificación Requerida</h4>
                    </div>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '14px', lineHeight: '1.4' }}>
                      Para desbloquear **"CarritoPropio"** y registrar tus compras personales de manera independiente, necesitas verificar tu dirección de correo electrónico.
                    </p>
                    <button 
                      className="btn-primary" 
                      onClick={handleVerifyEmail} 
                      disabled={isVerifying}
                      style={{ backgroundColor: 'var(--warning-color)' }}
                    >
                      {isVerifying ? 'Enviando...' : 'Verificar Cuenta'}
                    </button>
                  </div>
                ) : (
                  <div className="card" style={{ borderColor: 'var(--accent-color)', borderStyle: 'solid' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                      <Sparkles size={20} color="var(--accent-color)" />
                      <h4 style={{ fontWeight: '700' }}>CarritoPropio Desbloqueado</h4>
                      <span style={styles.verifiedBadge}>Verificado</span>
                    </div>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '14px', lineHeight: '1.4' }}>
                      Gestiona tu presupuesto y planificaciones de compras privadas por separado del grupo familiar.
                    </p>
                    <button className="btn-primary" onClick={onOpenPrivateCart}>
                      Ir a CarritoPropio 🛒
                    </button>
                  </div>
                )}

                <div className="card">
                  <h4 className="mb-4" style={{ fontWeight: '700' }}>Datos de Perfil</h4>
                  <form onSubmit={handleUpdateProfile}>
                    <div className="form-group">
                      <label className="form-label">Nombre Completo</label>
                      <input 
                        type="text" 
                        value={profileName} 
                        onChange={(e) => setProfileName(e.target.value)} 
                        required 
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Número de Teléfono</label>
                      <input 
                        type="tel" 
                        value={profilePhone} 
                        onChange={(e) => setProfilePhone(e.target.value)} 
                        placeholder="Ej. +58 412 1234567" 
                      />
                    </div>
                    <button type="submit" className="btn-primary mt-2" disabled={isUpdatingProfile}>
                      {isUpdatingProfile ? 'Guardando...' : 'Guardar Cambios'}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ================= PESTAÑA MI GRUPO ================= */}
            {activeTab === 'grupo' && (
              <div>
                {!group ? (
                  // Sin grupo: seleccionar o unirse
                  <div>
                    <div className="card text-center" style={{ padding: '24px 16px' }}>
                      <Group size={48} color="var(--accent-color)" style={{ margin: '0 auto 12px' }} />
                      <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '6px' }}>Mi Grupo Familiar</h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        Crea una familia o únete a una existente usando un código de invitación para planificar las compras juntos.
                      </p>
                    </div>

                    <div className="card">
                      <h4 className="mb-4" style={{ fontWeight: '700' }}>Crear Grupo Familiar</h4>
                      <form onSubmit={handleCreateGroup}>
                        <div className="form-group">
                          <label className="form-label">Nombre de tu Familia</label>
                          <input 
                            type="text" 
                            placeholder="Ej. Los Martínez, Familia Pérez" 
                            value={newGroupName} 
                            onChange={(e) => setNewGroupName(e.target.value)} 
                            required 
                          />
                        </div>
                        <button type="submit" className="btn-primary">Crear Familia</button>
                      </form>
                    </div>

                    <div className="card">
                      <h4 className="mb-4" style={{ fontWeight: '700' }}>Unirse a una Familia</h4>
                      <form onSubmit={handleJoinGroup}>
                        <div className="form-group">
                          <label className="form-label">Código de Invitación</label>
                          <input 
                            type="text" 
                            placeholder="Ej. FAM-XXXXXX" 
                            value={inviteCodeInput} 
                            onChange={(e) => setInviteCodeInput(e.target.value)} 
                            required 
                          />
                        </div>
                        <button type="submit" className="btn-secondary">Unirse con Código</button>
                      </form>
                    </div>
                  </div>
                ) : (
                  // Con grupo
                  <div>
                    <div className="card" style={{ position: 'relative' }}>
                      <h3 style={{ fontSize: '20px', fontWeight: '800', marginBottom: '4px' }}>{group.nombre}</h3>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Grupo familiar activo</span>
                      
                      <div style={styles.codeContainer} className="mt-4">
                        <span style={{ color: 'var(--text-secondary)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase' }}>
                          Código de invitación:
                        </span>
                        <div style={styles.codeBox} onClick={() => {
                          navigator.clipboard.writeText(group.codigo_invitacion);
                          alert('Código copiado al portapapeles!');
                        }}>
                          <span style={styles.codeText}>{group.codigo_invitacion}</span>
                        </div>
                      </div>

                      <button onClick={handleLeaveGroup} className="btn-danger mt-4" style={{ padding: '8px' }}>
                        Salir del Grupo Familiar
                      </button>
                    </div>

                    {/* Alerta de compra activa */}
                    {activePurchase ? (
                      <div className="card" style={{ borderColor: 'var(--accent-color)', borderStyle: 'solid' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                          <CheckCircle2 size={18} color="var(--accent-color)" />
                          <h4 style={{ fontWeight: '700' }}>Compra Pendiente Activa</h4>
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                          Hay una lista abierta para "{activePurchase.titulo}" en {activePurchase.lugar}.
                        </p>
                        <button className="btn-primary" onClick={() => setActiveTab('lista')}>
                          Colaborar en la Lista →
                        </button>
                      </div>
                    ) : null}

                    {/* Miembros del grupo */}
                    <div className="card">
                      <h4 className="mb-3" style={{ fontWeight: '700' }}>Miembros de la Familia</h4>
                      <div style={styles.membersList}>
                        {groupMembers.map((m) => (
                          <div key={m.usuario_id} style={styles.memberRow}>
                            <div style={styles.memberAvatar}>
                              {m.usuarios?.nombre?.substring(0, 2).toUpperCase()}
                            </div>
                            <div style={{ flex: 1 }}>
                              <p style={{ fontWeight: '600' }}>{m.usuarios?.nombre}</p>
                              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{m.usuarios?.email}</span>
                            </div>
                            <span style={m.rol === 'admin' ? styles.roleAdmin : styles.roleMember}>
                              {m.rol}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Invitar miembro */}
                    {role === 'admin' && (
                      <div className="card">
                        <h4 className="mb-4" style={{ fontWeight: '700' }}>Invitar Miembro por Correo</h4>
                        <form onSubmit={handleSendInvite}>
                          <div className="form-group">
                            <label className="form-label">Correo Electrónico</label>
                            <input 
                              type="email" 
                              placeholder="miembro@ejemplo.com" 
                              value={inviteEmailInput} 
                              onChange={(e) => setInviteEmailInput(e.target.value)} 
                              required 
                            />
                          </div>
                          <button type="submit" className="btn-primary" disabled={isSendingInvite}>
                            {isSendingInvite ? 'Enviando...' : 'Enviar Invitación'}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================= PESTAÑA LISTA ACTIVA ================= */}
            {activeTab === 'lista' && (
              <div>
                {!group ? (
                  <div className="card text-center" style={{ padding: '32px 16px' }}>
                    <Group size={48} color="#475569" style={{ margin: '0 auto 12px' }} />
                    <h3 style={{ fontWeight: '700', marginBottom: '8px' }}>Grupo Requerido</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: '1.4', marginBottom: '16px' }}>
                      Debes crear o unirte a un grupo familiar en la pestaña "Mi Grupo" para poder planificar compras compartidas.
                    </p>
                    <button className="btn-primary" onClick={() => setActiveTab('grupo')}>Ir a Mi Grupo</button>
                  </div>
                ) : !activePurchase ? (
                  // Crear lista
                  <div className="card">
                    <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '6px' }}>Nueva Lista Familiar</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                      Crea la lista activa para que tu familia comience a agregar productos que hagan falta.
                    </p>
                    <form onSubmit={handleCreateList}>
                      <div className="form-group">
                        <label className="form-label">Título de la Compra</label>
                        <input 
                          type="text" 
                          placeholder="Ej. Compras Quincenales, Supermercado" 
                          value={listTitle} 
                          onChange={(e) => setListTitle(e.target.value)} 
                          required 
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Establecimiento / Lugar</label>
                        <input 
                          type="text" 
                          placeholder="Ej. Walmart, Farmatodo" 
                          value={listLugar} 
                          onChange={(e) => setListLugar(e.target.value)} 
                        />
                      </div>
                      <button type="submit" className="btn-primary">Crear Lista Activa</button>
                    </form>
                  </div>
                ) : (
                  // Lista activa
                  <div>
                    {/* Stepper */}
                    <div style={styles.stepper} className="mb-4">
                      <div style={{ ...styles.stepDot, backgroundColor: currentStep >= 1 ? 'var(--accent-color)' : 'var(--border-color)' }} />
                      <div style={{ ...styles.stepLine, backgroundColor: currentStep >= 2 ? 'var(--accent-color)' : 'var(--border-color)' }} />
                      <div style={{ ...styles.stepDot, backgroundColor: currentStep >= 2 ? 'var(--accent-color)' : 'var(--border-color)' }} />
                      <div style={{ ...styles.stepLine, backgroundColor: currentStep === 3 ? 'var(--accent-color)' : 'var(--border-color)' }} />
                      <div style={{ ...styles.stepDot, backgroundColor: currentStep === 3 ? 'var(--accent-color)' : 'var(--border-color)' }} />
                    </div>

                    {/* Paso 1: Planificación */}
                    {currentStep === 1 && (
                      <div>
                        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div>
                            <h4 style={{ fontWeight: '700' }}>{activePurchase.titulo}</h4>
                            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                              <MapPin size={10} style={{ display: 'inline', marginRight: '4px' }} /> {activePurchase.lugar}
                            </span>
                          </div>
                          <button onClick={handleCancelPurchase} style={styles.cancelListLink}>
                            Eliminar
                          </button>
                        </div>

                        {/* Agregar producto */}
                        <form onSubmit={handleAddProduct} style={styles.addProdForm} className="mb-4">
                          <input 
                            type="text" 
                            placeholder="Producto..." 
                            value={newProdName} 
                            onChange={(e) => setNewProdName(e.target.value)} 
                            required 
                            style={{ flex: 3 }}
                          />
                          <input 
                            type="number" 
                            placeholder="Cant" 
                            value={newProdQty} 
                            onChange={(e) => setNewProdQty(e.target.value)} 
                            min="1" 
                            style={{ width: '60px' }}
                          />
                          <button type="submit" className="btn-primary" style={{ width: '42px', padding: '0', borderRadius: '8px' }}>
                            <Plus size={20} />
                          </button>
                        </form>

                        {/* Buscador */}
                        {products.length > 0 && (
                          <div style={styles.searchBox} className="mb-3">
                            <Search size={16} color="var(--text-secondary)" style={{ marginLeft: '10px' }} />
                            <input 
                              type="text" 
                              placeholder="Buscar producto..." 
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              style={styles.searchBarInput}
                            />
                          </div>
                        )}

                        {/* Listado */}
                        <div className="card">
                          <h4 className="mb-3" style={{ fontWeight: '700' }}>Productos a Comprar</h4>
                          {products.length === 0 ? (
                            <p style={styles.emptyListText}>No hay productos agregados.</p>
                          ) : (
                            <div style={styles.productsList}>
                              {filteredProducts.map((p) => (
                                <div key={p.id} style={styles.productRow}>
                                  <span style={{ fontWeight: '600', color: 'var(--accent-color)' }}>{p.cantidad}x</span>
                                  <span style={{ flex: 1, marginLeft: '10px' }}>{p.nombre}</span>
                                  <button onClick={() => handleDeleteProduct(p.id)} style={{ color: 'var(--error-color)' }}>
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <button className="btn-primary mt-3" onClick={() => setCurrentStep(2)}>
                          Ir a Comprar
                        </button>
                      </div>
                    )}

                    {/* Paso 2: Comprando */}
                    {currentStep === 2 && (
                      <div>
                        {/* Tasa BCV */}
                        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: '600' }}>Tasa BCV del Día:</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input 
                              type="number" 
                              value={tasaBcvInput} 
                              onChange={(e) => handleTasaChange(e.target.value)}
                              step="0.01"
                              style={{ width: '80px', textAlign: 'right', padding: '6px' }}
                            />
                            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Bs/$</span>
                          </div>
                        </div>

                        {/* Banner de Totales */}
                        <div className="card" style={styles.totalBanner}>
                          <div>
                            <span style={styles.totalBannerLabel}>Total Estimado</span>
                            <h2 style={styles.totalBannerValUsd}>{formatUSD(totalUsd)}</h2>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span style={styles.totalBannerLabel}>En Bolívares</span>
                            <h3 style={styles.totalBannerValBs}>{formatBs(totalBs)}</h3>
                          </div>
                        </div>

                        {/* Buscador */}
                        {products.length > 0 && (
                          <div style={styles.searchBox} className="mb-3">
                            <Search size={16} color="var(--text-secondary)" style={{ marginLeft: '10px' }} />
                            <input 
                              type="text" 
                              placeholder="Buscar en el carrito..." 
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              style={styles.searchBarInput}
                            />
                          </div>
                        )}

                        {/* Checklist */}
                        <div className="card">
                          <h4 className="mb-3" style={{ fontWeight: '700' }}>Carrito de Compras</h4>
                          <div style={styles.productsList}>
                            {filteredProducts.map((p) => (
                              <div key={p.id} style={styles.shoppingRow}>
                                <button onClick={() => handleToggleComprado(p.id, !p.comprado)}>
                                  {p.comprado ? (
                                    <CheckSquare size={20} color="var(--accent-color)" />
                                  ) : (
                                    <Square size={20} color="var(--text-secondary)" />
                                  )}
                                </button>
                                <div style={{ flex: 1, marginLeft: '10px' }}>
                                  <p style={{ fontWeight: '600', textDecoration: p.comprado ? 'line-through' : 'none', opacity: p.comprado ? 0.6 : 1 }}>
                                    {p.cantidad}x {p.nombre}
                                  </p>
                                </div>
                                {p.comprado && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>$</span>
                                    <input 
                                      type="number" 
                                      value={p.precio_usd || ''} 
                                      onChange={(e) => handlePriceChange(p.id, parseFloat(e.target.value) || 0)}
                                      placeholder="0.00"
                                      step="0.01"
                                      style={{ width: '70px', padding: '4px', textAlign: 'right' }}
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }} className="mt-4">
                          <button className="btn-secondary" onClick={() => setCurrentStep(1)} style={{ flex: 1 }}>Atrás</button>
                          <button className="btn-primary" onClick={() => {
                            if (products.filter(p => p.comprado).length === 0) {
                              alert('Marca al menos un producto como comprado.');
                              return;
                            }
                            setCurrentStep(3);
                          }} style={{ flex: 2 }}>Ir al Cierre</button>
                        </div>
                      </div>
                    )}

                    {/* Paso 3: Cierre */}
                    {currentStep === 3 && (
                      <div>
                        <div className="card text-center">
                          <h3 style={{ color: 'var(--accent-color)', fontSize: '15px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '12px' }}>
                            Resumen de Compra
                          </h3>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Total Dólares:</span>
                            <span style={{ fontSize: '18px', fontWeight: '800' }}>{formatUSD(totalUsd)}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', marginTop: '4px' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Total Bolívares:</span>
                            <span style={{ fontSize: '18px', fontWeight: '800', color: 'var(--accent-color)' }}>{formatBs(totalBs)}</span>
                          </div>
                        </div>

                        {/* Subir comprobante */}
                        <div className="card">
                          <h4 className="mb-3" style={{ fontWeight: '700' }}>Subir Foto del Recibo (Opcional)</h4>
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={(e) => {
                              if (e.target.files && e.target.files.length > 0) {
                                setInvoiceFile(e.target.files[0]);
                              }
                            }} 
                            style={{ fontSize: '13px' }}
                          />
                          {invoiceFile && (
                            <p style={{ fontSize: '12px', color: 'var(--accent-color)', marginTop: '8px' }}>
                              Seleccionado: {invoiceFile.name}
                            </p>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }} className="mt-4">
                          <button className="btn-secondary" onClick={() => setCurrentStep(2)} style={{ flex: 1 }}>Atrás</button>
                          <button className="btn-primary" onClick={handleFinishPurchase} disabled={isFinishing} style={{ flex: 2 }}>
                            {isFinishing ? 'Guardando...' : 'Finalizar Compra'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================= PESTAÑA HISTORIAL ================= */}
            {activeTab === 'historial' && (
              <div>
                {!group ? (
                  <p style={styles.emptyListText}>Únete a un grupo familiar para ver el historial.</p>
                ) : history.length === 0 ? (
                  <div className="card text-center" style={{ padding: '32px 16px' }}>
                    <Calendar size={48} color="#475569" style={{ margin: '0 auto 12px' }} />
                    <p style={{ color: 'var(--text-secondary)' }}>No hay compras archivadas todavía.</p>
                  </div>
                ) : (
                  <div>
                    {history.map((h) => (
                      <div key={h.id} className="card" onClick={() => handleOpenDetails(h)} style={{ cursor: 'pointer' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <h4 style={{ fontWeight: '700' }}>{h.titulo}</h4>
                            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{formatDate(h.creado_en)} en {h.lugar}</span>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontWeight: '700', color: 'var(--accent-color)' }}>{formatUSD(h.total_usd)}</p>
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{formatBs(h.total_bs)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ================= PESTAÑA ESTADÍSTICAS ================= */}
            {activeTab === 'stats' && (
              <div>
                {!group ? (
                  <p style={styles.emptyListText}>Únete a un grupo para ver estadísticas.</p>
                ) : !groupStats ? (
                  <p style={styles.emptyListText}>Cargando estadísticas...</p>
                ) : (
                  <div>
                    {/* Tarjeta resumen mensual */}
                    <div className="card">
                      <h4 className="mb-3" style={{ fontWeight: '700', color: 'var(--accent-color)' }}>Comparativa Mensual</h4>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Este Mes ($)</span>
                          <h2 style={{ fontSize: '18px', fontWeight: '800', margin: '4px 0' }}>{formatUSD(groupStats.monthlySpent.currentMonth)}</h2>
                          <span style={{ fontSize: '12px', color: 'var(--accent-color)', fontWeight: '600' }}>{formatBs(groupStats.monthlySpentBs.currentMonth)}</span>
                        </div>
                        <div style={{ width: '1px', height: '50px', backgroundColor: 'var(--border-color)' }} />
                        <div style={{ flex: 1, textAlign: 'center' }}>
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Mes Anterior ($)</span>
                          <h2 style={{ fontSize: '18px', fontWeight: '800', margin: '4px 0' }}>{formatUSD(groupStats.monthlySpent.prevMonth)}</h2>
                          <span style={{ fontSize: '12px', color: 'var(--accent-color)', fontWeight: '600' }}>{formatBs(groupStats.monthlySpentBs.prevMonth)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Top 5 productos */}
                    <div className="card">
                      <h4 className="mb-4" style={{ fontWeight: '700', color: 'var(--accent-color)' }}>Top 5 Artículos más Comprados</h4>
                      {groupStats.topProducts.length === 0 ? (
                        <p style={styles.emptyListText}>Aún no hay suficientes datos registrados.</p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                          {groupStats.topProducts.map((p, idx) => {
                            const maxQty = groupStats.topProducts[0].cantidad;
                            const percentage = maxQty > 0 ? (p.cantidad / maxQty) * 100 : 0;
                            return (
                              <div key={p.nombre}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                                  <span style={{ fontWeight: '600' }}>#{idx + 1} {p.nombre}</span>
                                  <span style={{ color: 'var(--text-secondary)' }}>{p.cantidad} unids</span>
                                </div>
                                <div style={styles.progressBg}>
                                  <div style={{ ...styles.progressFill, width: `${percentage}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Navegación inferior */}
      <nav className="bottom-nav">
        <button 
          onClick={() => setActiveTab('perfil')} 
          className={`nav-item ${activeTab === 'perfil' ? 'active' : ''}`}
        >
          <User size={20} />
          <span>Perfil</span>
        </button>
        <button 
          onClick={() => setActiveTab('grupo')} 
          className={`nav-item ${activeTab === 'grupo' ? 'active' : ''}`}
        >
          <Group size={20} />
          <span>Mi Grupo</span>
        </button>
        <button 
          onClick={() => setActiveTab('lista')} 
          className={`nav-item ${activeTab === 'lista' ? 'active' : ''}`}
        >
          <CheckSquare size={20} />
          <span>Lista</span>
        </button>
        <button 
          onClick={() => setActiveTab('historial')} 
          className={`nav-item ${activeTab === 'historial' ? 'active' : ''}`}
        >
          <Calendar size={20} />
          <span>Historial</span>
        </button>
        <button 
          onClick={() => setActiveTab('stats')} 
          className={`nav-item ${activeTab === 'stats' ? 'active' : ''}`}
        >
          <BarChart size={20} />
          <span>Stats</span>
        </button>
      </nav>

      {/* ================= MODAL INVITACIONES RECIBIDAS ================= */}
      {showInvitationsModal && (
        <div style={styles.modalBg} className="center-flex">
          <div style={styles.modalBody} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800' }}>Invitaciones Pendientes</h3>
              <button onClick={() => setShowInvitationsModal(false)}>
                <X size={20} />
              </button>
            </div>

            {receivedInvitations.length === 0 ? (
              <p style={styles.emptyListText}>No tienes invitaciones de grupos familiares.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {receivedInvitations.map((inv) => (
                  <div key={inv.id} style={styles.inviteRow} className="card">
                    <p style={{ fontSize: '13px', lineHeight: '1.4', marginBottom: '10px' }}>
                      Has sido invitado a unirte al grupo familiar de <strong>{inv.grupos_familiares?.nombre}</strong>.
                    </p>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button 
                        className="btn-primary" 
                        onClick={() => {
                          acceptInvitation(inv.id, inv.grupo_id)
                            .then(() => {
                              setShowInvitationsModal(false);
                              setActiveTab('grupo');
                              alert('Te has unido al grupo familiar!');
                            })
                            .catch(err => alert(err.message));
                        }}
                        style={{ padding: '8px' }}
                      >
                        Aceptar
                      </button>
                      <button 
                        className="btn-danger" 
                        onClick={() => {
                          if (!confirm('¿Rechazar invitación?')) return;
                          rejectInvitation(inv.id)
                            .then(() => {
                              const updated = receivedInvitations.filter(i => i.id !== inv.id);
                              setReceivedInvitations(updated);
                            });
                        }}
                        style={{ padding: '8px' }}
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL DETALLES DEL HISTORIAL ================= */}
      {selectedCompra && (
        <div style={styles.modalBg} className="center-flex">
          <div style={{ ...styles.modalBody, height: '80%', overflowY: 'auto' }} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '800' }}>{selectedCompra.titulo}</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{formatDate(selectedCompra.creado_en)}</span>
              </div>
              <button onClick={() => setSelectedCompra(null)}>
                <X size={20} />
              </button>
            </div>

            {isLoadingDetails ? (
              <RefreshCw size={24} className="animate-spin" color="var(--accent-color)" />
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                  <span><MapPin size={12} style={{ display: 'inline', marginRight: '4px' }} /> {selectedCompra.lugar}</span>
                  {selectedCompra.tasa_bcv_dia && (
                    <span>Tasa: {selectedCompra.tasa_bcv_dia.toFixed(2)} Bs/$</span>
                  )}
                </div>

                <div style={styles.productsList} className="mb-4">
                  {compraProducts.map((p) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)', fontSize: '13px' }}>
                      <span><strong style={{ color: 'var(--accent-color)' }}>{p.cantidad}x</strong> {p.nombre}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{formatUSD(p.precio_usd)} c/u</span>
                    </div>
                  ))}
                </div>

                <div className="card text-center mb-4">
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-color)' }}>
                    <span>Total USD:</span>
                    <span style={{ fontWeight: '700' }}>{formatUSD(selectedCompra.total_usd)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', marginTop: '2px' }}>
                    <span>Total Bs:</span>
                    <span style={{ fontWeight: '700', color: 'var(--accent-color)' }}>{formatBs(selectedCompra.total_bs)}</span>
                  </div>
                </div>

                {selectedCompra.factura_url && (
                  <button className="btn-secondary mb-4" onClick={() => setInvoiceUrlToShow(selectedCompra.factura_url)} style={{ width: '100%' }}>
                    Ver Factura Adjunta 📄
                  </button>
                )}

                {role === 'admin' && (
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button className="btn-primary" onClick={handleStartEdit} style={{ flex: 1 }}>Editar</button>
                    <button className="btn-danger" onClick={() => handleDeletePurchase(selectedCompra)} style={{ flex: 1 }}>Eliminar</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL EDICIÓN DEL HISTORIAL ================= */}
      {isEditModalVisible && (
        <div style={styles.modalBg} className="center-flex">
          <div style={{ ...styles.modalBody, height: '85%', overflowY: 'auto' }} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800' }}>Editar Compra Histórica</h3>
              <button onClick={() => setIsEditModalVisible(false)}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Formulario */}
              <div>
                <div className="form-group">
                  <label className="form-label">Título</label>
                  <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Establecimiento</label>
                  <input type="text" value={editLugar} onChange={(e) => setEditLugar(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tasa BCV del Día</label>
                  <input type="number" value={editTasa} onChange={(e) => setEditTasa(e.target.value)} step="0.01" />
                </div>
              </div>

              {/* Factura */}
              <div>
                <h4 className="form-label mb-2">Comprobante / Factura</h4>
                {editInvoiceUrl ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: 'var(--accent-color)' }}>Factura registrada en la nube.</span>
                    <button onClick={() => setEditInvoiceUrl(null)} style={{ color: 'var(--error-color)', fontSize: '12px' }}>Quitar</button>
                  </div>
                ) : (
                  <div>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          setEditInvoiceFile(e.target.files[0]);
                        }
                      }} 
                    />
                    {editInvoiceFile && (
                      <p style={{ fontSize: '12px', color: 'var(--accent-color)', marginTop: '4px' }}>Seleccionado: {editInvoiceFile.name}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Productos */}
              <div>
                <h4 className="form-label mb-2">Artículos</h4>
                
                {/* Agregar producto al editar */}
                <form onSubmit={handleAddEditProduct} style={styles.addProdForm} className="mb-3">
                  <input 
                    type="text" 
                    placeholder="Producto..." 
                    value={newEditProdName} 
                    onChange={(e) => setNewEditProdName(e.target.value)} 
                    required 
                    style={{ flex: 3 }}
                  />
                  <input 
                    type="number" 
                    value={newEditProdQty} 
                    onChange={(e) => setNewEditProdQty(e.target.value)} 
                    min="1" 
                    style={{ width: '45px' }}
                  />
                  <input 
                    type="number" 
                    value={newEditProdPrice} 
                    onChange={(e) => setNewEditProdPrice(e.target.value)} 
                    placeholder="Precio"
                    step="0.01"
                    style={{ width: '65px' }}
                  />
                  <button type="submit" className="btn-primary" style={{ width: '36px', padding: '0', borderRadius: '8px' }}>
                    <Plus size={18} />
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {editProducts.map((ep) => (
                    <div key={ep.id} style={styles.editProductRow}>
                      <input 
                        type="text" 
                        value={ep.nombre} 
                        onChange={(e) => handleEditProductField(ep.id, 'nombre', e.target.value)} 
                        style={{ flex: 3, padding: '4px' }}
                      />
                      <input 
                        type="number" 
                        value={ep.cantidad} 
                        onChange={(e) => handleEditProductField(ep.id, 'cantidad', parseInt(e.target.value) || 0)} 
                        style={{ width: '40px', padding: '4px', textAlign: 'center' }}
                      />
                      <input 
                        type="number" 
                        value={ep.precio_usd} 
                        onChange={(e) => handleEditProductField(ep.id, 'precio_usd', parseFloat(e.target.value) || 0)} 
                        step="0.01"
                        style={{ width: '60px', padding: '4px', textAlign: 'right' }}
                      />
                      <button onClick={() => handleRemoveEditProduct(ep.id)} style={{ color: 'var(--error-color)' }}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Guardar cambios */}
              <div style={{ display: 'flex', gap: '12px' }} className="mt-4">
                <button className="btn-secondary" onClick={() => setIsEditModalVisible(false)} style={{ flex: 1 }}>Cancelar</button>
                <button className="btn-primary" onClick={handleSaveChanges} disabled={isSavingEdit} style={{ flex: 2 }}>
                  {isSavingEdit ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL DE FACTURA EN PANTALLA COMPLETA ================= */}
      {invoiceUrlToShow && (
        <div 
          style={{
            ...styles.fullScreenBg,
            overflow: isZoomed ? 'auto' : 'hidden',
            cursor: isZoomed ? 'zoom-out' : 'zoom-in'
          }}
          onClick={() => {
            if (isZoomed) {
              setIsZoomed(false);
            } else {
              setInvoiceUrlToShow(null);
            }
          }}
        >
          <button 
            style={styles.closeFullImageBtn}
            onClick={(e) => {
              e.stopPropagation();
              setInvoiceUrlToShow(null);
              setIsZoomed(false);
            }}
          >
            <X size={32} />
          </button>
          <img 
            src={invoiceUrlToShow} 
            alt="Factura adjunta" 
            style={isZoomed ? styles.fullScreenImageZoomed : styles.fullScreenImage} 
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomed(!isZoomed);
            }}
          />
          <div style={styles.zoomInstructionsWeb}>
            {isZoomed ? 'Haz clic en la imagen para reducir vista 🔍' : 'Haz clic en la imagen para ampliar 🔍'}
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  badgeCount: {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    backgroundColor: 'var(--error-color)',
    color: '#ffffff',
    fontSize: '9px',
    fontWeight: '800',
    borderRadius: '10px',
    padding: '1px 5px',
    border: '2px solid var(--bg-color)',
  },
  avatarCircle: {
    width: '64px',
    height: '64px',
    borderRadius: '32px',
    backgroundColor: '#059669',
    color: '#ffffff',
    fontSize: '24px',
    fontWeight: '700',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: '8px',
  },
  verifiedBadge: {
    fontSize: '10px',
    fontWeight: '700',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    color: 'var(--accent-color)',
    padding: '2px 6px',
    borderRadius: '4px',
    textTransform: 'uppercase',
  },
  codeContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  codeBox: {
    backgroundColor: '#0f172a',
    borderRadius: '8px',
    padding: '10px 14px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderColor: 'var(--border-color)',
    borderWidth: '1px',
    borderStyle: 'solid',
    cursor: 'pointer',
  },
  codeText: {
    fontFamily: 'monospace',
    fontWeight: '700',
    fontSize: '16px',
    letterSpacing: '1px',
    color: 'var(--accent-color)',
  },
  membersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  memberRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    paddingBottom: '10px',
    borderBottom: '1px solid var(--border-color)',
  },
  memberAvatar: {
    width: '36px',
    height: '36px',
    borderRadius: '18px',
    backgroundColor: 'var(--border-color)',
    color: 'var(--text-primary)',
    fontWeight: '700',
    fontSize: '13px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleAdmin: {
    fontSize: '10px',
    fontWeight: '700',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    color: 'var(--warning-color)',
    padding: '2px 6px',
    borderRadius: '4px',
    textTransform: 'uppercase',
  },
  roleMember: {
    fontSize: '10px',
    fontWeight: '700',
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    color: 'var(--text-secondary)',
    padding: '2px 6px',
    borderRadius: '4px',
    textTransform: 'uppercase',
  },
  stepper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '10px 0',
  },
  stepDot: {
    width: '10px',
    height: '10px',
    borderRadius: '5px',
  },
  stepLine: {
    height: '2px',
    width: '60px',
  },
  cancelListLink: {
    color: 'var(--error-color)',
    fontSize: '13px',
    fontWeight: '600',
  },
  addProdForm: {
    display: 'flex',
    gap: '8px',
    width: '100%',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: 'var(--card-color)',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    height: '38px',
  },
  searchBarInput: {
    border: 'none',
    backgroundColor: 'transparent',
    padding: '0 8px',
  },
  emptyListText: {
    textAlign: 'center',
    color: 'var(--text-secondary)',
    padding: '20px 0',
  },
  productsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  productRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: '8px',
    borderBottom: '1px solid var(--border-color)',
  },
  shoppingRow: {
    display: 'flex',
    alignItems: 'center',
    paddingBottom: '8px',
    borderBottom: '1px solid var(--border-color)',
  },
  totalBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    borderColor: 'var(--accent-color)',
    borderStyle: 'solid',
  },
  totalBannerLabel: {
    fontSize: '11px',
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
  },
  totalBannerValUsd: {
    fontSize: '20px',
    fontWeight: '800',
  },
  totalBannerValBs: {
    fontSize: '18px',
    color: 'var(--accent-color)',
    fontWeight: '700',
  },
  progressBg: {
    height: '6px',
    backgroundColor: 'var(--bg-color)',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: 'var(--accent-color)',
    borderRadius: '3px',
  },
  modalBg: {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    backgroundColor: 'rgba(9, 13, 22, 0.7)',
    zIndex: 100,
    padding: '16px',
  },
  modalBody: {
    width: '100%',
    maxWidth: '440px',
    backgroundColor: 'var(--bg-color)',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
    margin: 0,
  },
  editProductRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--card-color)',
    padding: '6px 10px',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
  },
  fullScreenBg: {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    backgroundColor: '#090d16',
    zIndex: 200,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeFullImageBtn: {
    position: 'absolute',
    top: '40px',
    right: '20px',
    color: '#ffffff',
  },
  fullScreenImage: {
    maxWidth: '90%',
    maxHeight: '80%',
    objectFit: 'contain',
    transition: 'transform 0.2s ease-in-out',
  },
  fullScreenImageZoomed: {
    maxWidth: 'none',
    maxHeight: 'none',
    width: '180%',
    height: 'auto',
    cursor: 'zoom-out',
    display: 'block',
    margin: 'auto',
  },
  zoomInstructionsWeb: {
    position: 'absolute',
    bottom: '40px',
    color: '#94a3b8',
    fontSize: '12px',
    fontWeight: '600',
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    padding: '6px 12px',
    borderRadius: '20px',
    pointerEvents: 'none',
    left: '50%',
    transform: 'translateX(-50%)',
  },
};
