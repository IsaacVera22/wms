-- Migration: allow the same product code for different providers.
-- The SKU is now unique per provider instead of globally.

BEGIN;

ALTER TABLE productos DROP CONSTRAINT IF EXISTS uq_producto_codigo;
ALTER TABLE productos DROP CONSTRAINT IF EXISTS uq_producto_proveedor_codigo;

ALTER TABLE productos
    ADD CONSTRAINT uq_producto_proveedor_codigo UNIQUE (proveedor_id, codigo);

COMMIT;
