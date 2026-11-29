import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { DataTable } from '../components/ui/DataTable';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { MiniBars } from '../components/ui/MiniBars';

const documentos = [
  { id: 'ING-0412', tipo: 'Ingreso', entidad: 'Proveedor Andino', fecha: '26/11/2026', estado: 'Recibido', variant: 'success' },
  { id: 'EGR-0287', tipo: 'Egreso', entidad: 'Comercial Sur', fecha: '26/11/2026', estado: 'Pendiente', variant: 'warning' },
  { id: 'ING-0411', tipo: 'Ingreso', entidad: 'Importadora Delta', fecha: '25/11/2026', estado: 'Recibido', variant: 'success' },
  { id: 'EGR-0286', tipo: 'Egreso', entidad: 'Distribuidora Norte', fecha: '25/11/2026', estado: 'Pendiente', variant: 'warning' },
  { id: 'ING-0410', tipo: 'Ingreso', entidad: 'Logística Central', fecha: '24/11/2026', estado: 'Recibido', variant: 'success' },
];

const columnas = [
  { key: 'id', header: 'Documento' },
  { key: 'tipo', header: 'Tipo' },
  { key: 'entidad', header: 'Entidad' },
  { key: 'fecha', header: 'Fecha', align: 'center' },
  {
    key: 'estado',
    header: 'Estado',
    align: 'center',
    render: (row) => <Badge variant={row.variant}>{row.estado}</Badge>,
  },
];

export default function Tablero() {
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ArrowDownLeft}
        title="Tablero"
        description="Resumen general de la operación del depósito."
        actions={
          <Link to="/ingresos">
            <Button variant="primary">
              Nuevo ingreso
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="kpi-card flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="kpi-label">Ingresos del mes</p>
            <p className="kpi-value">128</p>
          </div>
          <MiniBars tone="ingresos" />
        </div>

        <div className="kpi-card flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="kpi-label">Egresos del mes</p>
            <p className="kpi-value">96</p>
          </div>
          <MiniBars tone="egresos" />
        </div>

        <div className="kpi-card flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="kpi-label">Stock disponible</p>
            <p className="kpi-value">3.480</p>
          </div>
          <MiniBars tone="stock" />
        </div>
      </div>

      <Section
        title="Últimos documentos"
        aside={<Link to="/reportes/ingresos" className="text-sm text-primary-text hover:underline font-semibold">Ver reportes</Link>}
      >
        <DataTable flat columns={columnas} rows={documentos} />
      </Section>
    </div>
  );
}
