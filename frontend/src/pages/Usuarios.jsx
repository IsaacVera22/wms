import { useState } from 'react';
import { usePaginatedList } from '../hooks/usePaginatedList';
import api from '../api/axios';
import { Users, UserPlus, Edit2, Search, ToggleLeft, ToggleRight } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { DataTable } from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { Pagination } from '../components/ui/Pagination';

const opcionesRol = [
  { value: 'todos', label: 'Todos los roles' },
  { value: 'admin', label: 'Administradores' },
  { value: 'usuario', label: 'Usuarios' },
];

const opcionesEstado = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'activos', label: 'Activos' },
  { value: 'inactivos', label: 'Inactivos' },
];

export default function Usuarios() {
  const { user: currentUser } = useAuth();
  const [errorModal, setErrorModal] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [usuarioEditar, setUsuarioEditar] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroRol, setFiltroRol] = useState('todos');
  const [filtrosAplicados, setFiltrosAplicados] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    username: '',
    password: '',
    confirmPassword: '',
    rol: 'usuario',
    activo: true,
  });

  const {
    items: usuarios, setItems: setUsuarios, total, loading,
    pagina, setPagina, recargar, pageSize,
  } = usePaginatedList('/usuarios', {
    params: filtrosAplicados || {},
    enabled: Boolean(filtrosAplicados),
  });

  const handleConsultar = (e) => {
    e?.preventDefault();
    setFiltrosAplicados({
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

  const handleOpenModal = (user = null) => {
    setErrorModal('');
    setSuccessMsg('');
    if (user) {
      setUsuarioEditar(user);
      setFormData({
        nombre: user.nombre || '',
        apellido: user.apellido || '',
        username: user.username || '',
        password: '',
        confirmPassword: '',
        rol: user.rol || 'usuario',
        activo: user.activo ?? true,
      });
    } else {
      setUsuarioEditar(null);
      setFormData({
        nombre: '',
        apellido: '',
        username: '',
        password: '',
        confirmPassword: '',
        rol: 'usuario',
        activo: true,
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setUsuarioEditar(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorModal('');

    if (formData.password !== formData.confirmPassword) {
      setErrorModal('Las contraseñas no coinciden. Por favor, verificalas.');
      return;
    }

    try {
      if (usuarioEditar) {
        const updatePayload = { ...formData };
        delete updatePayload.confirmPassword;
        if (!updatePayload.password) delete updatePayload.password;

        await api.put(`/usuarios/${usuarioEditar.id}`, updatePayload);
        setSuccessMsg(`El usuario ${formData.username} se actualizó correctamente.`);
      } else {
        if (!formData.password) {
          setErrorModal('La contraseña es obligatoria para nuevos usuarios.');
          return;
        }
        const createPayload = { ...formData };
        delete createPayload.confirmPassword;

        await api.post('/usuarios', createPayload);
        setSuccessMsg(`El usuario ${formData.username} se creó correctamente.`);
      }

      handleCloseModal();
      recargar({ silent: true });
    } catch (err) {
      setErrorModal(
        err.response?.data?.detail || 'Error al guardar los datos del usuario.'
      );
    }
  };

  const handleToggleEstado = async (user) => {
    if (user.id === currentUser?.id) return;
    const nuevoEstado = !user.activo;
    setUsuarios((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, activo: nuevoEstado } : u))
    );

    try {
      await api.patch(`/usuarios/${user.id}/estado?activo=${nuevoEstado}`);
      recargar({ silent: true });
    } catch (err) {
      console.error('Error al cambiar estado:', err);
      setUsuarios((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, activo: user.activo } : u))
      );
      alert(err.response?.data?.detail || 'No se pudo cambiar el estado del usuario. Revisa tu conexión.');
    }
  };

  const setCampo = (campo, valor) => setFormData((prev) => ({ ...prev, [campo]: valor }));

  const clavesNoCoinciden =
    formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword;

  const columns = [
    {
      key: 'nombre',
      header: 'Nombre',
      render: (u) => <span className="font-medium">{u.nombre} {u.apellido}</span>,
    },
    {
      key: 'usuario',
      header: 'Usuario',
      render: (u) => <span className="text-sm font-mono text-primary-text">@{u.username}</span>,
    },
    {
      key: 'rol',
      header: 'Rol',
      render: (u) => (
        <span className="text-sm">{u.rol === 'admin' ? 'Administrador' : 'Usuario'}</span>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      align: 'center',
      render: (u) => {
        const esPropio = u.id === currentUser?.id;
        return (
          <span
            className={`group relative inline-flex ${esPropio ? 'cursor-not-allowed' : ''}`}
          >
            <button
              onClick={() => handleToggleEstado(u)}
              disabled={esPropio}
              title={!esPropio ? (u.activo ? 'Desactivar' : 'Activar') : undefined}
              className={`inline-flex items-center gap-1 ${esPropio ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
            >
              {u.activo ? (
                <ToggleRight className="w-6 h-6 text-success" />
              ) : (
                <ToggleLeft className="w-6 h-6 text-muted" />
              )}
              <span className={`text-sm font-medium ${u.activo ? 'text-success' : 'text-muted'}`}>
                {u.activo ? 'Activo' : 'Inactivo'}
              </span>
            </button>

            {esPropio && (
              <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-sm text-white opacity-0 group-hover:opacity-100 transition-opacity z-10">
                No puedes desactivar tu propio usuario.
              </span>
            )}
          </span>
        );
      },
    },
    {
      key: 'acciones',
      header: 'Acciones',
      align: 'right',
      render: (u) => (
        <button
          onClick={() => handleOpenModal(u)}
          title="Editar usuario"
          aria-label="Editar usuario"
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
        icon={Users}
        title="Gestión de usuarios"
        description="Administración de usuarios del sistema."
        actions={
          <Button variant="primary" onClick={() => handleOpenModal()}>
            <UserPlus className="w-4 h-4" />
            Crear usuario
          </Button>
        }
      />

      <Alert variant="success">{successMsg}</Alert>

      <Card className="p-3">
        <form onSubmit={handleConsultar} className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Input
            icon={Search}
            placeholder="Buscar por usuario o nombre..."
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
        rows={usuarios}
        loading={loading}
        loadingText="Cargando registros..."
        emptyText={
          filtrosAplicados
            ? "No existen registros para mostrar."
            : "Presione Consultar para ver los usuarios."
        }
        pagination={
          <Pagination page={pagina} pageSize={pageSize} total={total} onPageChange={setPagina} />
        }
      />

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={usuarioEditar ? 'Editar usuario' : 'Crear usuario'}
        size="md"
        closeOnBackdrop={false}
        footer={
          <>
            <Button onClick={handleCloseModal}>Cancelar</Button>
            <Button type="submit" form="usuario-form" variant="primary">
              {usuarioEditar ? 'Guardar cambios' : 'Crear usuario'}
            </Button>
          </>
        }
      >
        {/* Sin noValidate: se mantiene la validación nativa del navegador (los 'required') */}
        <form id="usuario-form" onSubmit={handleSubmit} className="space-y-4">
          <Alert>{errorModal}</Alert>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Nombre" required>
              <Input required value={formData.nombre} onChange={(e) => setCampo('nombre', e.target.value)} />
            </Field>
            <Field label="Apellido" required>
              <Input required value={formData.apellido} onChange={(e) => setCampo('apellido', e.target.value)} />
            </Field>
          </div>

          <Field label="Nombre de usuario (login)" required>
            <Input required value={formData.username} onChange={(e) => setCampo('username', e.target.value)} />
          </Field>

          <Field label="Rol" required>
            <Select
              value={formData.rol}
              onChange={(e) => setCampo('rol', e.target.value)}
              disabled={usuarioEditar?.id === currentUser?.id}
              title={usuarioEditar?.id === currentUser?.id ? 'No puedes cambiar tu propio rol' : undefined}
            >
              <option value="usuario">Usuario</option>
              <option value="admin">Administrador</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={`Contraseña${usuarioEditar ? ' (opcional)' : ''}`} required={!usuarioEditar}>
              <Input
                type="password"
                required={!usuarioEditar} // al editar, dejarla vacía mantiene la actual
                value={formData.password}
                onChange={(e) => setCampo('password', e.target.value)}
                placeholder={usuarioEditar ? '••••••••' : 'Clave'}
              />
            </Field>

            {/* error= muestra el mensaje debajo; invalid= pinta el campo en rojo */}
            <Field
              label={`Confirmar contraseña${usuarioEditar ? ' (opcional)' : ''}`}
              required={!usuarioEditar}
              error={clavesNoCoinciden ? 'Las contraseñas no coinciden' : null}
            >
              <Input
                type="password"
                required={!usuarioEditar || formData.password.length > 0}
                invalid={!!clavesNoCoinciden}
                value={formData.confirmPassword}
                onChange={(e) => setCampo('confirmPassword', e.target.value)}
                placeholder={usuarioEditar ? '••••••••' : 'Repetir clave'}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}