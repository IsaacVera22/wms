-- Revert migration: restore removed ingreso reception fields
-- Note: original values cannot be recovered after drop; columns restored as nullable/default-safe.

BEGIN;

ALTER TABLE ingresos
    ADD COLUMN IF NOT EXISTS modalidad_ingreso VARCHAR(50),
    ADD COLUMN IF NOT EXISTS orden_compra VARCHAR(50),
    ADD COLUMN IF NOT EXISTS guia_transporte VARCHAR(50),
    ADD COLUMN IF NOT EXISTS despacho VARCHAR(50),
    ADD COLUMN IF NOT EXISTS nro_contenedor VARCHAR(50);

UPDATE ingresos
SET modalidad_ingreso = 'compra_local'
WHERE modalidad_ingreso IS NULL;

ALTER TABLE ingresos
    ALTER COLUMN modalidad_ingreso SET NOT NULL,
    ADD CONSTRAINT ingresos_modalidad_ingreso_check
        CHECK (modalidad_ingreso IN ('compra_local', 'importacion'));

COMMIT;
