import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { AlertMessage, Button, Input } from '../../components/ui';
import { AuthShell } from './AuthShell';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Ingresa un correo electrónico válido para enviar el enlace.');
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Te enviaremos instrucciones para restablecer el acceso a tu cuenta"
    >
      {sent ? (
        <div className="space-y-4">
          <AlertMessage variant="success" title="Enlace enviado">
            Si existe una cuenta asociada a <strong>{email}</strong>, recibirás un correo con las instrucciones en
            unos minutos.
          </AlertMessage>
          <Link to="/login" className="block">
            <Button variant="secondary" className="w-full" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Volver a iniciar sesión
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
            Enviar enlace de recuperación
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

