import { PackageSearch, Search } from "lucide-react";
import { usePaginatedList } from "../hooks/usePaginatedList";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { Pagination } from "../components/ui/Pagination";

const columns = [
    { key: "codigo", header: "Código", render: (d) => <span className="font-medium">{d.codigo}</span> },
    { key: "descripcion", header: "Descripción" },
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
        // 'es-PY' fija el formato paraguayo (dd/mm/aaaa) sin depender del navegador
        render: (d) => new Date(d.fecha_ingreso).toLocaleDateString("es-PY"),
    },
];

export default function StockDetalle() {
    const {
        items: datos,
        total,
        loading,
        pagina,
        setPagina,
        busqueda,
        setBusqueda,
        pageSize,
    } = usePaginatedList("/stock/detalle", { searchParam: "busqueda" });

    return (
        <div className="space-y-4">
            <PageHeader
                icon={PackageSearch}
                title="Stock detallado"
                description="Existencias por lote, ubicación y fecha de ingreso."
            />

            <Card className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <Input
                    icon={Search}
                    placeholder="Buscar por código o descripción..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="sm:w-80"
                />
                <Button onClick={() => setBusqueda("")} disabled={!busqueda}>
                    Limpiar
                </Button>
                <span className="text-xs text-muted sm:ml-auto">
                    {total} {total === 1 ? "registro" : "registros"}
                </span>
            </Card>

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
        </div>
    );
}