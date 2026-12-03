import { FormEvent, useState } from 'react';
import { Calendar, Coins, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { SavingGoal } from '../types/finance';
import { formatCurrency, formatDate } from '../utils/formatters';
import { calculateMoneyPercentage, clampPercentage, parseSafeMoneyInput, subtractMoney } from '../utils/money';
import { getLocalTodayIso } from '../utils/period';
import {
  AlertMessage,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  ProgressBar,
} from '../components/ui';

export function SavingGoalsPage() {
  const { user, savingGoals, addSavingGoal, updateSavingGoal, deleteSavingGoal, addGoalContribution } = useFinanz();

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('2027-06-30');
  const [goalError, setGoalError] = useState('');

  const [deletingGoal, setDeletingGoal] = useState<SavingGoal | null>(null);

  const [selectedGoal, setSelectedGoal] = useState<SavingGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribDate, setContribDate] = useState(getLocalTodayIso());
  const [contribNote, setContribNote] = useState('');
  const [contribError, setContribError] = useState('');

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
      setGoalDeadline(goal.deadline);
      setGoalError('');
      setGoalModalOpen(true);
    };

    const handleSaveGoal = (e: FormEvent) => {
      e.preventDefault();
      setGoalError('');
      const target = parseSafeMoneyInput(goalTarget);
      if (goalName.trim().length < 2) {
        setGoalError('Ingresa un nombre descriptivo para la meta.');
        return;
      }
        if (target === null) {
          setGoalError('El monto objetivo debe ser un entero positivo válido.');
          return;
        }
        if (!goalDeadline) {
          setGoalError('Selecciona una fecha límite.');
          return;
        }

        const payload = { name: goalName.trim(), targetAmount: target, deadline: goalDeadline };
        const result = editingGoal ? updateSavingGoal(editingGoal.id, payload) : addSavingGoal(payload);

        if (!result.ok) {
          setGoalError(result.error || 'No se pudo guardar la meta.');
          return;
        }
        setGoalModalOpen(false);
      };

      const handleAddContribution = (e: FormEvent) => {
        e.preventDefault();
        if (!selectedGoal) return;
          setContribError('');

          const amount = parseSafeMoneyInput(contribAmount);
          if (amount === null) {
            setContribError('El aporte debe ser un monto entero mayor que cero.');
            return;
          }

            const result = addGoalContribution(selectedGoal.id, {
              amount,
              contributionDate: contribDate,
              note: contribNote.trim() || 'Aporte a meta',
            });

            if(!result.ok) {
            setContribError(result.error || 'No se pudo registrar el aporte.');
            return;
          }
          setContribAmount('');
          setContribNote('');
        };

        const activeGoalInModal = selectedGoal
            ? savingGoals.find((g) => g.id === selectedGoal.id) || null
            : null;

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
                  const rawPct = calculateMoneyPercentage(goal.currentAmount, goal.targetAmount);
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
                            <span>Fecha límite: {formatDate(goal.deadline)}</span>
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
                          onClick={() => {
                            setContribError('');
                            setContribDate(getLocalTodayIso());
                            setSelectedGoal(goal);
                          }}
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
              onClose={() => setGoalModalOpen(false)}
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
                    step="1"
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
                    <Button type="button" variant="secondary" onClick={() => setGoalModalOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit">{editingGoal ? 'Guardar cambios' : 'Crear meta'}</Button>
                  </div>
                </form>
            </Modal>

            {/* Modal Confirmar Eliminar Meta */}
            <Modal
              isOpen={!!deletingGoal}
              onClose={() => setDeletingGoal(null)}
              title="Eliminar meta de ahorro"
              maxWidth="max-w-md"
            >
              <p className="text-sm text-finanz-muted">
                ¿Confirmas que deseas eliminar la meta <strong className="text-finanz-text">{deletingGoal?.name}</strong> y su historial de aportes?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setDeletingGoal(null)}>
                  Cancelar
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (deletingGoal) deleteSavingGoal(deletingGoal.id);
                    setDeletingGoal(null);
                  }}
                >
                  Eliminar meta
                </Button>
              </div>
            </Modal>

            {/* Modal Aportes e Historial */}
            <Modal
              isOpen={!!activeGoalInModal}
              onClose={() => setSelectedGoal(null)}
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
              <form onSubmit={handleAddContribution} noValidate className="space-y-3 rounded-xl border border-finanz-border bg-finanz-surface p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label={`Monto (${user.currency})`}
                    type="number"
                    min="1"
                    step="1"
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
                  <Button type="submit" className="w-full" size="sm">
                    Registrar aporte
                  </Button>
                </form>
              )}

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-finanz-muted">
                  Historial de aportes ({activeGoalInModal.contributions.length})
                </h4>
                {activeGoalInModal.contributions.length === 0 ? (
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
                        <span className="font-semibold text-finanz-secondary">
                          +{formatCurrency(c.amount, user.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
          </div>
        )
      }
      </Modal >
    </div >
  );
}
