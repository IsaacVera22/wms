import { useState, useEffect } from "react";
import { PackageSearch, Search } from "lucide-react";
import { usePaginatedList } from "../hooks/usePaginatedList";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { Button } from "../components/ui/Button";
import { Input, Select } from "../components/ui/Field";
import { Pagination } from "../components/ui/Pagination";
import BuscadorStockModal from "../components/ui/BuscadorStockModal";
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
            <span className="text-[#b45309]">
                {(Number(d.cantidad) * Number(d.volumen_m3)).toFixed(6)} m³
            </span>
        ),
    },
    {
        key: "peso",
        header: "Peso",
        align: "right",
        render: (d) => (
            <span className="text-[#1d4ed8]">
                {(Number(d.cantidad) * Number(d.peso_kg)).toFixed(2)} kg
            </span>
        ),
    },
    { key: "lote", header: "Lote" },
    { key: "ubicacion", header: "Ubicación", render: (d) => <span className="font-mono">{d.ubicacion}</span> },
    {
        key: "fecha_ingreso",
        header: "Fecha de ingreso",
        render: (d) => new Date(d.fecha_ingreso).toLocaleDateString("es-PY"),
    },
];

export default function StockDetalle() {
    const [codigoBusqueda, setCodigoBusqueda] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [mensaje, setMensaje] = useState("");
    const [proveedorId, setProveedorId] = useState("");
    const [proveedores, setProveedores] = useState([]);

    useEffect(() => {
        api.get('/maestros/entidades', { params: { rol: 'proveedor', solo_activas: true, page_size: 200 } })
            .then((res) => {
                const data = Array.isArray(res.data) ? res.data : (res.data.items || []);
                setProveedores(data);
            })
            .catch(() => {});
    }, []);

    const {
        items: datos,
        total,
        loading,
        pagina,
        setPagina,
        busqueda,
        setBusqueda,
        setBusquedaDebounced,
        pageSize,
    } = usePaginatedList("/stock/detalle", {
        searchParam: "busqueda",
        params: { proveedor_id: proveedorId ? Number(proveedorId) : undefined },
    });

    const itemsStock = datos.map((d) => ({
        id: d.id,
        producto: { codigo: d.codigo, descripcion: d.descripcion },
        proveedor: d.proveedor,
        lote: d.lote,
        cantidad: d.cantidad,
    }));

    const ejecutarBusqueda = async (codigo) => {
        const termino = (codigo ?? codigoBusqueda).trim();
        if (!termino) {
            setMensaje("Escribe un código para buscar.");
            return;
        }
        setCodigoBusqueda(termino);
        setMensaje("");
        setBusqueda(termino);
        setBusquedaDebounced(termino);
        try {
            const res = await api.get("/stock/detalle", { params: { busqueda: termino, page: 1, page_size: 20 } });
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
        setCodigoBusqueda("");
        setBusqueda("");
        setBusquedaDebounced("");
        setMensaje("");
        setProveedorId("");
    };

    return (
        <div className="space-y-4">
            <PageHeader
                icon={PackageSearch}
                title="Stock detallado"
                description="Existencias por lote, ubicación y fecha de ingreso."
            />

            <Card className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex gap-2 sm:w-80">
                    <Input
                        icon={Search}
                        placeholder="Buscar por código..."
                        value={codigoBusqueda}
                        onChange={(e) => setCodigoBusqueda(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                ejecutarBusqueda();
                            }
                        }}
                        className="flex-1"
                    />
                    <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="px-3 py-2 bg-white border border-border rounded-control hover:bg-surface-alt transition-colors text-muted hover:text-primary"
                        title="Buscar en el stock disponible"
                    >
                        <Search className="w-4 h-4" />
                    </button>
                </div>
                <Select
                    value={proveedorId}
                    onChange={(e) => setProveedorId(e.target.value)}
                    className="sm:w-56"
                >
                    <option value="">Todos los proveedores</option>
                    {proveedores.map((p) => (
                        <option key={p.id} value={p.id}>{p.razon_social_nombre}</option>
                    ))}
                </Select>
                <Button onClick={limpiar} disabled={!codigoBusqueda && !busqueda && !proveedorId}>
                    Limpiar
                </Button>
                <span className="text-sm text-muted sm:ml-auto">
                    {total} {total === 1 ? "registro" : "registros"}
                </span>
            </Card>

            {mensaje && (
                <p className="text-sm text-danger">{mensaje}</p>
            )}

            <DataTable
                columns={columns}
                rows={datos}
                rowKey="id"
                loading={loading}
                emptyText="Sin resultados"
                pagination={
                    <Pagination
                        page={pagina}
                        pageSize={pageSize}
                        total={total}
                        onPageChange={setPagina}
                    />
                }
            />

            <BuscadorStockModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                items={itemsStock}
                onSelect={(item) => {
                    setIsModalOpen(false);
                    ejecutarBusqueda(item.producto.codigo);
                }}
            />
        </div>
    );
}
