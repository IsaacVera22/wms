import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import AuthContext from '../context/auth-context';
import Login from './Login';

function renderLogin(login) {
  return render(
    <AuthContext.Provider value={{ login }}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<div>Tablero mock</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Login', () => {
  it('envia las credenciales y navega al tablero', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue({ id: 1, username: 'admin', rol: 'admin' });

    renderLogin(login);

    await user.type(screen.getByLabelText(/Usuario/), 'admin');
    await user.type(screen.getByLabelText(/Contraseña/), 'secreta');
    await user.click(screen.getByRole('button', { name: 'Ingresar al sistema' }));

    expect(login).toHaveBeenCalledWith('admin', 'secreta');
    await waitFor(() => expect(screen.getByText('Tablero mock')).toBeInTheDocument());
  });

  it('muestra el detalle de error devuelto por el backend', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockRejectedValue({
      response: { data: { detail: 'Credenciales incorrectas' } },
    });

    renderLogin(login);

    await user.type(screen.getByLabelText(/Usuario/), 'admin');
    await user.type(screen.getByLabelText(/Contraseña/), 'mala');
    await user.click(screen.getByRole('button', { name: 'Ingresar al sistema' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciales incorrectas');
    expect(screen.getByRole('button', { name: 'Ingresar al sistema' })).toBeEnabled();
  });

  it('muestra un mensaje generico si el error no tiene detail string', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockRejectedValue({
      response: { data: { detail: [{ msg: 'invalido' }] } },
    });

    renderLogin(login);

    await user.type(screen.getByLabelText(/Usuario/), 'admin');
    await user.type(screen.getByLabelText(/Contraseña/), 'mala');
    await user.click(screen.getByRole('button', { name: 'Ingresar al sistema' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciales inválidas.');
  });

  it('deshabilita el boton mientras envia el formulario', async () => {
    const user = userEvent.setup();
    let resolver;
    const login = vi.fn(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        })
    );

    renderLogin(login);

    await user.type(screen.getByLabelText(/Usuario/), 'admin');
    await user.type(screen.getByLabelText(/Contraseña/), 'secreta');
    await user.click(screen.getByRole('button', { name: 'Ingresar al sistema' }));

    const boton = screen.getByRole('button', { name: 'Iniciando sesión...' });
    expect(boton).toBeDisabled();

    resolver({ id: 1 });
    await waitFor(() => expect(screen.getByText('Tablero mock')).toBeInTheDocument());
  });
});
