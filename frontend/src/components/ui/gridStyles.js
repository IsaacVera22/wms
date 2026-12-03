export const celdaEditableClase =
    'w-full bg-surface-alt px-2 py-1.5 text-sm outline-none transition-colors focus:bg-surface focus:ring-2 focus:ring-inset focus:ring-primary/40 disabled:bg-surface-alt disabled:text-muted placeholder:text-[var(--placeholder)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

export const celdaEditableResaltadaClase = celdaEditableClase.replace('bg-surface-alt', 'bg-transparent');
