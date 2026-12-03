import { FormEvent, useEffect, useState } from 'react';
import { Check, GraduationCap, Mail, User } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { AlertMessage, Badge, Button, Card, Input, Select } from '../components/ui';
import { CurrencyCode } from '../types/finance';

export function ProfilePage() {
  const { user, updateUser } = useFinanz();

  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [currency, setCurrency] = useState<CurrencyCode>(user.currency);
  const [university, setUniversity] = useState(user.university || '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(user.fullName);
    setEmail(user.email);
    setCurrency(user.currency);
    setUniversity(user.university || '');
  }, [user.fullName, user.email, user.currency, user.university]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaved(false);

    if (fullName.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }

    setSaving(true);
    try {
      const result = await updateUser({
        fullName: fullName.trim(),
        currency,
        university: university.trim(),
      });
      if (!result.ok) {
        setError(result.error || 'No se pudo actualizar el perfil.');
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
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

      {error && <AlertMessage variant="error">{error}</AlertMessage>}

      <Card>
        <div className="mb-6 flex items-center gap-4 border-b border-finanz-border pb-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-finanz-primary/20 text-xl font-bold text-finanz-secondary">
            {user.avatarInitials}
          </div>
          <div>
            <h3 className="text-lg font-bold text-finanz-text">{user.fullName}</h3>
            <p className="text-xs text-finanz-muted">{user.email}</p>
            <div className="mt-2 flex gap-2">
              <Badge variant="primary">
                {user.role === 'ADMIN' ? 'Administrador' : 'Cuenta Estudiantil'}
              </Badge>
              <Badge variant="neutral">Moneda: {user.currency}</Badge>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nombre completo"
            name="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            leftIcon={<User className="h-4 w-4" />}
          />

          <Input
            label="Correo electrónico"
            name="email"
            type="email"
            value={email}
            disabled
            leftIcon={<Mail className="h-4 w-4" />}
          />

          <Select
            label="Moneda principal"
            name="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            options={[
              { value: 'COP', label: 'COP — Peso Colombiano' },
              { value: 'USD', label: 'USD — Dólar Estadounidense' },
              { value: 'EUR', label: 'EUR — Euro' },
            ]}
          />

          <Input
            label="Programa académico / Carrera"
            name="university"
            value={university}
            onChange={(e) => setUniversity(e.target.value)}
            leftIcon={<GraduationCap className="h-4 w-4" />}
            placeholder="Ej. Ingeniería de Sistemas"
          />

          <div className="flex justify-end pt-2">
            <Button type="submit" leftIcon={<Check className="h-4 w-4" />} isLoading={saving}>
              Actualizar perfil
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
