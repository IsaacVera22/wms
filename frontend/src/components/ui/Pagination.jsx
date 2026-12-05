import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, pageSize, total, onPageChange }) {
    const totalPaginas = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const desde = (page - 1) * pageSize + 1;
  const hasta = Math.min(page * pageSize, total);

  const btn =
    'inline-flex items-center gap-1 px-3 py-1.5 text-sm border border-border rounded-control bg-surface ' +
    'hover:bg-surface-hover transition-colors disabled:opacity-50 disabled:pointer-events-none';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-border bg-table-head-bg">
      <span className="text-sm text-muted">
        Mostrando {desde}–{hasta} de {total}
      </span>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="w-4 h-4" />
          Anterior
        </button>
        <span className="text-sm text-muted px-1">
          Página {page} de {totalPaginas}
        </span>
        <button type="button" className={btn} disabled={page >= totalPaginas} onClick={() => onPageChange(page + 1)}>
          Siguiente
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
