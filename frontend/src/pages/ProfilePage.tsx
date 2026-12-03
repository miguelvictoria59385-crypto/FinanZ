import { FormEvent, useState } from 'react';
import { Check, GraduationCap, Mail, User } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { AlertMessage, Badge, Button, Card, Input } from '../components/ui';

export function ProfilePage() {
  const { user, updateUser } = useFinanz();

  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [university, setUniversity] = useState(user.university || '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }

    const initials = fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

    updateUser({
      fullName: fullName.trim(),
      email: email.trim(),
      university: university.trim(),
      avatarInitials: initials || 'FZ',
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-finanz-text">Perfil del Usuario</h2>
        <p className="text-sm text-finanz-muted">Administra tu información personal y académica</p>
      </div>

      {saved && (
        <AlertMessage variant="success" title="Perfil actualizado">
          Tus datos personales se guardaron correctamente.
        </AlertMessage>
      )}

      <Card>
        <div className="mb-6 flex items-center gap-4 border-b border-finanz-border pb-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-finanz-primary/20 text-xl font-bold text-finanz-secondary">
            {user.avatarInitials}
          </div>
          <div>
            <h3 className="text-lg font-bold text-finanz-text">{user.fullName}</h3>
            <p className="text-xs text-finanz-muted">{user.email}</p>
            <div className="mt-2 flex gap-2">
              <Badge variant="primary">Cuenta Estudiantil</Badge>
              <Badge variant="neutral">Moneda: {user.currency}</Badge>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nombre completo"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            leftIcon={<User className="h-4 w-4" />}
          />

          <Input
            label="Correo electrónico"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
          />

          <Input
            label="Programa académico / Carrera"
            value={university}
            onChange={(e) => setUniversity(e.target.value)}
            leftIcon={<GraduationCap className="h-4 w-4" />}
            error={error}
          />

          <div className="flex justify-end pt-2">
            <Button type="submit" leftIcon={<Check className="h-4 w-4" />}>
              Actualizar perfil
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

