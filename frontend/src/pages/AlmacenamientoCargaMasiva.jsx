import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ListPlus } from 'lucide-react';
import api from '../api/axios';
import { getEntidades, filtrarProveedores } from '../api/maestrosCache';
import { PageHeader } from '../components/ui/PageHeader';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import TransferenciasMasivas from '../components/almacenamiento/TransferenciasMasivas';

export default function AlmacenamientoCargaMasiva() {
    const navigate = useNavigate();
    const [ubicaciones, setUbicaciones] = useState([]);
    const [proveedores, setProveedores] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const cargarDatos = async () => {
            try {
                setLoading(true);
                setError('');
                const [resUbicaciones, entidades] = await Promise.all([
                    api.get('/almacenamiento/ubicaciones'),
                    getEntidades(),
                ]);
                setUbicaciones(resUbicaciones.data);
                setProveedores(filtrarProveedores(entidades));
            } catch {
                setError('No se pudieron cargar las ubicaciones y proveedores.');
            } finally {
                setLoading(false);
            }
        };
        Promise.resolve().then(cargarDatos);
    }, []);

    return (
        <div className="space-y-4">
            <PageHeader
                icon={ListPlus}
                title="Carga masiva de almacenamiento"
                description="Pegue varias transferencias desde una planilla y procéselas en lote."
                actions={
                    <Button onClick={() => navigate('/almacenamiento')} disabled={loading}>
                        <ArrowLeft className="w-4 h-4" />
                        Volver a Almacenamiento
                    </Button>
                }
            />

            {error && <Alert>{error}</Alert>}

            {loading ? (
                <p className="text-sm text-muted">Cargando ubicaciones y proveedores…</p>
            ) : !error && (
                <TransferenciasMasivas ubicaciones={ubicaciones} proveedores={proveedores} />
            )}
        </div>
    );
}
