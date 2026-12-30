import { beforeEach, describe, expect, it } from 'vitest';
import { clearLegacyToken, clearToken, getToken, setToken } from './authSession';

describe('authSession', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('guarda el token en sessionStorage y limpia el legacy de localStorage', () => {
    localStorage.setItem('wms_token', 'token-viejo');
    setToken('token-nuevo');

    expect(sessionStorage.getItem('wms_token')).toBe('token-nuevo');
    expect(localStorage.getItem('wms_token')).toBeNull();
    expect(getToken()).toBe('token-nuevo');
  });

  it('clearToken borra la sesion de ambos almacenamientos', () => {
    localStorage.setItem('wms_token', 'legacy');
    sessionStorage.setItem('wms_token', 'actual');

    clearToken();

    expect(localStorage.getItem('wms_token')).toBeNull();
    expect(sessionStorage.getItem('wms_token')).toBeNull();
    expect(getToken()).toBeNull();
  });

  it('clearLegacyToken solo limpia localStorage', () => {
    localStorage.setItem('wms_token', 'legacy');
    sessionStorage.setItem('wms_token', 'actual');

    clearLegacyToken();

    expect(localStorage.getItem('wms_token')).toBeNull();
    expect(sessionStorage.getItem('wms_token')).toBe('actual');
    expect(getToken()).toBe('actual');
  });
});
