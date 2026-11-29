import { Badge } from '../ui/Badge';

const ROL_VARIANT = {
    proveedor: 'success',
    transporte: 'purple',
    chofer: 'warning',
    consignatario: 'teal',
};

export const EntidadBadge = ({ rol }) => (
    <Badge 
        variant={ROL_VARIANT[rol.toLowerCase()] || 'neutral'} 
        icon={null} // <-- Esto desactiva el check y el relojito
    >
        {rol.charAt(0).toUpperCase() + rol.slice(1)}
    </Badge>
);