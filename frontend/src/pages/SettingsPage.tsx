import { FormEvent, useEffect, useState } from 'react';
import { Bell, Check, RotateCcw, Sliders } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { CurrencyCode, PeriodFilterKey } from '../types/finance';
import { PERIOD_OPTIONS } from '../utils/period';
import { AlertMessage, Button, Card, Modal, Select } from '../components/ui';

export function SettingsPage() {
  const { isDemoMode, user, updateUser, preferences, updatePreferences, restoreDemoData } = useFinanz();
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(user.currency);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  useEffect(() => {
    setSelectedCurrency(user.currency);
  }, [user.currency]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaved(false);

    setSaving(true);
    try {
      if (selectedCurrency !== user.currency) {
        const result = await updateUser({ currency: selectedCurrency });
        if (!result.ok) {
          setError(result.error || 'No se pudo guardar la configuración de moneda.');
          return;
        }
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = () => {
    restoreDemoData();
    setConfirmRestoreOpen(false);
    setRestored(true);
    setTimeout(() => setRestored(false), 3000);
  };

  const ToggleRow = ({
    label,
    description,
    checked,
    onChange,
  }: {
    label: string;
    description: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }) => (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-finanz-border bg-finanz-surface p-3.5 transition-colors hover:bg-finanz-surface/80">
      <div>
        <p className="text-sm font-medium text-finanz-text">{label}</p>
        <p className="text-xs text-finanz-muted">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-emerald-500"
      />
    </label>
  );

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-finanz-text">Configuración</h2>
        <p className="text-sm text-finanz-muted">Personaliza moneda, visualización y alertas de tu cuenta</p>
      </div>

      {error && <AlertMessage variant="error">{error}</AlertMessage>}

      {saved && (
        <AlertMessage variant="success" title="Preferencias actualizadas">
          Tu moneda y preferencias de visualización se guardaron correctamente.
        </AlertMessage>
      )}

      {restored && (
        <AlertMessage variant="info" title="Datos de demostración restaurados">
          Se restablecieron los movimientos, presupuestos, categorías y metas iniciales de demostración.
        </AlertMessage>
      )}

      <Card className="space-y-4">
        <div className="flex items-center gap-2 border-b border-finanz-border pb-3">
          <Sliders className="h-4 w-4 text-finanz-primary" />
          <h3 className="text-sm font-semibold text-finanz-text">Moneda y visualización</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Moneda principal"
            value={selectedCurrency}
            onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
            options={[
              { value: 'COP', label: 'COP — Peso Colombiano' },
              { value: 'USD', label: 'USD — Dólar Estadounidense' },
              { value: 'EUR', label: 'EUR — Euro' },
            ]}
          />
          <Select
            label="Periodo predeterminado"
            value={preferences.defaultPeriod}
            onChange={(e) =>
              updatePreferences({
                defaultPeriod: e.target.value as PeriodFilterKey,
              })
            }
            options={PERIOD_OPTIONS}
          />
        </div>

        <ToggleRow
          label="Cifras compactas en tarjetas KPI"
          description="Muestra montos grandes abreviados (ej. $2,5M en lugar de $2.500.000)"
          checked={preferences.compactNumbers}
          onChange={(val) => updatePreferences({ compactNumbers: val })}
        />

        <ToggleRow
          label="Mostrar alertas de presupuesto en Dashboard"
          description="Destaca en el inicio los presupuestos en advertencia, críticos o excedidos"
          checked={preferences.showBudgetAlertsOnDashboard}
          onChange={(val) => updatePreferences({ showBudgetAlertsOnDashboard: val })}
        />
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-finanz-border pb-3">
          <Bell className="h-4 w-4 text-finanz-primary" />
          <h3 className="text-sm font-semibold text-finanz-text">Notificaciones</h3>
        </div>

        <ToggleRow
          label="Alerta preventiva de presupuesto (75%)"
          description="Recibe un aviso cuando te acerques al límite configurado"
          checked={preferences.notifyBudgetWarning}
          onChange={(val) => updatePreferences({ notifyBudgetWarning: val })}
        />
        <ToggleRow
          label="Alerta por presupuesto excedido"
          description="Notifica inmediatamente cuando un gasto supere el 100% del presupuesto"
          checked={preferences.notifyBudgetExceeded}
          onChange={(val) => updatePreferences({ notifyBudgetExceeded: val })}
        />
        <ToggleRow
          label="Hitos de metas de ahorro"
          description="Celebra cuando completes el 50% o el 100% de una meta"
          checked={preferences.notifyGoalMilestone}
          onChange={(val) => updatePreferences({ notifyGoalMilestone: val })}
        />
      </Card>

      {isDemoMode && (
        <Card className="flex flex-col justify-between gap-4 border-finanz-warning/25 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-finanz-text">Persistencia local de demostración</h3>
            <p className="mt-0.5 text-xs text-finanz-muted">
              Modo demostración activo: puedes restablecer los datos locales de ejemplo.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => setConfirmRestoreOpen(true)}
          >
            Restaurar demo
          </Button>
        </Card>
      )}

      <div className="flex justify-end">
        <Button type="submit" leftIcon={<Check className="h-4 w-4" />} isLoading={saving}>
          Guardar preferencias
        </Button>
      </div>

      {isDemoMode && (
        <Modal
          isOpen={confirmRestoreOpen}
          onClose={() => setConfirmRestoreOpen(false)}
          title="Restaurar datos de demostración"
          maxWidth="max-w-md"
        >
          <p className="text-sm text-finanz-muted">
            Se restablecerán todos los movimientos, categorías personalizadas, presupuestos y metas a su estado inicial de demostración.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setConfirmRestoreOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" variant="danger" onClick={handleRestore}>
              Restaurar ahora
            </Button>
          </div>
        </Modal>
      )}
    </form>
  );
}
