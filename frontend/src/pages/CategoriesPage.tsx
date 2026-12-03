import { FormEvent, useState } from 'react';
import { Lock, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useFinanz } from '../context/FinanzContext';
import { Category, TransactionType } from '../types/finance';
import {
  AlertMessage,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
} from '../components/ui';

export function CategoriesPage() {
  const { categories, addCategory, updateCategory, deleteCategory } = useFinanz();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [color, setColor] = useState('#10B981');
  const [formError, setFormError] = useState('');
  const [pageError, setPageError] = useState('');

  const [deletingCat, setDeletingCat] = useState<Category | null>(null);

  const openCreate = () => {
    setEditingCat(null);
    setName('');
    setType('EXPENSE');
    setColor('#10B981');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const result = editingCat
      ? updateCategory(editingCat.id, { name, type, color })
      : addCategory({ name, type, color });

    if (!result.ok) {
      setFormError(result.error || 'No se pudo guardar la categoría.');
      return;
    }
    setModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deletingCat) return;
    setPageError('');
    const result = deleteCategory(deletingCat.id);
    if (!result.ok) {
      setPageError(result.error || 'No se pudo eliminar la categoría.');
    }
    setDeletingCat(null);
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

      <div className="divide-y divide-finanz-border">
        {items.map((cat) => (
          <div key={cat.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="flex items-center gap-3 min-w-0">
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
              <Button variant="ghost" size="sm" onClick={() => openEdit(cat)} aria-label={`Editar ${cat.name}`}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              {cat.isDefault ? (
                <span
                  title="Las categorías predeterminadas no pueden eliminarse"
                  className="inline-flex h-8 w-8 items-center justify-center text-slate-500"
                >
                  <Lock className="h-3.5 w-3.5" />
                </span>
              ) : (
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
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );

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

      {pageError && <AlertMessage variant="error">{pageError}</AlertMessage>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderGroup('Categorías de Gasto', expenseCategories, 'danger')}
        {renderGroup('Categorías de Ingreso', incomeCategories, 'success')}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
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
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">{editingCat ? 'Guardar cambios' : 'Crear categoría'}</Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={!!deletingCat}
        onClose={() => setDeletingCat(null)}
        title="Eliminar categoría"
        subtitle="Esta acción no se puede deshacer"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-finanz-muted">
          ¿Confirmas que deseas eliminar la categoría <strong className="text-finanz-text">{deletingCat?.name}</strong>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeletingCat(null)}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleConfirmDelete}>
            Eliminar
          </Button>
        </div>
      </Modal>
    </div>
  );
}

