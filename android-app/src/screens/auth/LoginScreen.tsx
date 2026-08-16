import React, { useState } from 'react';
import { StyleSheet, Text, View, Pressable, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SafeAreaView } from 'react-native-safe-area-context';

export const LoginScreen: React.FC = () => {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const validate = () => {
    setErrorMsg('');
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Por favor completa todos los campos.');
      return false;
    }
    if (isRegister && !nombre.trim()) {
      setErrorMsg('Por favor ingresa tu nombre.');
      return false;
    }
    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setIsLoading(true);
    try {
      if (isRegister) {
        await register(email.trim(), password, nombre.trim());
        Alert.alert('Éxito', 'Cuenta creada con éxito.');
      } else {
        await login(email.trim(), password);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Ocurrió un error al procesar la solicitud.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Logo y Branding */}
          <View style={styles.logoContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="cart" size={48} color="#10b981" />
            </View>
            <Text style={styles.brandName}>Mercado en Familia</Text>
            <Text style={styles.tagline}>Gestiona tus compras colaborativas y tu presupuesto</Text>
          </View>

          {/* Formulario */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>{isRegister ? 'Crear Cuenta' : 'Iniciar Sesión'}</Text>
            
            {errorMsg ? <Text style={styles.errorBanner}>{errorMsg}</Text> : null}

            {isRegister && (
              <CustomInput
                label="Nombre"
                placeholder="Ingresa tu nombre"
                iconName="person-outline"
                value={nombre}
                onChangeText={setNombre}
                autoCapitalize="words"
              />
            )}

            <CustomInput
              label="Correo Electrónico"
              placeholder="correo@ejemplo.com"
              iconName="mail-outline"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <CustomInput
              label="Contraseña"
              placeholder="••••••••"
              iconName="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />

            <CustomButton
              title={isRegister ? 'Registrarse' : 'Ingresar'}
              onPress={handleSubmit}
              isLoading={isLoading}
              style={styles.submitBtn}
            />

            {/* Alternar entre login y registro */}
            <Pressable
              onPress={() => {
                setIsRegister(!isRegister);
                setErrorMsg('');
              }}
              style={styles.toggleLink}
            >
              <Text style={styles.toggleText}>
                {isRegister ? '¿Ya tienes una cuenta? Inicia Sesión' : '¿No tienes cuenta? Regístrate aquí'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a', // Slate-900
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#1e293b', // Slate-800
    borderColor: '#334155', // Slate-700
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  brandName: {
    fontSize: 26,
    fontWeight: '800',
    color: '#f8fafc', // Slate-50
    marginBottom: 8,
  },
  tagline: {
    fontSize: 14,
    color: '#64748b', // Slate-500
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  formCard: {
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 20,
    padding: 20,
    borderColor: '#334155', // Slate-700
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 20,
  },
  errorBanner: {
    backgroundColor: '#fca5a5',
    color: '#991b1b',
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: 8,
  },
  toggleLink: {
    marginTop: 20,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 13,
    color: '#10b981', // Emerald-500
    fontWeight: '500',
  },
});
