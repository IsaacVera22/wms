-- Revert migration: restore global uniqueness of the product code.
-- This will fail if two providers already share the same code.

BEGIN;

ALTER TABLE productos DROP CONSTRAINT IF EXISTS uq_producto_proveedor_codigo;
ALTER TABLE productos DROP CONSTRAINT IF EXISTS uq_producto_codigo;

ALTER TABLE productos
    ADD CONSTRAINT uq_producto_codigo UNIQUE (codigo);

COMMIT;
