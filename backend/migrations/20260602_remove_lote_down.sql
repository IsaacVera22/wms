-- Revert migration: restore the "lote" columns and the original unique constraint.
-- Note: lote values cannot be recovered; they are restored as NULL.

BEGIN;

ALTER TABLE inventario
    DROP CONSTRAINT IF EXISTS uq_prod_ubic,
    ADD COLUMN IF NOT EXISTS lote VARCHAR(50);

ALTER TABLE ingreso_detalles
    ADD COLUMN IF NOT EXISTS lote VARCHAR(50);

ALTER TABLE pedido_egreso_asignaciones
    ADD COLUMN IF NOT EXISTS lote VARCHAR(50);

ALTER TABLE inventario
    ADD CONSTRAINT uq_prod_ubic_lote UNIQUE (producto_id, ubicacion_id, lote);

COMMIT;
