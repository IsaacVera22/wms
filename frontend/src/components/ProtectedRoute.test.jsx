import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import AuthContext from '../context/auth-context';
import ProtectedRoute from './ProtectedRoute';

function renderRuta(auth, { soloAdmin = false } = {}) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/privada']}>
        <Routes>
          <Route
            path="/privada"
            element={
              <ProtectedRoute soloAdmin={soloAdmin}>
                <div>Contenido privado</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Pagina login</div>} />
          <Route path="/" element={<div>Inicio</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  it('muestra la pantalla de carga mientras se valida la sesion', () => {
    renderRuta({ user: null, loading: true });

    expect(screen.getByText('Cargando sesion...')).toBeInTheDocument();
  });

  it('redirige al login cuando no hay usuario', () => {
    renderRuta({ user: null, loading: false });

    expect(screen.getByText('Pagina login')).toBeInTheDocument();
  });

  it('muestra el contenido cuando hay un usuario autenticado', () => {
    renderRuta({ user: { id: 1, rol: 'operador' }, loading: false });

    expect(screen.getByText('Contenido privado')).toBeInTheDocument();
  });

  it('redirige al inicio si la ruta requiere admin y el usuario no lo es', () => {
    renderRuta({ user: { id: 1, rol: 'operador' }, loading: false }, { soloAdmin: true });

    expect(screen.getByText('Inicio')).toBeInTheDocument();
    expect(screen.queryByText('Contenido privado')).not.toBeInTheDocument();
  });

  it('permite el acceso admin cuando el usuario tiene rol admin', () => {
    renderRuta({ user: { id: 1, rol: 'admin' }, loading: false }, { soloAdmin: true });

    expect(screen.getByText('Contenido privado')).toBeInTheDocument();
  });
});
