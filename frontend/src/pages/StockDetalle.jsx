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

const FILTROS_INICIALES = { codigo: "", proveedor_id: "" };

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
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);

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
        pagina,
        setPagina,
        pageSize,
    } = usePaginatedList("/stock/detalle", {
        params: {
            busqueda: filtrosAplicados?.codigo || undefined,
            proveedor_id: filtrosAplicados?.proveedor_id ? Number(filtrosAplicados.proveedor_id) : undefined,
        },
        enabled: Boolean(filtrosAplicados),
    });

    const ejecutarBusqueda = async (e) => {
        if (e) e.preventDefault();
        const termino = filtros.codigo.trim();
        const aplicados = { ...filtros, codigo: termino };
        setFiltros(aplicados);
        setFiltrosAplicados(aplicados);
        setMensaje("");
        if (!termino) return;
        try {
            const res = await api.get("/stock/detalle", {
                params: { busqueda: termino, proveedor_id: aplicados.proveedor_id ? Number(aplicados.proveedor_id) : undefined, page: 1, page_size: 20 },
            });
            const items = res.data.items || [];
            if (items.length > 0) return;
            const prodRes = await api.get("/maestros/productos", { params: { busqueda: termino, page: 1, page_size: 20 } });
            const productos = Array.isArray(prodRes.data) ? prodRes.data : (prodRes.data.items || []);
            const existe = productos.some((p) => (p.codigo || "").toLowerCase() === termino.toLowerCase());
            setMensaje(existe ? "El código existe pero no tiene stock disponible." : "El código no existe.");
        } catch {
            setMensaje("Error al buscar el código.");
        }
    };

    const limpiar = () => {
        setFiltros(FILTROS_INICIALES);
        setFiltrosAplicados(null);
        setMensaje("");
    };

    return (
        <div className="space-y-4">
            <PageHeader
                icon={PackageSearch}
                title="Stock detallado"
                description="Existencias por ubicación y fecha de ingreso."
            />

            <FilterPanel onSubmit={ejecutarBusqueda} onClear={limpiar} loading={loading} columns="md:grid-cols-2">
                <Field label="Código / SKU">
                    <SearchBar
                        value={filtros.codigo}
                        onChange={(e) => setFiltros(prev => ({ ...prev, codigo: e.target.value }))}
                        onEnter={ejecutarBusqueda}
                        onClear={() => setFiltros(prev => ({ ...prev, codigo: '' }))}
                        placeholder="Escribe el código y presiona Enter"
                        tooltip="Buscar producto"
                        showLupa={false}
                    />
                </Field>
                <Field label="Proveedor">
                    <Combobox
                        name="proveedor_id"
                        value={filtros.proveedor_id}
                        onChange={(e) => setFiltros(prev => ({ ...prev, proveedor_id: e.target.value }))}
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
                emptyText={
                    filtrosAplicados
                        ? (filtrosAplicados.codigo ? `Sin resultados para «${filtrosAplicados.codigo}»` : "Sin resultados")
                        : "Presione Consultar para ver el stock."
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
