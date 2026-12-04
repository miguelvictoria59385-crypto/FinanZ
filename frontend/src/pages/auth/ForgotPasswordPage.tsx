import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { AlertMessage, Button, Input } from '../../components/ui';
import { AuthShell } from './AuthShell';

const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [demoSent, setDemoSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!IS_DEMO_MODE) {
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Ingresa un correo electrónico válido para la demostración.');
      return;
    }
    setDemoSent(true);
  };

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Restablecimiento de acceso a tu cuenta FinanZ"
    >
      {!IS_DEMO_MODE ? (
        <div className="space-y-4">
          <AlertMessage variant="warning" title="Funcionalidad aún no disponible">
            La recuperación automática de contraseña por correo electrónico todavía no está habilitada en esta versión
            del sistema. Si olvidaste tu acceso, contacta al administrador de la plataforma.
          </AlertMessage>
          <Link to="/login" className="block">
            <Button variant="secondary" className="w-full" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Volver a iniciar sesión
            </Button>
          </Link>
        </div>
      ) : demoSent ? (
        <div className="space-y-4">
          <AlertMessage variant="info" title="[Modo Demostración] Simulación completada">
            En modo demostración no se envían correos reales. En un entorno con SMTP habilitado se enviaría un enlace
            a <strong>{email}</strong>.
          </AlertMessage>
          <Link to="/login" className="block">
            <Button variant="secondary" className="w-full" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Volver a iniciar sesión
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <AlertMessage variant="info" title="Modo demostración">
            Esta simulación no envía correos electrónicos reales.
          </AlertMessage>

          <Input
            label="Correo electrónico registrado"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            leftIcon={<Mail className="h-4 w-4" />}
            placeholder="alex@universidad.edu.co"
          />

          <Button type="submit" className="w-full" size="lg">
            Simular recuperación (Demo)
          </Button>

          <Link
            to="/login"
            className="flex items-center justify-center gap-1.5 pt-2 text-xs font-medium text-finanz-muted hover:text-finanz-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al inicio de sesión
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
