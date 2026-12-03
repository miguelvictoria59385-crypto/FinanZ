import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { useFinanz } from '../../context/FinanzContext';
import { AlertMessage, Button, Input } from '../../components/ui';
import { AuthShell } from './AuthShell';

export function LoginPage() {
  const { loginDemo } = useFinanz();
  const navigate = useNavigate();

  const [email, setEmail] = useState('alex.rivera@universidad.edu.co');
  const [password, setPassword] = useState('FinanZ2026!');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState('');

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    loginDemo(email.trim());
    navigate('/dashboard');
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
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          leftIcon={<Mail className="h-4 w-4" />}
          placeholder="alex@universidad.edu.co"
        />

        <Input
          label="Contraseña"
          name="password"
          type="password"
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

        <Button type="submit" className="w-full" size="lg">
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

