import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const wrapper = ({ children }) => <AuthProvider>{children}</AuthProvider>;

describe('AuthProvider', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    api.get.mockReset();
    api.post.mockReset();
  });

  it('termina la carga sin usuario cuando no hay token', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.user).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('recupera el usuario al iniciar si el token es valido', async () => {
    sessionStorage.setItem('wms_token', 'token-valido');
    const usuario = { id: 1, username: 'admin', rol: 'admin' };
    api.get.mockResolvedValue({ data: usuario });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(api.get).toHaveBeenCalledWith('/auth/me');
    expect(result.current.user).toEqual(usuario);
  });

  it('cierra sesion si el token guardado es invalido', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    sessionStorage.setItem('wms_token', 'token-invalido');
    api.get.mockRejectedValue(new Error('401'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.user).toBeNull();
    expect(sessionStorage.getItem('wms_token')).toBeNull();
    expect(consoleError).toHaveBeenCalled();
  });

  it('login guarda el token y el usuario', async () => {
    api.get.mockResolvedValue({ data: { id: 1, username: 'admin', rol: 'admin' } });
    const usuario = { id: 1, username: 'admin', rol: 'admin' };
    api.post.mockResolvedValue({
      data: { access_token: 'token-nuevo', user: usuario },
    });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let logueado;
    await act(async () => {
      logueado = await result.current.login('admin', 'secreta');
    });

    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      username: 'admin',
      password: 'secreta',
    });
    expect(logueado).toEqual(usuario);
    expect(result.current.user).toEqual(usuario);
    expect(sessionStorage.getItem('wms_token')).toBe('token-nuevo');
  });

  it('logout limpia el usuario y el token', async () => {
    sessionStorage.setItem('wms_token', 'token-valido');
    api.get.mockResolvedValue({ data: { id: 1, username: 'admin', rol: 'admin' } });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(sessionStorage.getItem('wms_token')).toBeNull();
  });
});
