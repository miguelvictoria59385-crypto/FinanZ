import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, User } from 'lucide-react';
import { useFinanz } from '../../context/FinanzContext';
import { AlertMessage, Button, Input } from '../../components/ui';
import { AuthShell } from './AuthShell';

export function RegisterPage() {
  const { register, clearAuthError } = useFinanz();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      next.fullName = 'Ingresa tu nombre completo (mínimo 2 caracteres).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Ingresa un correo electrónico válido.';
    }
    if (password.length < 8) {
      next.password = 'La contraseña debe tener al menos 8 caracteres.';
    } else if (new TextEncoder().encode(password).length > 72) {
      next.password = 'La contraseña no puede superar los 72 bytes.';
    }
    if (confirmPassword !== password) {
      next.confirmPassword = 'Las contraseñas no coinciden.';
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
      const result = await register(fullName.trim(), email.trim(), password);
      if (!result.ok) {
        setFormError(result.error || 'No se pudo crear la cuenta.');
        return;
      }
      navigate('/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Crea tu cuenta en FinanZ"
      subtitle="Organiza tus ingresos, presupuestos y metas de ahorro en un solo lugar"
    >
      {formError && (
        <div className="mb-4">
          <AlertMessage variant="error">{formError}</AlertMessage>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Nombre completo"
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
          leftIcon={<User className="h-4 w-4" />}
          placeholder="Ej. Alex Rivera"
        />

        <Input
          label="Correo electrónico"
          name="email"
          type="email"
          autoComplete="email"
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
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          leftIcon={<Lock className="h-4 w-4" />}
          placeholder="Mínimo 8 caracteres"
        />

        <Input
          label="Confirmar contraseña"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={errors.confirmPassword}
          leftIcon={<Lock className="h-4 w-4" />}
          placeholder="Repite tu contraseña"
        />

        <Button type="submit" className="w-full" size="lg" isLoading={submitting}>
          Crear cuenta
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-finanz-muted">
        ¿Ya tienes una cuenta?{' '}
        <Link to="/login" className="font-semibold text-finanz-primary hover:text-finanz-secondary">
          Inicia sesión
        </Link>
      </p>
    </AuthShell>
  );
}
