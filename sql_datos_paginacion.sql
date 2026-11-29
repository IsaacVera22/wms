-- Datos de prueba para verificar la paginación (30 registros por entidad).
-- Seguro de re-ejecutar: primero borra SOLO los registros con prefijo PAG-.

-- 1) Limpieza de datos de prueba anteriores
DELETE FROM pedido_egreso_asignaciones
WHERE detalle_id IN (
    SELECT d.id FROM pedido_egreso_detalles d
    JOIN pedidos_egreso p ON p.id = d.pedido_egreso_id
    WHERE p.nro_factura LIKE 'PAG-FAC-%'
);
DELETE FROM pedido_egreso_detalles
WHERE pedido_egreso_id IN (SELECT id FROM pedidos_egreso WHERE nro_factura LIKE 'PAG-FAC-%');
DELETE FROM pedidos_egreso WHERE nro_factura LIKE 'PAG-FAC-%';
DELETE FROM inventario WHERE lote LIKE 'PAG-LOTE-%';
DELETE FROM ingreso_detalles WHERE ingreso_id IN (SELECT id FROM ingresos WHERE orden_compra LIKE 'PAG-OC-%');
DELETE FROM ingresos WHERE orden_compra LIKE 'PAG-OC-%';
DELETE FROM productos WHERE codigo LIKE 'PAG-PROD-%';
DELETE FROM entidad_roles WHERE entidad_id IN (SELECT id FROM entidades WHERE ruc_ci LIKE 'PAG-RUC-%');
DELETE FROM entidades WHERE ruc_ci LIKE 'PAG-RUC-%';
DELETE FROM usuarios WHERE username LIKE 'pag_test_%' OR username = 'pag_usuario';
DELETE FROM vehiculos WHERE matricula LIKE 'PAG-%';
DELETE FROM ubicaciones WHERE codigo_ubicacion LIKE 'PAG-%';

-- 2) Carga
DO $$
DECLARE
    v_usuario int;
    v_proveedor int;
BEGIN
    SELECT id INTO v_usuario FROM usuarios ORDER BY id LIMIT 1;
    IF v_usuario IS NULL THEN
        INSERT INTO usuarios (nombre, apellido, username, password_hash, activo)
        VALUES ('Prueba', 'Paginacion', 'pag_usuario', 'solo-para-pruebas', TRUE)
        RETURNING id INTO v_usuario;
    END IF;

    INSERT INTO roles_entidad (nombre)
    VALUES ('proveedor'), ('transporte'), ('chofer'), ('consignatario')
    ON CONFLICT (nombre) DO NOTHING;

    -- 30 entidades (maestros) con los 4 roles
    UPDATE entidades
    SET telefono = COALESCE(NULLIF(telefono, ''), '555-0000')
    WHERE ruc_ci LIKE 'PAG-RUC-%';

    INSERT INTO entidades (ruc_ci, razon_social_nombre, direccion, telefono, activo)
    SELECT 'PAG-RUC-' || lpad(i::text, 3, '0'),
           'ENT-PAG-' || lpad(i::text, 3, '0'),
           'Direccion prueba ' || i,
           '555-' || lpad(i::text, 4, '0'),
           TRUE
    FROM generate_series(1, 30) i
    ON CONFLICT (ruc_ci) DO NOTHING;

    INSERT INTO entidad_roles (entidad_id, rol_id)
    SELECT e.id, r.id
    FROM entidades e CROSS JOIN roles_entidad r
    WHERE e.ruc_ci LIKE 'PAG-RUC-%'
    ON CONFLICT DO NOTHING;

    SELECT id INTO v_proveedor FROM entidades WHERE ruc_ci = 'PAG-RUC-001';

    -- 30 usuarios
    INSERT INTO usuarios (nombre, apellido, username, password_hash, activo)
    SELECT 'Usuario', 'Pag ' || i, 'pag_test_' || lpad(i::text, 3, '0'), 'solo-para-pruebas', TRUE
    FROM generate_series(1, 30) i
    ON CONFLICT (username) DO NOTHING;

    -- 30 productos
    INSERT INTO productos (proveedor_id, codigo, descripcion, alto_cm, largo_cm, ancho_cm, peso_kg)
    SELECT v_proveedor,
           'PAG-PROD-' || lpad(i::text, 3, '0'),
           'Producto de prueba ' || i,
           20 + i, 30 + i, 40 + i, 2 + i
    FROM generate_series(1, 30) i
    ON CONFLICT (codigo) DO NOTHING;

    -- 30 vehículos
    INSERT INTO vehiculos (tipo, matricula, marca_modelo, capacidad_peso_kg, capacidad_volumen_m3)
    SELECT 'camion', 'PAG-' || lpad(i::text, 3, '0'),
           'Vehiculo prueba ' || i, 10000 + i * 100, 100 + i
    FROM generate_series(1, 30) i
    ON CONFLICT (matricula) DO NOTHING;

    -- 30 ubicaciones
    INSERT INTO ubicaciones (rack, modulo, nivel, capacidad_peso_kg, capacidad_volumen_m3, es_cuarentena)
    SELECT 'PAG', i, 1, 5000, 500, FALSE
    FROM generate_series(1, 30) i
    ON CONFLICT (codigo_ubicacion) DO NOTHING;

    -- 30 ingresos (fechas dentro del mes actual para que aparezcan en el reporte por defecto)
    INSERT INTO ingresos (
        proveedor_id, empresa_transporte_id, chofer_id, vehiculo_id,
        modalidad_ingreso, orden_compra, nro_factura, nro_remision,
        guia_transporte, despacho, nro_contenedor, usuario_ingreso_id, fecha_ingreso
    )
    SELECT
        (SELECT id FROM entidades WHERE ruc_ci = 'PAG-RUC-001'),
        (SELECT id FROM entidades WHERE ruc_ci = 'PAG-RUC-002'),
        (SELECT id FROM entidades WHERE ruc_ci = 'PAG-RUC-003'),
        (SELECT id FROM vehiculos WHERE matricula = 'PAG-001'),
        CASE WHEN i % 2 = 0 THEN 'importacion' ELSE 'compra_local' END,
        'PAG-OC-' || lpad(i::text, 3, '0'),
        'PAG-FAC-' || lpad(i::text, 3, '0'),
        'PAG-REM-' || lpad(i::text, 3, '0'),
        'PAG-GUIA-' || lpad(i::text, 3, '0'),
        'PAG-DESP-' || lpad(i::text, 3, '0'),
        'PAG-CONT-' || lpad(i::text, 3, '0'),
        v_usuario,
        date_trunc('month', CURRENT_DATE) + make_interval(days => ((i - 1) % 28))
    FROM generate_series(1, 30) i
    WHERE NOT EXISTS (
        SELECT 1 FROM ingresos WHERE orden_compra = 'PAG-OC-' || lpad(i::text, 3, '0')
    );

    -- Detalle de ingresos: todos apuntan a PAG-PROD-001 => 30 movimientos para el kardex
    INSERT INTO ingreso_detalles (ingreso_id, producto_id, cantidad, lote, volumen_total_m3, peso_total_kg)
    SELECT ing.id, p.id,
           5 + split_part(ing.orden_compra, '-', 3)::int,
           'PAG-LOTE-' || split_part(ing.orden_compra, '-', 3),
           p.volumen_m3 * (5 + split_part(ing.orden_compra, '-', 3)::int),
           p.peso_kg * (5 + split_part(ing.orden_compra, '-', 3)::int)
    FROM ingresos ing
    JOIN productos p ON p.codigo = 'PAG-PROD-001'
    WHERE ing.orden_compra LIKE 'PAG-OC-%'
      AND NOT EXISTS (SELECT 1 FROM ingreso_detalles d WHERE d.ingreso_id = ing.id);

    -- 30 pedidos de egreso (3 estados) + detalle => 30 movimientos más para el kardex
    INSERT INTO pedidos_egreso (
        nro_factura, nro_remision, consignatario_id, empresa_transporte_id,
        chofer_id, vehiculo_id, fecha_despacho_requerida, status,
        usuario_egreso_id, fecha_creacion
    )
    SELECT
        'PAG-FAC-' || lpad(i::text, 3, '0'),
        'PAG-REM-' || lpad(i::text, 3, '0'),
        (SELECT id FROM entidades WHERE ruc_ci = 'PAG-RUC-004'),
        (SELECT id FROM entidades WHERE ruc_ci = 'PAG-RUC-002'),
        (SELECT id FROM entidades WHERE ruc_ci = 'PAG-RUC-003'),
        (SELECT id FROM vehiculos WHERE matricula = 'PAG-001'),
        (date_trunc('month', CURRENT_DATE) + make_interval(days => ((i - 1) % 28)))::date,
        CASE WHEN i % 3 = 0 THEN 'entregado' WHEN i % 3 = 1 THEN 'pendiente' ELSE 'procesado' END,
        v_usuario,
        date_trunc('month', CURRENT_DATE) + make_interval(days => ((i - 1) % 28)) + interval '1 hour'
    FROM generate_series(1, 30) i
    WHERE NOT EXISTS (
        SELECT 1 FROM pedidos_egreso WHERE nro_factura = 'PAG-FAC-' || lpad(i::text, 3, '0')
    );

    INSERT INTO pedido_egreso_detalles (
        pedido_egreso_id, producto_id, cantidad, volumen_total_m3, peso_total_kg
    )
    SELECT pe.id, p.id,
           3 + split_part(pe.nro_factura, '-', 3)::int,
           p.volumen_m3 * (3 + split_part(pe.nro_factura, '-', 3)::int),
           p.peso_kg * (3 + split_part(pe.nro_factura, '-', 3)::int)
    FROM pedidos_egreso pe
    JOIN productos p ON p.codigo = 'PAG-PROD-001'
    WHERE pe.nro_factura LIKE 'PAG-FAC-%'
      AND NOT EXISTS (SELECT 1 FROM pedido_egreso_detalles d WHERE d.pedido_egreso_id = pe.id);

    -- Inventario: 30 filas, una por producto/ubicación (para Stock y Almacenamiento)
    INSERT INTO inventario (producto_id, ubicacion_id, lote, cantidad)
    SELECT p.id, u.id,
           'PAG-LOTE-' || split_part(p.codigo, '-', 3),
           10 + split_part(p.codigo, '-', 3)::int
    FROM productos p
    JOIN ubicaciones u
      ON u.rack = 'PAG'
     AND u.modulo = split_part(p.codigo, '-', 3)::int
     AND u.nivel = 1
    WHERE p.codigo LIKE 'PAG-PROD-%'
      AND NOT EXISTS (
          SELECT 1 FROM inventario inv
          WHERE inv.producto_id = p.id
            AND inv.ubicacion_id = u.id
            AND inv.lote = 'PAG-LOTE-' || split_part(p.codigo, '-', 3)
      );
END $$;

-- 3) Verificación rápida
SELECT 'entidades' AS tabla, count(*) FROM entidades WHERE ruc_ci LIKE 'PAG-RUC-%'
UNION ALL SELECT 'usuarios', count(*) FROM usuarios WHERE username LIKE 'pag_test_%'
UNION ALL SELECT 'productos', count(*) FROM productos WHERE codigo LIKE 'PAG-PROD-%'
UNION ALL SELECT 'vehiculos', count(*) FROM vehiculos WHERE matricula LIKE 'PAG-%'
UNION ALL SELECT 'ubicaciones', count(*) FROM ubicaciones WHERE codigo_ubicacion LIKE 'PAG-%'
UNION ALL SELECT 'ingresos', count(*) FROM ingresos WHERE orden_compra LIKE 'PAG-OC-%'
UNION ALL SELECT 'pedidos_egreso', count(*) FROM pedidos_egreso WHERE nro_factura LIKE 'PAG-FAC-%'
UNION ALL SELECT 'inventario', count(*) FROM inventario WHERE lote LIKE 'PAG-LOTE-%';
