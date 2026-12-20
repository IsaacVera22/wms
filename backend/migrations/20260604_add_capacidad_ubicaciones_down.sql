-- Rollback: remove capacity fields from warehouse locations.

BEGIN;

ALTER TABLE ubicaciones
    DROP CONSTRAINT IF EXISTS chk_ubicacion_capacidad_m3,
    DROP CONSTRAINT IF EXISTS chk_ubicacion_capacidad_kg;

ALTER TABLE ubicaciones
    DROP COLUMN IF EXISTS capacidad_m3,
    DROP COLUMN IF EXISTS capacidad_kg;

COMMIT;
