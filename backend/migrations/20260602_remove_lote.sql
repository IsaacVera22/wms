-- Migration: remove "lote" from inventory, ingreso details and egreso assignments.
-- Inventory rows that only differed by lote are consolidated per producto + ubicacion.
-- FIFO keeps working because the oldest fecha_ingreso/id of each group is preserved.

BEGIN;

-- 1. Consolidar inventario: sumar cantidades y conservar la fila mas antigua del grupo.
WITH agregados AS (
    SELECT
        producto_id,
        ubicacion_id,
        MIN(id) AS keep_id,
        SUM(cantidad) AS cantidad_total,
        MIN(fecha_ingreso) AS fecha_mas_antigua
    FROM inventario
    GROUP BY producto_id, ubicacion_id
)
UPDATE inventario i
SET cantidad = a.cantidad_total,
    fecha_ingreso = a.fecha_mas_antigua
FROM agregados a
WHERE i.id = a.keep_id;

WITH agregados AS (
    SELECT producto_id, ubicacion_id, MIN(id) AS keep_id
    FROM inventario
    GROUP BY producto_id, ubicacion_id
)
DELETE FROM inventario i
USING agregados a
WHERE i.producto_id = a.producto_id
  AND i.ubicacion_id = a.ubicacion_id
  AND i.id <> a.keep_id;

-- 2. Quitar lote del inventario y su restriccion unica.
ALTER TABLE inventario
    DROP CONSTRAINT IF EXISTS uq_prod_ubic_lote,
    DROP COLUMN IF EXISTS lote;

ALTER TABLE inventario
    ADD CONSTRAINT uq_prod_ubic UNIQUE (producto_id, ubicacion_id);

-- 3. Quitar lote de los detalles y asignaciones.
ALTER TABLE ingreso_detalles
    DROP COLUMN IF EXISTS lote;

ALTER TABLE pedido_egreso_asignaciones
    DROP COLUMN IF EXISTS lote;

COMMIT;
