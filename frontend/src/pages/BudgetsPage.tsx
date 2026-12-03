import { FormEvent, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { BudgetAlertStatus, BudgetWithUsage } from '../types/finance';
import { BUDGET_THRESHOLDS } from '../utils/budgetThresholds';
import { formatCurrency } from '../utils/formatters';
import { parseSafeMoneyInput } from '../utils/money';
import { getReferenceYearMonth } from '../utils/period';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  ProgressBar,
  Select,
} from '../components/ui';

export function BudgetsPage() {
  const { user, categories, budgets, addBudget, updateBudget, deleteBudget } = useFinanz();
  const { year: refYear, month: refMonth } = getReferenceYearMonth();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetWithUsage | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [limitAmount, setLimitAmount] = useState('');
  const [thresholdPct, setThresholdPct] = useState(String(BUDGET_THRESHOLDS.WARNING_PCT));
  const [error, setError] = useState('');
  const [deletingBudget, setDeletingBudget] = useState<BudgetWithUsage | null>(null);

  const globalBudget = budgets.find((b) => b.categoryId === null);
  const categoryBudgets = budgets.filter((b) => b.categoryId !== null);
  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');

  const openCreate = () => {
    setEditingBudget(null);
    setCategoryId('');
    setLimitAmount('');
    setThresholdPct(String(BUDGET_THRESHOLDS.WARNING_PCT));
    setError('');
    setModalOpen(true);
  };

  const openEdit = (b: BudgetWithUsage) => {
    setEditingBudget(b);
    setCategoryId(b.categoryId ? String(b.categoryId) : '');
    setLimitAmount(String(b.limitAmount));
    setThresholdPct(String(b.alertThresholdPct));
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const limit = parseSafeMoneyInput(limitAmount);
    const threshold = Number.parseInt(thresholdPct, 10);

      if (limit === null) {
        setError('El límite debe ser un monto entero positivo válido.');
        return;
      }
        if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
          setError('El umbral de alerta debe estar entre 1% y 100%.');
          return;
        }

        const payload = {
          categoryId: categoryId ? Number(categoryId) : null,
          month: editingBudget?.month ?? refMonth,
          year: editingBudget?.year ?? refYear,
          limitAmount: limit,
          alertThresholdPct: threshold,
        };

          const result = editingBudget
            ? updateBudget(editingBudget.id, payload)
            : addBudget(payload);

          if (!result.ok) {
            setError(result.error || 'No se pudo guardar el presupuesto.');
            return;
          }
          setModalOpen(false);
        };

          const renderStatusBadge = (status: BudgetAlertStatus) => {
            if (status === 'EXCEEDED') return <Badge variant="danger">Excedido</Badge>;
            if (status === 'CRITICAL') return <Badge variant="danger">Crítico</Badge>;
            if (status === 'WARNING') return <Badge variant="warning">Advertencia</Badge>;
            return <Badge variant="success">Normal</Badge>;
          };

          const getTone = (status: BudgetAlertStatus) => {
            if (status === 'EXCEEDED' || status === 'CRITICAL') return 'danger';
            if (status === 'WARNING') return 'warning';
            return 'primary';
          };

          return (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-finanz-text">Presupuestos Mensuales</h2>
                  <p className="text-sm text-finanz-muted">
                    Normal (&lt;75%), Advertencia (75%–89%), Crítico (90%–100%) y Excedido (&gt;100%)
                  </p>
                </div>
                <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                  Nuevo presupuesto
                </Button>
              </div>

              {/* Global Monthly Budget */}
              {globalBudget && (
                <Card className="border-finanz-primary/30">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-finanz-text">Presupuesto Mensual Global</h3>
                        {renderStatusBadge(globalBudget.alertStatus)}
                      </div>
                      <p className="mt-1 text-xs text-finanz-muted">
                        Solo contabiliza gastos del mes actual ({String(globalBudget.month).padStart(2, '0')}/{globalBudget.year})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => openEdit(globalBudget)} leftIcon={<Pencil className="h-3.5 w-3.5" />}>
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeletingBudget(globalBudget)} aria-label="Eliminar presupuesto global">
                        <Trash2 className="h-3.5 w-3.5 text-finanz-danger" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <ProgressBar
                      percentage={globalBudget.percentageUsed}
                      tone={getTone(globalBudget.alertStatus)}
                      showLabel
                    />
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-finanz-muted">
                      <span>
                        Consumido: <strong className="text-finanz-text">{formatCurrency(globalBudget.spentAmount, user.currency)}</strong>
                      </span>
                      <span>
                        Disponible:{' '}
                        <strong className={globalBudget.remainingAmount < 0 ? 'text-finanz-danger' : 'text-finanz-secondary'}>
                          {formatCurrency(globalBudget.remainingAmount, user.currency)}
                        </strong>
                      </span>
                      <span>
                        Límite: <strong className="text-finanz-text">{formatCurrency(globalBudget.limitAmount, user.currency)}</strong>
                      </span>
                    </div>
                  </div>
                </Card>
              )}

              {/* Category Budgets */}
              {categoryBudgets.length === 0 ? (
                <EmptyState
                  title="No tienes presupuestos por categoría"
                  description="Crea presupuestos específicos para Alimentación, Transporte, Ocio o Estudio."
                  action={<Button size="sm" onClick={openCreate}>Crear presupuesto</Button>}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {categoryBudgets.map((b) => (
                    <Card key={b.id} interactive className="flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: b.categoryColor || '#10B981' }}
                          />
                          <div>
                            <h4 className="text-sm font-semibold text-finanz-text">{b.categoryName}</h4>
                            <span className="text-xs text-finanz-muted">
                              Periodo {String(b.month).padStart(2, '0')}/{b.year}
                            </span>
                          </div>
                        </div>
                        {renderStatusBadge(b.alertStatus)}
                      </div>

                      <div className="space-y-2">
                        <ProgressBar
                          percentage={b.percentageUsed}
                          tone={getTone(b.alertStatus)}
                          showLabel
                        />
                        <div className="flex justify-between text-xs text-finanz-muted">
                          <span>Gastado: {formatCurrency(b.spentAmount, user.currency)}</span>
                          <span>Límite: {formatCurrency(b.limitAmount, user.currency)}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-finanz-border pt-3 text-xs">
                        <span className={b.remainingAmount < 0 ? 'flex items-center gap-1 font-medium text-finanz-danger' : 'text-finanz-muted'}>
                          {b.remainingAmount < 0 && <AlertTriangle className="h-3.5 w-3.5" />}
                          Disponible: {formatCurrency(b.remainingAmount, user.currency)}
                        </span>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(b)} aria-label="Editar presupuesto">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeletingBudget(b)} aria-label="Eliminar presupuesto">
                              <Trash2 className="h-3.5 w-3.5 text-finanz-danger" />
                            </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {/* Modal Create / Edit */}
              <Modal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editingBudget ? 'Editar presupuesto' : 'Nuevo presupuesto'}
                subtitle="Configura el monto máximo mensual"
              >
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <Select
                      label="Categoría o alcance"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      options={[
                        { value: '', label: 'Presupuesto Mensual Global (todos los gastos)' },
                        ...expenseCategories.map((c) => ({ value: String(c.id), label: c.name })),
                      ]}
                    />

                    <Input
                      label={`Monto límite (${user.currency})`}
                      type="number"
                      min="1"
                      step="1"
                      value={limitAmount}
                      onChange={(e) => setLimitAmount(e.target.value)}
                      placeholder="Ej. 400000"
                    />

                    <Input
                      label="Umbral de advertencia (%)"
                      type="number"
                      min="1"
                      max="100"
                      value={thresholdPct}
                      onChange={(e) => setThresholdPct(e.target.value)}
                      error={error}
                    />

                    <div className="flex justify-end gap-2 pt-2">
                      <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                        Cancelar
                      </Button>
                      <Button type="submit">Guardar presupuesto</Button>
                    </div>
                  </form>
              </Modal>

              {/* Confirm Delete */}
              <Modal
                isOpen={!!deletingBudget}
                onClose={() => setDeletingBudget(null)}
                title="Eliminar presupuesto"
                maxWidth="max-w-md"
              >
                <p className="text-sm text-finanz-muted">
                  ¿Confirmas que deseas eliminar el presupuesto{' '}
                  <strong className="text-finanz-text">{deletingBudget?.categoryName || 'Mensual Global'}</strong>?
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setDeletingBudget(null)}>
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (deletingBudget) deleteBudget(deletingBudget.id);
                      setDeletingBudget(null);
                    }}
                  >
                    Eliminar
                  </Button>
                </div>
              </Modal>
            </div>
          );
        }
