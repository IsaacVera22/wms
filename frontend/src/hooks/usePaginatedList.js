import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api/axios';

export function usePaginatedList(
  url,
  { params = {}, pageSize = 20, searchParam = 'q', debounceMs = 300, minSearchLength = 0, enabled = true } = {}
) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totales, setTotales] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaDebounced, setBusquedaDebounced] = useState('');
  const reqId = useRef(0);
  const debounceRef = useRef(null);

  const paramsKey = JSON.stringify(params);
  const filtroKey = `${paramsKey}|${busquedaDebounced}`;

  // La página es válida solo para la combinación de filtros con que se eligió;
  // si los filtros cambian, se vuelve a la 1.
  const [pag, setPag] = useState({ key: filtroKey, page: 1 });
  const pagina = pag.key === filtroKey ? pag.page : 1;
  const setPagina = useCallback((page) => setPag({ key: filtroKey, page }), [filtroKey]);

  useEffect(() => {
    const texto = busqueda.trim();
    debounceRef.current = setTimeout(() => {
      // Por debajo del mínimo no se busca; Enter puede forzar la búsqueda igualmente.
      setBusquedaDebounced(texto.length >= minSearchLength ? texto : '');
    }, debounceMs);
    return () => clearTimeout(debounceRef.current);
  }, [busqueda, debounceMs, minSearchLength]);

  // Ejecuta la búsqueda al instante (p. ej. al presionar Enter con un lector de códigos).
  const buscarAhora = useCallback(() => {
    clearTimeout(debounceRef.current);
    setBusquedaDebounced(busqueda.trim());
  }, [busqueda]);

  const recargar = useCallback(async ({ silent = false } = {}) => {
    const mio = ++reqId.current; // descarta respuestas viejas
    if (!enabled) {
      await Promise.resolve(); // evita setState sincrónico desde el effect
      if (mio !== reqId.current) return;
      setItems([]);
      setTotal(0);
      setTotales(null);
      setError(null);
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const params = {
        ...JSON.parse(paramsKey),
        [searchParam]: busquedaDebounced || undefined,
        page: pagina,
        page_size: pageSize,
      };
      // Los valores vacíos hacen que FastAPI devuelva 422 en parámetros opcionales
      Object.keys(params).forEach((k) => {
        if (params[k] === '' || params[k] === null || params[k] === undefined) delete params[k];
      });
      const res = await api.get(url, { params });
      if (mio !== reqId.current) return;

      const maxPagina = Math.max(1, Math.ceil(res.data.total / pageSize));
      if (pagina > maxPagina) {
        setPagina(maxPagina);
        return;
      }
      setItems(res.data.items);
      setTotal(res.data.total);
      setTotales(res.data.totales ?? null);
      setError(null);
    } catch (err) {
      if (mio !== reqId.current) return;
      console.error(`Error al cargar ${url}:`, err);
      setError(err);
    } finally {
      if (mio === reqId.current) setLoading(false);
    }
  }, [url, paramsKey, searchParam, busquedaDebounced, pagina, pageSize, setPagina, enabled]);

  useEffect(() => {
    Promise.resolve().then(() => recargar());
  }, [recargar]);

  return { items, setItems, total, totales, loading, error, pagina, setPagina, busqueda, setBusqueda, setBusquedaDebounced, buscarAhora, recargar, pageSize };
}