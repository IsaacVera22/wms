import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/axios';
import { usePaginatedList } from './usePaginatedList';

vi.mock('../api/axios', () => ({
  default: { get: vi.fn() },
}));

describe('usePaginatedList', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('carga la primera pagina y descarta parametros vacios', async () => {
    api.get.mockResolvedValue({
      data: {
        items: [{ id: 1 }],
        total: 1,
        totales: { cantidad: 7 },
      },
    });

    const { result } = renderHook(() =>
      usePaginatedList('/productos', {
        params: { tipo: 'A', filtro: '', nulo: null },
        pageSize: 10,
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(api.get).toHaveBeenCalledWith('/productos', {
      params: { tipo: 'A', page: 1, page_size: 10 },
    });
    expect(result.current.items).toEqual([{ id: 1 }]);
    expect(result.current.total).toBe(1);
    expect(result.current.totales).toEqual({ cantidad: 7 });
    expect(result.current.error).toBeNull();
  });

  it('no llama a la API cuando enabled es false', async () => {
    const { result } = renderHook(() =>
      usePaginatedList('/productos', { enabled: false, pageSize: 10 })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(api.get).not.toHaveBeenCalled();
    expect(result.current.items).toEqual([]);
    expect(result.current.total).toBe(0);
  });

  it('aplica debounce en la busqueda y envia el parametro q', async () => {
    api.get.mockResolvedValue({ data: { items: [], total: 0 } });

    const { result } = renderHook(() =>
      usePaginatedList('/productos', {
        debounceMs: 10,
        minSearchLength: 2,
        pageSize: 10,
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.setBusqueda('ab');
    });

    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith('/productos', {
        params: { q: 'ab', page: 1, page_size: 10 },
      })
    );
  });

  it('buscarAhora ejecuta la busqueda sin esperar el debounce ni el minimo', async () => {
    api.get.mockResolvedValue({ data: { items: [], total: 0 } });

    const { result } = renderHook(() =>
      usePaginatedList('/productos', {
        debounceMs: 300,
        minSearchLength: 3,
        pageSize: 10,
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.setBusqueda('ab');
    });
    act(() => {
      result.current.buscarAhora();
    });

    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith('/productos', {
        params: { q: 'ab', page: 1, page_size: 10 },
      })
    );
  });

  it('expone el error cuando la peticion falla', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('boom');
    api.get.mockRejectedValue(error);

    const { result } = renderHook(() => usePaginatedList('/productos', { pageSize: 10 }));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe(error);
    expect(result.current.items).toEqual([]);
    expect(consoleError).toHaveBeenCalled();
  });

  it('descarta respuestas viejas cuando se dispara una nueva carga', async () => {
    const resolvers = [];
    api.get.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        })
    );

    const { result } = renderHook(() => usePaginatedList('/productos', { pageSize: 10 }));

    await waitFor(() => expect(resolvers).toHaveLength(1));

    act(() => {
      void result.current.recargar();
    });
    await waitFor(() => expect(resolvers).toHaveLength(2));

    await act(async () => {
      resolvers[1]({ data: { items: [{ id: 2 }], total: 1 } });
    });
    await act(async () => {
      resolvers[0]({ data: { items: [{ id: 1 }], total: 1 } });
    });

    expect(result.current.items).toEqual([{ id: 2 }]);
    expect(result.current.loading).toBe(false);
  });

  it('vuelve a la pagina 1 cuando cambian los filtros', async () => {
    api.get.mockResolvedValue({ data: { items: [], total: 100 } });

    const { result, rerender } = renderHook(
      ({ params }) => usePaginatedList('/productos', { params, pageSize: 10 }),
      { initialProps: { params: { tipo: 'A' } } }
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.setPagina(2);
    });
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith('/productos', {
        params: { tipo: 'A', page: 2, page_size: 10 },
      })
    );

    rerender({ params: { tipo: 'B' } });

    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith('/productos', {
        params: { tipo: 'B', page: 1, page_size: 10 },
      })
    );
  });
});
