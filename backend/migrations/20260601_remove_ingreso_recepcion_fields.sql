-- Migration: remove ingreso reception fields no longer used
-- Concepts removed: modalidad_ingreso, orden_compra, guia_transporte, despacho, nro_contenedor
-- Keeps: nro_factura, nro_remision

BEGIN;

ALTER TABLE ingresos
    DROP CONSTRAINT IF EXISTS ingresos_modalidad_ingreso_check,
    DROP COLUMN IF EXISTS modalidad_ingreso,
    DROP COLUMN IF EXISTS orden_compra,
    DROP COLUMN IF EXISTS guia_transporte,
    DROP COLUMN IF EXISTS despacho,
    DROP COLUMN IF EXISTS nro_contenedor;

COMMIT;
