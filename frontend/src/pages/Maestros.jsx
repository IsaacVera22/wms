import { EntidadesList } from '../components/maestros/EntidadesList';
import { ProductosList } from '../components/maestros/ProductosList';
import { UbicacionesList } from '../components/maestros/UbicacionesList';
import { VehiculosList } from '../components/maestros/VehiculosList';

const secciones = {
  entidades: EntidadesList,
  productos: ProductosList,
  ubicaciones: UbicacionesList,
  vehiculos: VehiculosList,
};

export default function Maestros({ seccion }) {
  const Componente = secciones[seccion];

  return <Componente />;
}