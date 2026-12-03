import { FormEvent, useState } from 'react';
import { Lock, Pencil, Plus, RefreshCw, Tags, Trash2 } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { Category, TransactionType } from '../types/finance';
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
} from '../components/ui';

export function CategoriesPage() {
  const {
    isDemoMode,
    categories,
    categoriesLoading,
    categoriesError,
    refreshCategories,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useFinanz();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [color, setColor] = useState('#10B981');
  const [formError, setFormError] = useState('');
  const [pageError, setPageError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditingCat(null);
    setName('');
    setType('EXPENSE');
    setColor('#10B981');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    if (cat.isDefault && !isDemoMode) return;
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color);
    setFormError('');
    setModalOpen(true);
  };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    setPageError('');

    setSaving(true);
    try {
      const result = editingCat
        ? await updateCategory(editingCat.id, { name, type, color })
        : await addCategory({ name, type, color });

      if (!result.ok) {
        setFormError(result.error || 'No se pudo guardar la categoría.');
        return;
      }
      setModalOpen(false);
      showSuccess(editingCat ? 'Categoría actualizada correctamente.' : 'Categoría creada correctamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCat || deleting) return;
    setPageError('');
    setDeleting(true);
    try {
      const result = await deleteCategory(deletingCat.id);
      if (!result.ok) {
        setPageError(result.error || 'No se pudo eliminar la categoría.');
      } else {
        showSuccess('Categoría eliminada correctamente.');
      }
      setDeletingCat(null);
    } finally {
      setDeleting(false);
    }
  };

  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');
  const incomeCategories = categories.filter((c) => c.type === 'INCOME');

  const renderGroup = (title: string, items: Category[], badgeVariant: 'danger' | 'success') => (
    <Card className="space-y-4">
      <div className="flex items-center justify-between border-b border-finanz-border pb-3">
        <div className="flex items-center gap-2">
          <Tags className="h-4 w-4 text-finanz-primary" />
          <h3 className="text-sm font-semibold text-finanz-text">{title}</h3>
        </div>
        <Badge variant={badgeVariant}>{items.length} categorías</Badge>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Sin categorías"
          description="Crea una nueva categoría para clasificar tus movimientos."
        />
      ) : (
        <div className="divide-y divide-finanz-border">
          {items.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-finanz-text">{cat.name}</p>
                  <p className="text-xs text-finanz-muted">
                    {cat.isDefault ? 'Categoría predeterminada' : 'Personalizada'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {cat.isDefault ? (
                  <span
                    title="Las categorías predeterminadas del sistema no pueden editarse ni eliminarse"
                    className="inline-flex h-8 w-8 items-center justify-center text-slate-500"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(cat)} aria-label={`Editar ${cat.name}`}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPageError('');
                        setDeletingCat(cat);
                      }}
                      aria-label={`Eliminar ${cat.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-finanz-danger" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );

  if (!isDemoMode && categoriesLoading && categories.length === 0) {
    return <LoadingState message="Cargando categorías..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-finanz-text">Categorías Financieras</h2>
          <p className="text-sm text-finanz-muted">
            Organiza tus ingresos y gastos con categorías predeterminadas y personalizadas
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          Nueva categoría
        </Button>
      </div>

      {categoriesError && (
        <div className="space-y-3">
          <AlertMessage variant="error">{categoriesError}</AlertMessage>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void refreshCategories()}
          >
            Reintentar
          </Button>
        </div>
      )}

      {pageError && <AlertMessage variant="error">{pageError}</AlertMessage>}
      {successMsg && <AlertMessage variant="success">{successMsg}</AlertMessage>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderGroup('Categorías de Gasto', expenseCategories, 'danger')}
        {renderGroup('Categorías de Ingreso', incomeCategories, 'success')}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingCat ? 'Editar categoría' : 'Nueva categoría'}
        subtitle="Define el nombre, tipo y color identificador"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nombre de la categoría"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Suscripciones"
            error={formError}
          />

          <Select
            label="Tipo"
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType)}
            options={[
              { value: 'EXPENSE', label: 'Gasto' },
              { value: 'INCOME', label: 'Ingreso' },
            ]}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="catColor" className="text-xs font-semibold uppercase tracking-wide text-finanz-muted">
              Color identificador
            </label>
            <input
              id="catColor"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-24 cursor-pointer rounded-xl border border-finanz-border bg-finanz-surface p-1"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={saving}>
              {editingCat ? 'Guardar cambios' : 'Crear categoría'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={!!deletingCat}
        onClose={() => !deleting && setDeletingCat(null)}
        title="Eliminar categoría"
        subtitle="Esta acción no se puede deshacer"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-finanz-muted">
          ¿Confirmas que deseas eliminar la categoría <strong className="text-finanz-text">{deletingCat?.name}</strong>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeletingCat(null)} disabled={deleting}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleConfirmDelete} isLoading={deleting}>
            Eliminar
          </Button>
        </div>
      </Modal>
    </div>
  );
}
