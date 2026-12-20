-- Migration: add capacity (volume and weight) to warehouse locations.
-- Existing locations receive a permissive initial capacity so current
-- operations keep working until capacities are configured.

BEGIN;

ALTER TABLE ubicaciones
    ADD COLUMN IF NOT EXISTS capacidad_m3 NUMERIC(14, 6) NOT NULL DEFAULT 999999,
    ADD COLUMN IF NOT EXISTS capacidad_kg NUMERIC(10, 2) NOT NULL DEFAULT 999999;

ALTER TABLE ubicaciones
    DROP CONSTRAINT IF EXISTS chk_ubicacion_capacidad_m3,
    DROP CONSTRAINT IF EXISTS chk_ubicacion_capacidad_kg;

ALTER TABLE ubicaciones
    ADD CONSTRAINT chk_ubicacion_capacidad_m3 CHECK (capacidad_m3 > 0),
    ADD CONSTRAINT chk_ubicacion_capacidad_kg CHECK (capacidad_kg > 0);

COMMIT;
