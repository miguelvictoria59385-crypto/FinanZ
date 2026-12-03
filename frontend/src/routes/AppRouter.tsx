import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useFinanz } from '../context/FinanzContext';
import { MainLayout } from '../components/layout/MainLayout';
import { LoadingState } from '../components/ui';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { DashboardPage } from '../pages/DashboardPage';
import { TransactionsPage } from '../pages/TransactionsPage';
import { CategoriesPage } from '../pages/CategoriesPage';
import { BudgetsPage } from '../pages/BudgetsPage';
import { SavingGoalsPage } from '../pages/SavingGoalsPage';
import { StatisticsPage } from '../pages/StatisticsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { ProfilePage } from '../pages/ProfilePage';

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-finanz-bg text-finanz-text">
      <LoadingState message="Verificando sesión..." />
    </div>
  );
}

function ProtectedShell() {
  const { isAuthenticated, authLoading } = useFinanz();
  if (authLoading) {
    return <AuthLoadingScreen />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <MainLayout />;
}

function PublicAuthRoute({ children }: { children: JSX.Element }) {
  const { isAuthenticated, authLoading } = useFinanz();
  if (authLoading) {
    return <AuthLoadingScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export function AppRouter() {
  const { isAuthenticated, authLoading } = useFinanz();

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            authLoading ? (
              <AuthLoadingScreen />
            ) : (
              <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />
            )
          }
        />
        <Route
          path="/login"
          element={
            <PublicAuthRoute>
              <LoginPage />
            </PublicAuthRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicAuthRoute>
              <RegisterPage />
            </PublicAuthRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        <Route element={<ProtectedShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/budgets" element={<BudgetsPage />} />
          <Route path="/saving-goals" element={<SavingGoalsPage />} />
          <Route path="/statistics" element={<StatisticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route
          path="*"
          element={
            authLoading ? (
              <AuthLoadingScreen />
            ) : (
              <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
