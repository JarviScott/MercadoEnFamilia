import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, User, ShieldAlert } from 'lucide-react';

export const AuthScreen = () => {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Por favor completa todos los campos obligatorios.');
      return;
    }
    if (!isLogin && !nombre.trim()) {
      setErrorMsg('Por favor ingresa tu nombre.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password, nombre.trim());
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Ocurrió un error inesperado al procesar tu solicitud.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={styles.authContainer} className="center-flex">
      <div style={styles.authCard} className="card">
        <div style={styles.logoContainer} className="center-flex mb-5">
          <div style={styles.logoBadge}>🛒</div>
          <h1 style={styles.logoText}>MercadoEnFamilia</h1>
          <p style={styles.logoSubtext}>Tu despensa y presupuesto bimonetario</p>
        </div>

        <h2 style={styles.title}>{isLogin ? 'Iniciar Sesión' : 'Crear Cuenta'}</h2>
        <p style={styles.subtitle}>
          {isLogin ? 'Ingresa tus datos para continuar' : 'Regístrate para planificar con tu familia'}
        </p>

        {errorMsg ? (
          <div style={styles.errorBanner} className="mb-4">
            <ShieldAlert size={18} color="#ef4444" style={{ marginRight: '8px', flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Nombre Completo</label>
              <div style={styles.inputWrapper}>
                <User size={18} style={styles.inputIcon} />
                <input
                  type="text"
                  placeholder="Tu nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                  style={styles.inputWithIcon}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Correo Electrónico</label>
            <div style={styles.inputWrapper}>
              <Mail size={18} style={styles.inputIcon} />
              <input
                type="email"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={styles.inputWithIcon}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Contraseña</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} style={styles.inputIcon} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                style={styles.inputWithIcon}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary mt-4" disabled={isLoading} style={styles.submitBtn}>
            {isLoading ? 'Procesando...' : isLogin ? 'Ingresar' : 'Registrar Cuenta'}
          </button>
        </form>

        <div style={styles.switchContainer} className="mt-5">
          <span style={{ color: 'var(--text-secondary)' }}>
            {isLogin ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
          </span>
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setErrorMsg('');
            }}
            style={styles.switchLink}
          >
            {isLogin ? 'Regístrate aquí' : 'Inicia sesión'}
          </button>
        </div>
      </div>
    </div>
  );
};

const styles = {
  authContainer: {
    minHeight: '100vh',
    width: '100%',
    padding: '24px',
    backgroundColor: 'var(--bg-color)',
  },
  authCard: {
    width: '100%',
    maxWidth: '400px',
    padding: '32px 24px',
    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)',
  },
  logoContainer: {
    flexDirection: 'column',
    gap: '8px',
  },
  logoBadge: {
    fontSize: '36px',
  },
  logoText: {
    fontSize: '22px',
    fontWeight: '800',
    letterSpacing: '-0.025em',
    color: 'var(--text-primary)',
  },
  logoSubtext: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
  },
  title: {
    fontSize: '20px',
    fontWeight: '700',
    letterSpacing: '-0.025em',
    marginBottom: '4px',
  },
  subtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary)',
    marginBottom: '24px',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  },
  inputIcon: {
    position: 'absolute',
    left: '12px',
    color: 'var(--text-secondary)',
    pointerEvents: 'none',
  },
  inputWithIcon: {
    paddingLeft: '40px',
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px',
    borderRadius: '8px',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    color: 'var(--error-color)',
    fontSize: '13px',
  },
  submitBtn: {
    height: '46px',
  },
  switchContainer: {
    fontSize: '13px',
    textAlign: 'center',
  },
  switchLink: {
    color: 'var(--accent-color)',
    fontWeight: '600',
    marginLeft: '4px',
  },
};
