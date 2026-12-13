import { useState, useEffect } from "react";
import { PackageSearch } from "lucide-react";

import { usePaginatedList } from "../hooks/usePaginatedList";
import { PageHeader } from "../components/ui/PageHeader";
import { FilterPanel } from "../components/ui/FilterPanel";
import { DataTable } from "../components/ui/DataTable";
import { Field } from "../components/ui/Field";
import { Combobox } from "../components/ui/Combobox";
import SearchBar from "../components/ui/SearchBar";
import { Pagination } from "../components/ui/Pagination";

import api from "../api/axios";

const columns = [
    { key: "codigo", header: "Código", render: (d) => <span className="font-medium">{d.codigo}</span> },
    { key: "descripcion", header: "Descripción" },
    { key: "proveedor", header: "Proveedor" },
    { key: "cantidad", header: "Cantidad", align: "right" },
    {
        key: "volumen",
        header: "Volumen",
        align: "right",
        render: (d) => (
            <span className="text-warning">
                {(Number(d.cantidad) * Number(d.volumen_m3)).toFixed(6)} m³
            </span>
        ),
    },
    {
        key: "peso",
        header: "Peso",
        align: "right",
        render: (d) => (
            <span className="text-info">
                {(Number(d.cantidad) * Number(d.peso_kg)).toFixed(2)} kg
            </span>
        ),
    },
    { key: "ubicacion", header: "Ubicación", render: (d) => <span className="font-mono">{d.ubicacion}</span> },
    {
        key: "fecha_ingreso",
        header: "Fecha de ingreso",
        render: (d) => new Date(d.fecha_ingreso).toLocaleDateString("es-PY"),
    },
];

export default function StockDetalle() {
    const [mensaje, setMensaje] = useState("");
    const [proveedores, setProveedores] = useState([]);
    const [proveedor, setProveedor] = useState("");

    useEffect(() => {
        api.get('/maestros/entidades', { params: { solo_activas: true } })
            .then((res) => {
                const data = Array.isArray(res.data) ? res.data : (res.data.items || []);
                setProveedores(data.filter((e) => e.activo !== false && (e.roles || []).some((r) => (r.nombre || '').toLowerCase() === 'proveedor')));
            })
            .catch((err) => { console.error('Error al cargar proveedores:', err); });
    }, []);

    const {
        items: datos,
        total,
        loading,
        error,
        pagina,
        setPagina,
        busqueda,
        setBusqueda,
        busquedaDebounced,
        recargar,
        pageSize,
    } = usePaginatedList("/stock/detalle", {
        params: {
            proveedor_id: proveedor ? Number(proveedor) : undefined,
        },
        searchParam: "busqueda",
    });

    useEffect(() => {
        if (loading || error || total > 0 || !busquedaDebounced) return undefined;

        let cancelado = false;
        api.get("/maestros/productos", { params: { busqueda: busquedaDebounced, page: 1, page_size: 20 } })
            .then((res) => {
                if (cancelado) return;
                const productos = Array.isArray(res.data) ? res.data : (res.data.items || []);
                const existe = productos.some((p) => (p.codigo || "").toLowerCase() === busquedaDebounced.toLowerCase());
                setMensaje(existe ? "El código existe pero no tiene stock disponible." : "El código no existe.");
            })
            .catch(() => {
                if (!cancelado) setMensaje("Error al buscar el código.");
            });

        return () => { cancelado = true; };
    }, [loading, error, total, busquedaDebounced]);

    const limpiar = () => {
        setBusqueda("");
        setProveedor("");
        setMensaje("");
    };

    const sinResultados = busquedaDebounced || proveedor;

    return (
        <div className="space-y-4">
            <PageHeader
                icon={PackageSearch}
                title="Stock detallado"
                description="Existencias por ubicación y fecha de ingreso."
            />

            <FilterPanel
                onSubmit={(e) => e.preventDefault()}
                onClear={limpiar}
                loading={loading}
                columns="md:grid-cols-2"
                showSubmit={false}
            >
                <Field label="Código / SKU">
                    <SearchBar
                        value={busqueda}
                        onChange={(e) => { setMensaje(""); setBusqueda(e.target.value); }}
                        onClear={() => { setMensaje(""); setBusqueda(""); }}
                        placeholder="Escribe el código"
                        tooltip="Buscar producto"
                        showLupa={false}
                    />
                </Field>
                <Field label="Proveedor">
                    <Combobox
                        name="proveedor_id"
                        value={proveedor}
                        onChange={(e) => { setMensaje(""); setProveedor(e.target.value); }}
                        placeholder="Buscar proveedor por nombre"
                        options={[
                            { value: '', label: 'Todos los proveedores' },
                            ...proveedores.map((p) => ({ value: p.id, label: p.razon_social_nombre })),
                        ]}
                    />
                </Field>
            </FilterPanel>

            {mensaje && <p className="text-sm text-danger">{mensaje}</p>}

            <DataTable
                columns={columns}
                rows={datos}
                rowKey="id"
                loading={loading}
                error={error}
                onRetry={recargar}
                errorText="No se pudo cargar el stock."
                emptyText={
                    sinResultados
                        ? (busquedaDebounced ? `Sin resultados para «${busquedaDebounced}»` : "Sin resultados")
                        : "No hay stock registrado."
                }
                pagination={
                    <Pagination
                        page={pagina}
                        pageSize={pageSize}
                        total={total}
                        onPageChange={setPagina}
                    />
                }
            />
        </div>
    );
}
