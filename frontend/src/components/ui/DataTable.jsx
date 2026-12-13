import { Card } from './Card';
import { Button } from './Button';

const align = { left: 'text-left', center: 'text-center', right: 'text-right' };

export function DataTable({
  columns,
  rows,
  rowKey = 'id',
  loading = false,
  loadingText = 'Cargando...',
  error = null,
  onRetry,
  errorText = 'No se pudieron cargar los datos.',
  emptyText = 'No hay registros.',
  footer = null, // filas <tr> extra al pie, por ejemplo los totales
  flat = false,  // true = sin tarjeta propia, para usarla dentro de una Section
  nowrap = false,
  pagination = null, // nodo opcional bajo la tabla, p. ej. <Pagination />
}) {
  const tabla = (
    <div className="overflow-x-auto">
      <table className={`w-full text-sm ${nowrap ? 'whitespace-nowrap' : ''}`}>
        <thead>
          <tr className="bg-table-head-bg border-b-2 border-border-control">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-2.5 text-sm font-semibold text-app-text border-r border-border last:border-r-0 ${align[col.align || 'left']}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="py-10 text-center text-muted">{loadingText}</td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={columns.length} className="py-10 text-center">
                <p className="text-sm text-danger mb-3">{errorText}</p>
                {onRetry && (
                  <Button size="sm" onClick={onRetry}>Reintentar</Button>
                )}
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-10 text-center text-muted">{emptyText}</td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr
                key={row[rowKey] ?? i}
                className="border-b border-border last:border-0 hover:bg-surface-hover transition-colors"
              >
                {columns.map((col, colIndex) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 border-r border-border last:border-r-0 ${align[col.align || 'left']} ${colIndex === 0 ? 'font-normal' : ''}`}
                  >
                    {col.render ? col.render(row, i) : row[col.key]}
                    {/* render recibe también la posición (i) de la fila */}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {footer && (
          <tfoot className="bg-surface-alt border-t border-border font-normal [&_td]:border-r [&_td]:border-border [&_td:last-child]:border-r-0">{footer}</tfoot>
          // si footer es false o null, no se dibuja nada
        )}
      </table>
    </div>
  );

  if (flat) {
    return (
      <div className="border border-border rounded-card overflow-hidden">
        {tabla}
        {pagination}
      </div>
    );
  }

  return <Card className="overflow-hidden">{tabla}{pagination}</Card>;
}
