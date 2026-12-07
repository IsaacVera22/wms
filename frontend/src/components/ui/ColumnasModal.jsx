import { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

function ListaColumnas({ titulo, items, marcadas, onMarcar, onMoverUno, emptyText }) {
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-semibold text-label">{titulo}</span>
        <span className="text-sm text-muted">{items.length}</span>
      </div>
      <div className="border border-border rounded-control bg-surface h-64 overflow-y-auto">
        {items.length === 0 ? (
          <p className="p-3 text-sm text-muted">{emptyText}</p>
        ) : (
          items.map((col) => {
            const activa = marcadas.has(col.key);
            return (
              <button
                key={col.key}
                type="button"
                onClick={(e) => onMarcar(col.key, e)}
                onDoubleClick={() => onMoverUno(col.key)}
                className={`w-full text-left px-3 py-2 text-sm border-b last:border-b-0 border-border transition-colors ${
                  activa ? 'bg-primary-light text-primary-text' : 'hover:bg-surface-alt text-app-text'
                }`}
              >
                {col.label}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function ColumnasModalContent({ onClose, columns, selectedKeys, onApply }) {
  const [seleccionadas, setSeleccionadas] = useState(() => new Set(selectedKeys));
  const [marcadasDisponibles, setMarcadasDisponibles] = useState(() => new Set());
  const [marcadasSeleccionadas, setMarcadasSeleccionadas] = useState(() => new Set());

  const disponibles = columns.filter((c) => !seleccionadas.has(c.key));
  const elegidas = columns.filter((c) => seleccionadas.has(c.key));

  const marcar = (key, event, lado) => {
    const ctrl = event.ctrlKey || event.metaKey;
    const setter = lado === 'disp' ? setMarcadasDisponibles : setMarcadasSeleccionadas;
    const limpiarOtro = lado === 'disp' ? setMarcadasSeleccionadas : setMarcadasDisponibles;
    setter((prev) => {
      const next = new Set(ctrl ? prev : []);
      if (ctrl && prev.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    limpiarOtro(new Set());
  };

  const moverASeleccionadas = (keys) => {
    if (!keys.length) return;
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => next.add(k));
      return next;
    });
    setMarcadasDisponibles(new Set());
  };

  const moverADisponibles = (keys) => {
    if (!keys.length) return;
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => next.delete(k));
      return next;
    });
    setMarcadasSeleccionadas(new Set());
  };

  const disponiblesMarcadas = disponibles.filter((c) => marcadasDisponibles.has(c.key)).map((c) => c.key);
  const seleccionadasMarcadas = elegidas.filter((c) => marcadasSeleccionadas.has(c.key)).map((c) => c.key);

  const botonMoverClase =
    'p-2 border border-border rounded-control bg-surface hover:bg-surface-alt disabled:opacity-40 disabled:cursor-not-allowed text-app-text';

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Columnas"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            onClick={() => onApply(columns.filter((c) => seleccionadas.has(c.key)).map((c) => c.key))}
            disabled={seleccionadas.size === 0}
          >
            Aplicar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Selecciona las columnas a mostrar. El Excel exportará las mismas columnas visibles.
        </p>

        <div className="flex items-stretch gap-3">
          <ListaColumnas
            titulo="Columnas disponibles"
            items={disponibles}
            marcadas={marcadasDisponibles}
            onMarcar={(key, e) => marcar(key, e, 'disp')}
            onMoverUno={(key) => moverASeleccionadas([key])}
            emptyText="No hay columnas disponibles."
          />

          <div className="flex flex-col justify-center gap-2 pt-6">
            <button type="button" className={botonMoverClase} title="Agregar seleccionadas" aria-label="Agregar seleccionadas" disabled={disponiblesMarcadas.length === 0} onClick={() => moverASeleccionadas(disponiblesMarcadas)}>
              <ChevronRight className="w-4 h-4" />
            </button>
            <button type="button" className={botonMoverClase} title="Agregar todas" aria-label="Agregar todas" disabled={disponibles.length === 0} onClick={() => moverASeleccionadas(disponibles.map((c) => c.key))}>
              <ChevronsRight className="w-4 h-4" />
            </button>
            <button type="button" className={botonMoverClase} title="Quitar seleccionadas" aria-label="Quitar seleccionadas" disabled={seleccionadasMarcadas.length === 0} onClick={() => moverADisponibles(seleccionadasMarcadas)}>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" className={botonMoverClase} title="Quitar todas" aria-label="Quitar todas" disabled={elegidas.length === 0} onClick={() => moverADisponibles(elegidas.map((c) => c.key))}>
              <ChevronsLeft className="w-4 h-4" />
            </button>
          </div>

          <ListaColumnas
            titulo="Columnas visibles"
            items={elegidas}
            marcadas={marcadasSeleccionadas}
            onMarcar={(key, e) => marcar(key, e, 'sel')}
            onMoverUno={(key) => moverADisponibles([key])}
            emptyText="No hay columnas seleccionadas."
          />
        </div>

        <p className="text-sm text-muted">{elegidas.length}/{columns.length} columnas seleccionadas</p>
      </div>
    </Modal>
  );
}

export function ColumnasModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <ColumnasModalContent {...props} />;
}
