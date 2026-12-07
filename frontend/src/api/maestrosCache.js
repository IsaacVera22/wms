import api from './axios';

const TTL_MS = 60_000;
const _cache = new Map();
const _inflight = new Map();

function keyOf(url, params) {
  return `${url}|${JSON.stringify(params ?? {})}`;
}

function unwrapList(data) {
  if (Array.isArray(data)) return data;
  return data?.items ?? [];
}

function cachedGet(url, params = {}, { force = false } = {}) {
  const key = keyOf(url, params);
  const hit = _cache.get(key);
  if (!force && hit && Date.now() - hit.ts < TTL_MS) {
    return Promise.resolve(hit.data);
  }

  const pending = _inflight.get(key);
  if (pending) return pending;

  const request = api
    .get(url, { params })
    .then((res) => {
      _cache.set(key, { ts: Date.now(), data: res.data });
      return res.data;
    })
    .finally(() => {
      _inflight.delete(key);
    });

  _inflight.set(key, request);
  return request;
}

export function getEntidades({ force = false } = {}) {
  return cachedGet('/maestros/entidades', { solo_activas: true }, { force }).then(unwrapList);
}

export function getVehiculos({ force = false } = {}) {
  return cachedGet('/maestros/vehiculos', {}, { force }).then(unwrapList);
}

export function filtrarPorRol(entidades, rol) {
  return (entidades || []).filter(
    (e) =>
      e.activo !== false &&
      (e.roles || []).some((r) => (r.nombre || '').toLowerCase() === rol)
  );
}

export function filtrarProveedores(entidades) {
  return filtrarPorRol(entidades, 'proveedor');
}

export function invalidateMaestros() {
  _cache.clear();
  _inflight.clear();
}
