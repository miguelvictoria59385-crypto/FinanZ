import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { financeService } from './services/financeService';
import { STORAGE_KEY } from './services/storageService';

  function signInDemo() {
    window.history.pushState({}, '', '/login');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }));
  }

  describe('FinanZ Phase 03 Functional Integration', () => {
    beforeEach(() => {
      localStorage.clear();
      window.history.pushState({}, '', '/');
    });

      it('validates login form and blocks invalid credentials format', () => {
        render(<App />);
        const emailInput = screen.getByLabelText(/Correo electrónico/i);
        fireEvent.change(emailInput, { target: { value: 'correo-invalido' } });
        fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }));

        expect(screen.getByText(/Ingresa un correo electrónico válido/i)).toBeInTheDocument();
      });

      it('computes dynamic dashboard balance, income and expenses from stored transactions', () => {
        signInDemo();
        expect(screen.getByText(/Balance disponible/i)).toBeInTheDocument();
        expect(screen.getAllByText(/\$[\s\u00a0]?2\.500\.000/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/\$[\s\u00a0]?1\.250\.000/).length).toBeGreaterThan(0);
      });

        it('supports creating, filtering, editing, and deleting a transaction with persistence', () => {
          signInDemo();

          // Navigate to Movimientos
          fireEvent.click(screen.getAllByRole('link', { name: /Movimientos/i })[0]);

          // Create expense
          fireEvent.click(screen.getByRole('button', { name: /Registrar gasto/i }));
          const dialog = screen.getByRole('dialog');
          fireEvent.change(within(dialog).getByPlaceholderText(/Ej\. 45000/i), { target: { value: '50000' } });
          fireEvent.change(within(dialog).getByPlaceholderText(/Ej\. Almuerzo universitario/i), {
            target: { value: 'Compra libros cálculo' },
          });
          fireEvent.click(within(dialog).getByRole('button', { name: /Registrar/i }));

          expect(screen.getByText('Compra libros cálculo')).toBeInTheDocument();

          // Filter by search
          fireEvent.change(screen.getByPlaceholderText(/Buscar descripción/i), {
            target: { value: 'Compra libros cálculo' },
          });
          expect(screen.getByText('Compra libros cálculo')).toBeInTheDocument();

          // Edit transaction
          fireEvent.click(screen.getByRole('button', { name: /Editar Compra libros cálculo/i }));
          const editDialog = screen.getByRole('dialog');
          fireEvent.change(within(editDialog).getByPlaceholderText(/Ej\. Almuerzo universitario/i), {
            target: { value: 'Libros cálculo editado' },
          });
          fireEvent.click(within(editDialog).getByRole('button', { name: /Guardar cambios/i }));
          fireEvent.change(screen.getByPlaceholderText(/Buscar descripción/i), { target: { value: '' } });
          expect(screen.getByText('Libros cálculo editado')).toBeInTheDocument();

          // Verify persistence in localStorage
          const savedRaw = localStorage.getItem(STORAGE_KEY);
          expect(savedRaw).toContain('Libros cálculo editado');

          // Delete with confirmation
          fireEvent.click(screen.getByRole('button', { name: /Eliminar Libros cálculo editado/i }));
          const confirmDialog = screen.getByRole('dialog');
          fireEvent.click(within(confirmDialog).getByRole('button', { name: /Eliminar movimiento/i }));
          expect(screen.queryByText('Libros cálculo editado')).not.toBeInTheDocument();
        });

        it('calculates budget consumption states and allows registering goal contributions', () => {
          // Seed state directly as authenticated
          const state = financeService.loadState();
          state.isAuthenticated = true;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

          render(<App />);

          // Check Budgets module states (Normal, Advertencia, Crítico, Excedido)
          fireEvent.click(screen.getAllByRole('link', { name: /Presupuestos/i })[0]);
          expect(screen.getByText('Excedido')).toBeInTheDocument();
          expect(screen.getByText('Crítico')).toBeInTheDocument();
          expect(screen.getAllByText('Advertencia').length).toBeGreaterThanOrEqual(1);

          // Navigate to Metas de ahorro and register a contribution
          fireEvent.click(screen.getAllByRole('link', { name: /Metas de ahorro/i })[0]);
          const aportarButtons = screen.getAllByRole('button', { name: /Aportar/i });
          fireEvent.click(aportarButtons[0]);

          const goalDialog = screen.getByRole('dialog');
          fireEvent.change(within(goalDialog).getByPlaceholderText(/Ej\. 200000/i), { target: { value: '150000' } });
          fireEvent.change(within(goalDialog).getByPlaceholderText(/Ej\. Ahorro semanal/i), {
            target: { value: 'Aporte prueba unitaria' },
          });
          fireEvent.click(within(goalDialog).getByRole('button', { name: /Registrar aporte/i }));

          expect(screen.getByText('Aporte prueba unitaria')).toBeInTheDocument();
        });
      });
