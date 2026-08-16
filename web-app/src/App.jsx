import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GroupProvider } from './context/GroupContext';
import { AuthScreen } from './screens/AuthScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { PrivateDashboardScreen } from './screens/PrivateDashboardScreen';
import { RefreshCw } from 'lucide-react';

const AppContent = () => {
  const { session, isLoading } = useAuth();
  const [showPrivateCart, setShowPrivateCart] = useState(false);

  if (isLoading) {
    return (
      <div style={styles.spinnerContainer} className="center-flex">
        <RefreshCw size={42} className="animate-spin" style={{ color: 'var(--accent-color)' }} />
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (showPrivateCart) {
    return <PrivateDashboardScreen onClose={() => setShowPrivateCart(false)} />;
  }

  return <DashboardScreen onOpenPrivateCart={() => setShowPrivateCart(true)} />;
};

function App() {
  return (
    <AuthProvider>
      <GroupProvider>
        <AppContent />
      </GroupProvider>
    </AuthProvider>
  );
}

const styles = {
  spinnerContainer: {
    height: '100vh',
    width: '100vw',
    backgroundColor: 'var(--bg-color)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
};

export default App;
