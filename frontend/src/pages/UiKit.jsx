import { useState } from 'react';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/Alert';
import { Field, Input, Select } from '../components/ui/Field';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { FilterPanel } from '../components/ui/FilterPanel';
import { ColumnFilter } from '../components/ui/ColumnFilter';
import { MultiFilter } from '../components/ui/MultiFilter';
import { MiniBars } from '../components/ui/MiniBars';
import { Package, Plus, Mail, Search, ArrowRight } from 'lucide-react';

export default function UiKit() {
  const [modalOpen, setModalOpen] = useState(false);
  const [segmentVal, setSegmentVal] = useState('grid');
  const [columnFilterVal, setColumnFilterVal] = useState('todos');
  const [multiFilterSelected, setMultiFilterSelected] = useState([]);
  const [inputValue, setInputValue] = useState('');

  const columns = [
    { key: 'id', header: 'Documento', align: 'left' },
    { key: 'producto', header: 'Producto', align: 'left' },
    {
      key: 'estado',
      header: 'Estado',
      align: 'left',
      render: (row) => <Badge variant={row.variant}>{row.estado}</Badge>,
    },
    { key: 'stock', header: 'Stock', align: 'right' },
  ];

  const rows = [
    { id: 'SKU-001', producto: 'Caja Cartón Reforzada', estado: 'Recibido', variant: 'success', stock: 150 },
    { id: 'SKU-002', producto: 'Pallet Europeo Standard', estado: 'Pendiente', variant: 'warning', stock: 12 },
    { id: 'SKU-003', producto: 'Film Stretch Industrial', estado: 'Agotado', variant: 'danger', stock: 0 },
  ];

  const columnFilterOptions = [
    { value: 'todos', label: 'Todos los estados' },
    { value: 'activo', label: 'Activos' },
    { value: 'inactivo', label: 'Inactivos' },
  ];

  const multiFilterOptions = [
    { value: 'zona_a', label: 'Zona A - Rack 1' },
    { value: 'zona_b', label: 'Zona B - Rack 2' },
    { value: 'zona_c', label: 'Zona C - Piso' },
  ];

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        icon={Package}
        title="UI Kit / Catálogo de Componentes"
        description="Vitrina visual de los componentes de diseño de miniWMS."
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Abrir modal de prueba
          </Button>
        }
      />

      <Section title="Tarjetas KPI y tendencia (MiniBars)">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="kpi-card flex items-center justify-between gap-3">
            <div>
              <p className="kpi-label">Ingresos del mes</p>
              <p className="kpi-value">128</p>
            </div>
            <MiniBars tone="ingresos" />
          </div>

          <div className="kpi-card flex items-center justify-between gap-3">
            <div>
              <p className="kpi-label">Egresos del mes</p>
              <p className="kpi-value">96</p>
            </div>
            <MiniBars tone="egresos" />
          </div>

          <div className="kpi-card flex items-center justify-between gap-3">
            <div>
              <p className="kpi-label">Stock disponible</p>
              <p className="kpi-value">3.480</p>
            </div>
            <MiniBars tone="stock" />
          </div>
        </div>
      </Section>

      <Section title="Botones (Button)">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">
            Nuevo ingreso
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button variant="primary" size="sm">Primary small</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="secondary" size="sm">Secondary small</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="warning">Warning</Button>
          <Button variant="success">Success</Button>
          <Button disabled>Deshabilitado</Button>
        </div>
      </Section>

      <Section title="Alertas (Alert)">
        <div className="space-y-2 max-w-xl">
          <Alert variant="success">Operación realizada con éxito: el registro se guardó correctamente.</Alert>
          <Alert variant="danger">Error crítico: no se pudo conectar con el servidor de inventario.</Alert>
        </div>
      </Section>

      <Section title="Etiquetas / Badges (Badge)">
        <div className="flex flex-wrap gap-2">
          <Badge variant="neutral">Neutral</Badge>
          <Badge variant="info">Info</Badge>
          <Badge variant="success">Recibido</Badge>
          <Badge variant="warning">Pendiente</Badge>
          <Badge variant="danger">Danger</Badge>
          <Badge variant="purple">Purple</Badge>
          <Badge variant="teal">Teal</Badge>
        </div>
      </Section>

      <Section title="Campos y formularios (Field, Input, Select)">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <Field label="Input estándar" required>
            <Input
              placeholder="Escribe algo..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
          </Field>

          <Field label="Input con ícono" required>
            <Input icon={Mail} placeholder="correo@empresa.com" />
          </Field>

          <Field label="Input con error" error="Este campo es obligatorio" required>
            <Input invalid placeholder="Valor inválido" />
          </Field>

          <Field label="Select de opciones">
            <Select>
              <option value="1">Opción 1</option>
              <option value="2">Opción 2</option>
            </Select>
          </Field>

          <Field label="Input deshabilitado">
            <Input disabled value="No editable" />
          </Field>
        </div>
      </Section>

      <Section title="SegmentedControl">
        <SegmentedControl
          options={[
            { value: 'grid', label: 'Vista cuadrícula' },
            { value: 'table', label: 'Vista tabla' },
            { value: 'list', label: 'Vista lista' },
          ]}
          value={segmentVal}
          onChange={setSegmentVal}
        />
      </Section>

      <Section title="Filtros (FilterPanel, ColumnFilter, MultiFilter)">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 p-3 bg-surface-alt rounded-control border border-border">
            <div>
              <span className="text-xs text-muted block mb-1.5">ColumnFilter en tabla:</span>
              <ColumnFilter
                label="Estado"
                value={columnFilterVal}
                onChange={setColumnFilterVal}
                options={columnFilterOptions}
              />
            </div>
            <div>
              <span className="text-xs text-muted block mb-1.5">MultiFilter desplegable:</span>
              <MultiFilter
                label="Ubicaciones"
                options={multiFilterOptions}
                selected={multiFilterSelected}
                onChange={setMultiFilterSelected}
              />
            </div>
          </div>

          <FilterPanel
            onSubmit={(e) => { e.preventDefault(); alert('Consultar filtros'); }}
            onClear={() => alert('Limpiar filtros')}
          >
            <Field label="Buscar por código">
              <Input icon={Search} placeholder="SKU o ID..." />
            </Field>
            <Field label="Categoría">
              <Select>
                <option value="">Todas</option>
                <option value="A">Electrónica</option>
                <option value="B">Ropa</option>
              </Select>
            </Field>
          </FilterPanel>
        </div>
      </Section>

      <Section title="DataTable">
        <DataTable columns={columns} rows={rows} />
      </Section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Section title="EmptyState">
          <EmptyState icon={Package}>
            No se encontraron elementos registrados en esta sección del almacén.
          </EmptyState>
        </Section>

        <Section title="Card simple">
          <Card className="p-4">
            <p className="text-sm text-muted">
              Contenedor genérico <code>Card</code> para estructurar bloques de información con borde y fondo consistentes.
            </p>
          </Card>
        </Section>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Modal de demostración"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={() => setModalOpen(false)}>Guardar cambios</Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm">
            El modal usa <code>Modal</code>, <code>Button</code> y <code>Field</code> con los tokens del sistema.
          </p>
          <Field label="Nombre del elemento" required>
            <Input placeholder="Ej. Pallet #45" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
