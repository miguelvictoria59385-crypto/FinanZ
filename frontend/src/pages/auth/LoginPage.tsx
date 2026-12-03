import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { useFinanz } from '../../context/FinanzContext';
import { AlertMessage, Button, Input } from '../../components/ui';
import { AuthShell } from './AuthShell';

export function LoginPage() {
  const { isDemoMode, login, authError, clearAuthError } = useFinanz();
  const navigate = useNavigate();

  const [email, setEmail] = useState(isDemoMode ? 'alex.rivera@universidad.edu.co' : '');
  const [password, setPassword] = useState(isDemoMode ? 'FinanZ2026!' : '');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authError) {
      setFormError(authError);
    }
  }, [authError]);

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Ingresa un correo electrónico válido.';
    }
    if (!password || password.length < 6) {
      next.password = 'La contraseña debe tener al menos 6 caracteres.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');
    clearAuthError();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      if (!result.ok) {
        setFormError(result.error || 'No se pudo iniciar sesión.');
        return;
      }
      navigate('/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Bienvenido de nuevo"
      subtitle="Ingresa a tu espacio financiero para revisar tus movimientos y metas"
    >
      {formError && (
        <div className="mb-4">
          <AlertMessage variant="error">{formError}</AlertMessage>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Correo electrónico"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          leftIcon={<Mail className="h-4 w-4" />}
          placeholder="tu.correo@universidad.edu.co"
        />

        <Input
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          leftIcon={<Lock className="h-4 w-4" />}
          placeholder="••••••••"
        />

        <div className="flex items-center justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-finanz-primary hover:text-finanz-secondary"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <Button type="submit" className="w-full" size="lg" isLoading={submitting}>
          Iniciar sesión
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-finanz-muted">
        ¿Aún no tienes cuenta?{' '}
        <Link to="/register" className="font-semibold text-finanz-primary hover:text-finanz-secondary">
          Crear cuenta gratuita
        </Link>
      </p>
    </AuthShell>
  );
}
