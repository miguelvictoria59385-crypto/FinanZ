import { FormEvent, useState } from 'react';
import { Calendar, Coins, Pencil, Plus, RefreshCw, Target, Trash2 } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { SavingGoal } from '../types/finance';
import { formatCurrency, formatDate } from '../utils/formatters';
import { calculateMoneyPercentage, clampPercentage, parseMoneyInputByCurrency, subtractMoney } from '../utils/money';
import { getLocalTodayIso } from '../utils/period';
import {
  AlertMessage,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  ProgressBar,
} from '../components/ui';

export function SavingGoalsPage() {
  const {
    isDemoMode,
    user,
    savingGoals,
    goalsLoading,
    goalsError,
    refreshGoals,
    loadGoalContributions,
    addSavingGoal,
    updateSavingGoal,
    deleteSavingGoal,
    addGoalContribution,
    deleteGoalContribution,
  } = useFinanz();

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('2027-06-30');
  const [goalError, setGoalError] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  const [deletingGoal, setDeletingGoal] = useState<SavingGoal | null>(null);
  const [deletingGoalBusy, setDeletingGoalBusy] = useState(false);

  const [selectedGoal, setSelectedGoal] = useState<SavingGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribDate, setContribDate] = useState(getLocalTodayIso());
  const [contribNote, setContribNote] = useState('');
  const [contribError, setContribError] = useState('');
  const [contribLoading, setContribLoading] = useState(false);
  const [savingContrib, setSavingContrib] = useState(false);
  const [deletingContribId, setDeletingContribId] = useState<number | null>(null);

  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = (variant: 'success' | 'error', message: string) => {
    setFeedback({ variant, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalDeadline('2027-06-30');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: SavingGoal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTarget(String(goal.targetAmount));
    setGoalDeadline(goal.deadline || '');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const openContributionsModal = async (goal: SavingGoal) => {
    setContribError('');
    setContribDate(getLocalTodayIso());
    setSelectedGoal(goal);
    if (!isDemoMode) {
      setContribLoading(true);
      try {
        await loadGoalContributions(goal.id);
      } catch {
        setContribError('No se pudo cargar el historial de aportes.');
      } finally {
        setContribLoading(false);
      }
    }
  };

  const handleSaveGoal = async (e: FormEvent) => {
    e.preventDefault();
    if (savingGoal) return;
    setGoalError('');

    const target = parseMoneyInputByCurrency(goalTarget, user.currency);
    if (goalName.trim().length < 2) {
      setGoalError('Ingresa un nombre descriptivo para la meta.');
      return;
    }
    if (target === null) {
      setGoalError(
        user.currency === 'COP'
          ? 'El monto objetivo debe ser un entero positivo válido.'
          : 'El monto objetivo debe ser un valor positivo válido.'
      );
      return;
    }
    if (!goalDeadline) {
      setGoalError('Selecciona una fecha límite.');
      return;
    }

    const payload = { name: goalName.trim(), targetAmount: target, deadline: goalDeadline };
    setSavingGoal(true);
    try {
      const result = editingGoal
        ? await updateSavingGoal(editingGoal.id, payload)
        : await addSavingGoal(payload);

      if (!result.ok) {
        setGoalError(result.error || 'No se pudo guardar la meta.');
        return;
      }
      setGoalModalOpen(false);
      showFeedback(
        'success',
        editingGoal ? 'Meta actualizada correctamente.' : 'Meta de ahorro creada correctamente.'
      );
    } finally {
      setSavingGoal(false);
    }
  };

  const handleConfirmDeleteGoal = async () => {
    if (!deletingGoal || deletingGoalBusy) return;
    setDeletingGoalBusy(true);
    try {
      const result = await deleteSavingGoal(deletingGoal.id);
      setDeletingGoal(null);
      if (!result.ok) {
        showFeedback('error', result.error || 'No se pudo eliminar la meta.');
        return;
      }
      showFeedback('success', 'Meta eliminada correctamente.');
    } finally {
      setDeletingGoalBusy(false);
    }
  };

  const handleAddContribution = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedGoal || savingContrib) return;
    setContribError('');

    const amount = parseMoneyInputByCurrency(contribAmount, user.currency);
    if (amount === null) {
      setContribError(
        user.currency === 'COP'
          ? 'El aporte debe ser un monto entero mayor que cero.'
          : 'El aporte debe ser un monto mayor que cero.'
      );
      return;
    }

    setSavingContrib(true);
    try {
      const result = await addGoalContribution(selectedGoal.id, {
        amount,
        contributionDate: contribDate,
        note: contribNote.trim() || 'Aporte a meta',
      });

      if (!result.ok) {
        setContribError(result.error || 'No se pudo registrar el aporte.');
        return;
      }
      setContribAmount('');
      setContribNote('');
    } finally {
      setSavingContrib(false);
    }
  };

  const handleDeleteContribution = async (goalId: number, contributionId: number) => {
    if (deletingContribId !== null) return;
    setContribError('');
    setDeletingContribId(contributionId);
    try {
      const result = await deleteGoalContribution(goalId, contributionId);
      if (!result.ok) {
        setContribError(result.error || 'No se pudo eliminar el aporte.');
      }
    } finally {
      setDeletingContribId(null);
    }
  };

  const activeGoalInModal = selectedGoal
    ? savingGoals.find((g) => g.id === selectedGoal.id) || null
    : null;

  if (!isDemoMode && goalsLoading && savingGoals.length === 0) {
    return <LoadingState message="Cargando metas de ahorro..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-finanz-text">Metas de Ahorro</h2>
          <p className="text-sm text-finanz-muted">Planifica tus objetivos financieros y registra cada aporte</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateGoal}>
          Crear meta
        </Button>
      </div>

      {!isDemoMode && goalsError && (
        <div className="space-y-3">
          <AlertMessage variant="error">{goalsError}</AlertMessage>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void refreshGoals()}
          >
            Reintentar
          </Button>
        </div>
      )}

      {feedback && <AlertMessage variant={feedback.variant}>{feedback.message}</AlertMessage>}

      {savingGoals.length === 0 ? (
        <EmptyState
          icon={<Target className="h-6 w-6" />}
          title="Sin metas de ahorro"
          description="Crea tu primera meta para empezar a construir tu fondo estudiantil."
          action={<Button size="sm" onClick={openCreateGoal}>Crear meta</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {savingGoals.map((goal) => {
            const rawPct =
              goal.percentageCompleted ?? calculateMoneyPercentage(goal.currentAmount, goal.targetAmount);
            const visualPct = clampPercentage(rawPct);
            const remaining = Math.max(subtractMoney(goal.targetAmount, goal.currentAmount), 0);
            const isCompleted = goal.status === 'COMPLETED';

            return (
              <Card key={goal.id} interactive className="flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-finanz-text">{goal.name}</h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-finanz-muted">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Fecha límite: {goal.deadline ? formatDate(goal.deadline) : 'Sin fecha límite'}</span>
                    </div>
                  </div>
                  <Badge variant={isCompleted ? 'success' : 'primary'}>
                    {isCompleted ? 'Completada' : 'En progreso'}
                  </Badge>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-finanz-muted">Progreso</span>
                    <span className="font-bold text-finanz-secondary">{visualPct}%</span>
                  </div>
                  <ProgressBar percentage={visualPct} tone="success" />
                  <div className="flex justify-between text-xs text-finanz-muted">
                    <span>
                      Acumulado:{' '}
                      <strong className="text-finanz-text">{formatCurrency(goal.currentAmount, user.currency)}</strong>
                    </span>
                    <span>Meta: {formatCurrency(goal.targetAmount, user.currency)}</span>
                  </div>
                  <div className="text-xs text-finanz-muted">
                    Restante:{' '}
                    <strong className="text-finanz-text">{formatCurrency(remaining, user.currency)}</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-finanz-border pt-3">
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEditGoal(goal)} aria-label={`Editar ${goal.name}`}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeletingGoal(goal)} aria-label={`Eliminar ${goal.name}`}>
                      <Trash2 className="h-3.5 w-3.5 text-finanz-danger" />
                    </Button>
                  </div>
                  <Button
                    size="sm"
                    variant={isCompleted ? 'secondary' : 'primary'}
                    leftIcon={<Coins className="h-3.5 w-3.5" />}
                    onClick={() => void openContributionsModal(goal)}
                  >
                    {isCompleted ? 'Historial' : 'Aportar'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Meta */}
      <Modal
        isOpen={goalModalOpen}
        onClose={() => !savingGoal && setGoalModalOpen(false)}
        title={editingGoal ? 'Editar meta de ahorro' : 'Nueva meta de ahorro'}
        subtitle="Establece cuánto quieres ahorrar y para qué fecha"
      >
        <form onSubmit={handleSaveGoal} noValidate className="space-y-4">
          <Input
            label="Nombre de la meta"
            value={goalName}
            onChange={(e) => setGoalName(e.target.value)}
            placeholder="Ej. Viaje de intercambio"
          />
          <Input
            label={`Monto objetivo (${user.currency})`}
            type="number"
            min="1"
            step={user.currency === 'COP' ? '1' : '0.01'}
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder="Ej. 2500000"
          />
          <Input
            label="Fecha límite"
            type="date"
            value={goalDeadline}
            onChange={(e) => setGoalDeadline(e.target.value)}
            error={goalError}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setGoalModalOpen(false)} disabled={savingGoal}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={savingGoal}>
              {editingGoal ? 'Guardar cambios' : 'Crear meta'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirmar Eliminar Meta */}
      <Modal
        isOpen={!!deletingGoal}
        onClose={() => !deletingGoalBusy && setDeletingGoal(null)}
        title="Eliminar meta de ahorro"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-finanz-muted">
          ¿Confirmas que deseas eliminar la meta <strong className="text-finanz-text">{deletingGoal?.name}</strong> y su historial de aportes?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeletingGoal(null)} disabled={deletingGoalBusy}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleConfirmDeleteGoal} isLoading={deletingGoalBusy}>
            Eliminar meta
          </Button>
        </div>
      </Modal>

      {/* Modal Aportes e Historial */}
      <Modal
        isOpen={!!activeGoalInModal}
        onClose={() => !savingContrib && setSelectedGoal(null)}
        title={activeGoalInModal?.name || 'Aportes'}
        subtitle="Registra un nuevo aporte o consulta el historial"
      >
        {activeGoalInModal && (
          <div className="space-y-5">
            {activeGoalInModal.status === 'COMPLETED' ? (
              <AlertMessage variant="success" title="Meta completada">
                Esta meta ya alcanzó el 100% de su objetivo ({formatCurrency(activeGoalInModal.currentAmount, user.currency)}). No se permiten más aportes.
              </AlertMessage>
            ) : (
              <form
                onSubmit={handleAddContribution}
                noValidate
                className="space-y-3 rounded-xl border border-finanz-border bg-finanz-surface p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label={`Monto (${user.currency})`}
                    type="number"
                    min="1"
                    step={user.currency === 'COP' ? '1' : '0.01'}
                    value={contribAmount}
                    onChange={(e) => setContribAmount(e.target.value)}
                    placeholder="Ej. 200000"
                  />
                  <Input
                    label="Fecha"
                    type="date"
                    value={contribDate}
                    onChange={(e) => setContribDate(e.target.value)}
                  />
                </div>
                <Input
                  label="Nota (opcional)"
                  value={contribNote}
                  onChange={(e) => setContribNote(e.target.value)}
                  placeholder="Ej. Ahorro semanal"
                  error={contribError}
                />
                <Button type="submit" className="w-full" size="sm" isLoading={savingContrib}>
                  Registrar aporte
                </Button>
              </form>
            )}

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-finanz-muted">
                Historial de aportes ({activeGoalInModal.contributions.length})
              </h4>
              {contribLoading ? (
                <LoadingState message="Cargando aportes..." />
              ) : activeGoalInModal.contributions.length === 0 ? (
                <p className="text-xs text-finanz-muted">Aún no hay aportes registrados para esta meta.</p>
              ) : (
                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {activeGoalInModal.contributions.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-finanz-border bg-finanz-surface/60 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-finanz-text">{c.note}</p>
                        <p className="text-finanz-muted">{formatDate(c.contributionDate)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-finanz-secondary">
                          +{formatCurrency(c.amount, user.currency)}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={deletingContribId === c.id}
                          onClick={() => void handleDeleteContribution(activeGoalInModal.id, c.id)}
                          aria-label={`Eliminar aporte ${c.note}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-finanz-danger" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
