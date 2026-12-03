import { FinanzProvider } from './context/FinanzContext';
import { AppRouter } from './routes/AppRouter';

export default function App() {
  return (
    <FinanzProvider>
      <AppRouter />
    </FinanzProvider>
  );
}

