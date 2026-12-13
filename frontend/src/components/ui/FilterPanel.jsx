import { Search, RefreshCw, Filter } from 'lucide-react';
import { Section } from './Section';
import { Button } from './Button';

// children: los campos de filtro. columns: cuántas columnas usa la cuadrícula en pantallas medianas
export function FilterPanel({ onSubmit, onClear, loading = false, columns = 'md:grid-cols-4', showSubmit = true, children }) {
  return (
    <Section
      title={
        <span className="inline-flex items-center gap-2">
          <Filter className="w-4 h-4 text-primary-text" />
          Filtros de búsqueda
        </span>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${columns} gap-3`}>{children}</div>
        <div className="flex justify-end gap-2">
          <Button onClick={onClear}>Limpiar filtros</Button>
          {showSubmit && (
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Consultar
            </Button>
          )}
        </div>
      </form>
    </Section>
  );
}
