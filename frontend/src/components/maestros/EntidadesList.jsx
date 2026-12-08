// frontend/src/components/maestros/EntidadesList.jsx
import { useState } from 'react';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';
import api from '../../api/axios';
import { Building2, Plus, Edit2, Search, ToggleLeft, ToggleRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';
import { Alert } from '../ui/Alert';
import { EntidadModal } from './EntidadModal';
import { EntidadBadge } from './EntidadBadge';

const opcionesRol = [
  { value: 'todos', label: 'Todos los roles' },
  { value: 'proveedor', label: 'Proveedor' },
  { value: 'transporte', label: 'Transportista' },
  { value: 'chofer', label: 'Chofer' },
  { value: 'consignatario', label: 'Consignatario' },
];

const opcionesEstado = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'activos', label: 'Activos' },
  { value: 'inactivos', label: 'Inactivos' },
];

export function EntidadesList() {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroRol, setFiltroRol] = useState('todos');
  const [filtrosAplicados, setFiltrosAplicados] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [entidadEditar, setEntidadEditar] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const {
    items: entidades, setItems: setEntidades, total, loading,
    pagina, setPagina, recargar, pageSize,
  } = usePaginatedList('/maestros/entidades', {
    params: filtrosAplicados || {},
    enabled: Boolean(filtrosAplicados),
  });

  const handleConsultar = (e) => {
    e?.preventDefault();
    setFiltrosAplicados({
      solo_activas: false,
      q: busqueda.trim() || undefined,
      rol: filtroRol === 'todos' ? undefined : filtroRol,
      activo: filtroEstado === 'todos' ? undefined : filtroEstado === 'activos',
    });
  };

  const handleLimpiar = () => {
    setBusqueda('');
    setFiltroRol('todos');
    setFiltroEstado('todos');
    setFiltrosAplicados(null);
  };

  const handleOpenModal = (entidad = null) => {
    setSuccessMsg('');
    setEntidadEditar(entidad);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEntidadEditar(null);
  };

  const handleSaveEntidad = async (formData, id) => {
    if (id) {
      await api.put(`/maestros/entidades/${id}`, formData);
      setSuccessMsg(`La entidad "${formData.razon_social_nombre}" se modificó correctamente.`);
    } else {
      await api.post('/maestros/entidades', formData);
      setSuccessMsg(`La entidad "${formData.razon_social_nombre}" se creó correctamente.`);
    }
    await recargar({ silent: true });
  };

  const handleToggleEstado = async (entidad) => {
    const nuevoEstado = !entidad.activo;
    setEntidades((prev) =>
      prev.map((e) => (e.id === entidad.id ? { ...e, activo: nuevoEstado } : e))
    );

    try {
      await api.patch(`/maestros/entidades/${entidad.id}/desactivar?activo=${nuevoEstado}`);
      recargar({ silent: true }); // mantiene correcto el total y el filtro de estado
    } catch (err) {
      console.error('Error al cambiar estado de la entidad:', err);
      setEntidades((prev) =>
        prev.map((e) => (e.id === entidad.id ? { ...e, activo: entidad.activo } : e))
      );
      alert('No se pudo cambiar el estado de la entidad. Revisa tu conexión.');
    }
  };

const columns = [
    {
      key: 'ruc_ci',
      header: 'RUC / C.I.',
      render: (ent) => <span className="font-mono">{ent.ruc_ci}</span>
    },
    {
      key: 'razon_social_nombre',
      header: 'Nombre / Razón Social',
      // Truncamos un poco el texto por si hay nombres muy largos
      render: (ent) => <span className="font-medium max-w-xs truncate block" title={ent.razon_social_nombre}>{ent.razon_social_nombre}</span>
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (ent) => (
        <div className="flex flex-wrap gap-1">
          {ent.roles?.map((rol) => (
            <EntidadBadge
              key={typeof rol === 'object' ? rol.id : rol}
              rol={typeof rol === 'object' ? rol.nombre : rol}
            />
          ))}
        </div>
      ),
    },
    {
      key: 'telefono',
      header: 'Teléfono',
      render: (ent) => <span className="text-sm">{ent.telefono || '-'}</span>
    },
    {
      key: 'email',
      header: 'Email',
      render: (ent) => <span className="text-sm text-muted">{ent.email || '-'}</span>
    },
    {
      key: 'direccion',
      header: 'Dirección',
      render: (ent) => <span className="text-sm max-w-[200px] truncate block" title={ent.direccion}>{ent.direccion || '-'}</span>
    },
    {
      key: 'estado',
      header: 'Estado',
      align: 'center',
      render: (ent) => (
        <button
          onClick={() => handleToggleEstado(ent)}
          title={ent.activo ? 'Desactivar' : 'Activar'}
          className={`inline-flex items-center gap-1 cursor-pointer`}
        >
          {ent.activo ? (
            <ToggleRight className="w-6 h-6 text-success" />
          ) : (
            <ToggleLeft className="w-6 h-6 text-muted" />
          )}
          <span className={`text-sm font-medium ${ent.activo ? 'text-success' : 'text-muted'}`}>
            {ent.activo ? 'Activo' : 'Inactivo'}
          </span>
        </button>
      ),
    },
    {
      key: 'acciones',
      header: 'Acciones',
      align: 'right',
      render: (ent) => (
        <button
          onClick={() => handleOpenModal(ent)}
          title="Editar entidad"
          aria-label="Editar entidad"
          className="p-1.5 text-muted hover:text-primary-text hover:bg-surface-alt rounded-control transition-colors"
        >
          <Edit2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Building2}
        title="Directorio de entidades"
        description="Registro y administración de proveedores, transportistas, choferes y consignatarios."
        actions={
                  <Button variant="primary" onClick={() => handleOpenModal()}>
                    <Plus className="w-4 h-4" />
                    Nueva entidad
                  </Button>
                }
      />

      <Alert variant="success">{successMsg}</Alert>

      <Card className="p-3">
        <form onSubmit={handleConsultar} className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Input
            icon={Search}
            placeholder="Buscar por RUC/CI o nombre..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="sm:w-80"
          />
          <Select
            value={filtroRol}
            onChange={(e) => setFiltroRol(e.target.value)}
            className="sm:w-52"
            aria-label="Rol"
          >
            {opcionesRol.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          <Select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="sm:w-48"
            aria-label="Estado"
          >
            {opcionesEstado.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          <div className="flex items-center gap-2">
            <Button onClick={handleLimpiar}>Limpiar</Button>
            <Button type="submit" variant="primary" disabled={loading}>
              <Search className="w-4 h-4" />
              Consultar
            </Button>
          </div>
          <span className="text-sm text-muted sm:ml-auto">Total registros: {total}</span>
        </form>
      </Card>

      <DataTable
        columns={columns}
        rows={entidades}
        loading={loading}
        loadingText="Cargando entidades..."
        emptyText={
          filtrosAplicados
            ? "No se encontraron registros."
            : "Presione Consultar para ver las entidades."
        }
        pagination={<Pagination page={pagina} pageSize={pageSize} total={total} onPageChange={setPagina} />}
      />

      {isModalOpen && (
        <EntidadModal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          entidadEditar={entidadEditar}
          onSave={handleSaveEntidad}
        />
      )}
    </div>
  );
}