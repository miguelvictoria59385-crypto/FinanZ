import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Pencil, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { PeriodFilterKey, Transaction, TransactionFilters, TransactionType } from '../types/finance';
import { formatCurrency, formatDate } from '../utils/formatters';
import { parseMoneyInputByCurrency } from '../utils/money';
import { getDateRangeForPeriod, getLocalTodayIso, isIsoDateInRange, PERIOD_OPTIONS } from '../utils/period';
import {
  AlertMessage,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  Select,
  Table,
  TableColumn,
} from '../components/ui';

const PAGE_SIZE = 6;

export function TransactionsPage() {
  const {
    isDemoMode,
    user,
    categories,
    transactions,
    transactionsPage,
    transactionsLoading,
    transactionsError,
    fetchTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useFinanz();

  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState<'ALL' | PeriodFilterKey>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [formType, setFormType] = useState<TransactionType>('EXPENSE');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formDate, setFormDate] = useState(getLocalTodayIso());
  const [formDesc, setFormDesc] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);

  const apiFilters = useMemo<TransactionFilters>(() => {
    const periodRange = periodFilter === 'ALL' ? null : getDateRangeForPeriod(periodFilter);
    const effectiveStart = startDate || periodRange?.startDate || undefined;
    const effectiveEnd = endDate || periodRange?.endDate || undefined;

    return {
      type: typeFilter === 'ALL' ? undefined : typeFilter,
      categoryId: categoryFilter === 'ALL' ? undefined : Number(categoryFilter),
      startDate: effectiveStart,
      endDate: effectiveEnd,
      search: search.trim() || undefined,
      page: Math.max(page - 1, 0),
      size: PAGE_SIZE,
    };
  }, [periodFilter, typeFilter, categoryFilter, startDate, endDate, search, page]);

  useEffect(() => {
    if (isDemoMode) return;
    if (apiFilters.startDate && apiFilters.endDate && apiFilters.startDate > apiFilters.endDate) {
      return;
    }
    const timer = setTimeout(() => {
      void fetchTransactions(apiFilters);
    }, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [isDemoMode, apiFilters, fetchTransactions, search]);

  const demoFiltered = useMemo(() => {
    if (!isDemoMode) return [];
    const periodRange = periodFilter === 'ALL' ? null : getDateRangeForPeriod(periodFilter);
    return transactions
      .filter((tx) => {
        if (periodRange && !isIsoDateInRange(tx.transactionDate, periodRange)) return false;
        if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'ALL' && tx.categoryId !== Number(categoryFilter)) return false;
        if (startDate && tx.transactionDate < startDate) return false;
        if (endDate && tx.transactionDate > endDate) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const matchDesc = tx.description.toLowerCase().includes(q);
          const matchCat = tx.categoryName.toLowerCase().includes(q);
          if (!matchDesc && !matchCat) return false;
        }
        return true;
      })
      .sort((a, b) => (b.transactionDate > a.transactionDate ? 1 : b.transactionDate < a.transactionDate ? -1 : b.id - a.id));
  }, [isDemoMode, transactions, periodFilter, typeFilter, categoryFilter, startDate, endDate, search]);

  const totalPages = isDemoMode
    ? Math.max(1, Math.ceil(demoFiltered.length / PAGE_SIZE))
    : Math.max(1, transactionsPage.totalPages);
  const currentPage = isDemoMode
    ? Math.min(page, totalPages)
    : Math.min(transactionsPage.page + 1, totalPages);
  const totalElements = isDemoMode ? demoFiltered.length : transactionsPage.totalElements;
  const paginated = isDemoMode
    ? demoFiltered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
    : transactionsPage.content;

  const showFeedback = (variant: 'success' | 'error', message: string) => {
    setFeedback({ variant, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  const openCreateModal = (type: TransactionType) => {
    const firstCat = categories.find((c) => c.type === type);
    setEditingTx(null);
    setFormType(type);
    setFormCategoryId(firstCat ? String(firstCat.id) : '');
    setFormAmount('');
    setFormDate(getLocalTodayIso());
    setFormDesc('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setFormType(tx.type);
    setFormCategoryId(String(tx.categoryId));
    setFormAmount(String(tx.amount));
    setFormDate(tx.transactionDate);
    setFormDesc(tx.description);
    setFormError('');
    setModalOpen(true);
  };

  const handleTypeSwitch = (newType: TransactionType) => {
    setFormType(newType);
    const firstCat = categories.find((c) => c.type === newType);
    setFormCategoryId(firstCat ? String(firstCat.id) : '');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    const parsedAmount = parseMoneyInputByCurrency(formAmount, user.currency);
    if (!formCategoryId) {
      setFormError('Selecciona una categoría válida.');
      return;
    }
    if (parsedAmount === null) {
      setFormError(
        user.currency === 'COP'
          ? 'Ingresa un monto entero positivo válido en pesos (sin decimales).'
          : 'Ingresa un monto positivo válido (hasta 2 decimales).'
      );
      return;
    }
    if (!formDate) {
      setFormError('Selecciona una fecha válida.');
      return;
    }
    if (!formDesc.trim()) {
      setFormError('Ingresa una descripción breve del movimiento.');
      return;
    }

    const payload = {
      categoryId: Number(formCategoryId),
      type: formType,
      amount: parsedAmount,
      description: formDesc.trim(),
      transactionDate: formDate,
    };

    setSaving(true);
    try {
      const result = editingTx
        ? await updateTransaction(editingTx.id, payload)
        : await addTransaction(payload);

      if (!result.ok) {
        setFormError(result.error || 'No se pudo guardar el movimiento.');
        return;
      }
      setModalOpen(false);
      showFeedback(
        'success',
        editingTx ? 'Movimiento actualizado correctamente.' : 'Movimiento registrado correctamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingTx || deleting) return;
    setDeleting(true);
    try {
      const result = await deleteTransaction(deletingTx.id);
      setDeletingTx(null);
      if (!result.ok) {
        showFeedback('error', result.error || 'No se pudo eliminar el movimiento.');
        return;
      }
      showFeedback('success', 'Movimiento eliminado correctamente.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<Transaction>[] = [
    {
      key: 'date',
      header: 'Fecha',
      render: (tx) => <span className="text-xs text-finanz-muted">{formatDate(tx.transactionDate)}</span>,
    },
    {
      key: 'desc',
      header: 'Descripción',
      render: (tx) => <span className="font-medium text-finanz-text">{tx.description || tx.categoryName}</span>,
    },
    {
      key: 'category',
      header: 'Categoría',
      render: (tx) => (
        <span className="inline-flex items-center gap-2 text-xs text-finanz-muted">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tx.categoryColor }} />
          {tx.categoryName}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (tx) => (
        <Badge variant={tx.type === 'INCOME' ? 'success' : 'danger'}>
          {tx.type === 'INCOME' ? 'Ingreso' : 'Gasto'}
        </Badge>
      ),
    },
    {
      key: 'amount',
      header: 'Monto',
      align: 'right',
      render: (tx) => (
        <span className={`font-semibold ${tx.type === 'INCOME' ? 'text-finanz-secondary' : 'text-finanz-text'}`}>
          {tx.type === 'INCOME' ? '+' : '-'}
          {formatCurrency(tx.amount, user.currency)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (tx) => (
        <div className="inline-flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => openEditModal(tx)} aria-label={`Editar ${tx.description}`}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeletingTx(tx)} aria-label={`Eliminar ${tx.description}`}>
            <Trash2 className="h-3.5 w-3.5 text-finanz-danger" />
          </Button>
        </div>
      ),
    },
  ];

  const dateRangeInvalid = Boolean(startDate && endDate && startDate > endDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-finanz-text">Historial de Movimientos</h2>
          <p className="text-sm text-finanz-muted">Registra, filtra y edita tus ingresos y gastos</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            leftIcon={<ArrowUpCircle className="h-4 w-4 text-finanz-primary" />}
            onClick={() => openCreateModal('INCOME')}
          >
            Registrar ingreso
          </Button>
          <Button
            leftIcon={<ArrowDownCircle className="h-4 w-4" />}
            onClick={() => openCreateModal('EXPENSE')}
          >
            Registrar gasto
          </Button>
        </div>
      </div>

      {feedback && (
        <AlertMessage variant={feedback.variant}>{feedback.message}</AlertMessage>
      )}

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            placeholder="Buscar descripción..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            leftIcon={<Search className="h-4 w-4" />}
          />
          <Select
            aria-label="Filtrar por periodo"
            value={periodFilter}
            onChange={(e) => {
              setPeriodFilter(e.target.value as 'ALL' | PeriodFilterKey);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Todos los periodos' },
              ...PERIOD_OPTIONS,
            ]}
          />
          <Select
            aria-label="Filtrar por tipo"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'ALL' | TransactionType);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Todos los tipos' },
              { value: 'INCOME', label: 'Solo ingresos' },
              { value: 'EXPENSE', label: 'Solo gastos' },
            ]}
          />
          <Select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Todas las categorías' },
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />
          <Input
            type="date"
            aria-label="Fecha desde"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            aria-label="Fecha hasta"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {dateRangeInvalid && (
          <div className="mt-3">
            <AlertMessage variant="warning">
              La fecha inicial no puede ser posterior a la fecha final.
            </AlertMessage>
          </div>
        )}
      </Card>

      {/* Error / Loading / Table */}
      {!isDemoMode && transactionsError ? (
        <div className="space-y-3">
          <AlertMessage variant="error" title="Error al cargar movimientos">
            {transactionsError}
          </AlertMessage>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void fetchTransactions(apiFilters)}
          >
            Reintentar
          </Button>
        </div>
      ) : !isDemoMode && transactionsLoading && paginated.length === 0 ? (
        <LoadingState message="Cargando movimientos..." />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No hay movimientos que coincidan"
          description="Prueba ajustando los filtros de búsqueda o registra un nuevo ingreso o gasto."
          action={
            <Button size="sm" onClick={() => openCreateModal('EXPENSE')}>
              Registrar movimiento
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <Table columns={columns} data={paginated} rowKey={(tx) => tx.id} />

          <div className="flex items-center justify-between text-xs text-finanz-muted">
            <span>
              Mostrando {paginated.length} de {totalElements} movimientos (página {currentPage} de {totalPages})
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1 || transactionsLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= totalPages || transactionsLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Create / Edit */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingTx ? 'Editar movimiento' : formType === 'INCOME' ? 'Registrar ingreso' : 'Registrar gasto'}
        subtitle="Completa los detalles del movimiento financiero"
      >
        <form onSubmit={handleSave} noValidate className="space-y-4">
          <Select
            label="Tipo de movimiento"
            value={formType}
            onChange={(e) => handleTypeSwitch(e.target.value as TransactionType)}
            options={[
              { value: 'EXPENSE', label: 'Gasto' },
              { value: 'INCOME', label: 'Ingreso' },
            ]}
          />

          <Select
            label="Categoría"
            value={formCategoryId}
            onChange={(e) => setFormCategoryId(e.target.value)}
            options={categories
              .filter((c) => c.type === formType)
              .map((c) => ({ value: String(c.id), label: c.name }))}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={`Monto (${user.currency})`}
              type="number"
              min="1"
              step={user.currency === 'COP' ? '1' : '0.01'}
              value={formAmount}
              onChange={(e) => setFormAmount(e.target.value)}
              placeholder="Ej. 45000"
            />
            <Input
              label="Fecha"
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
            />
          </div>

          <Input
            label="Descripción"
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            placeholder="Ej. Almuerzo universitario"
            error={formError}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={saving}>
              {editingTx ? 'Guardar cambios' : 'Registrar'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={!!deletingTx}
        onClose={() => !deleting && setDeletingTx(null)}
        title="Confirmar eliminación"
        subtitle="Esta acción actualizará automáticamente tus indicadores"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-finanz-muted">
          ¿Estás seguro de eliminar el movimiento{' '}
          <strong className="text-finanz-text">{deletingTx?.description}</strong> por{' '}
          <strong className="text-finanz-text">
            {deletingTx ? formatCurrency(deletingTx.amount, user.currency) : ''}
          </strong>
          ?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeletingTx(null)} disabled={deleting}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={confirmDelete} isLoading={deleting}>
            Eliminar movimiento
          </Button>
        </div>
      </Modal>
    </div>
  );
}
