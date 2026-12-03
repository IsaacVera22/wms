export const inputBase =
    'w-full py-2 text-base text-app-text border rounded-control outline-none transition-colors focus:ring-2 disabled:bg-surface-alt disabled:text-muted';

// eslint-disable-next-line react-refresh/only-export-components
export const estadoClase = (invalid) =>
    invalid
    ? 'bg-danger-light border-danger focus:ring-danger/20'
    : 'bg-surface-alt border-border-control focus:bg-surface focus:border-primary focus:ring-primary/20';

export function FieldError({ children }) {
    if (!children) return null;
    return <p className="mt-1 text-sm text-danger">{children}</p>;
}

export function Field({ label, required, error, className = '', children }) {
    return (
        <label className={`block ${className}`}>
            <span className="block text-sm font-medium text-label mb-1.5">
                {label}
                {required && ' *'}
            </span>
            {children}
            <FieldError>{error}</FieldError>
        </label>
    );
}

export function Input({ icon: Icon, invalid = false, className = '', ...props }) {
    const clases = `${inputBase} ${estadoClase(invalid)}`;
    if (!Icon) return <input className={`${clases} px-3 ${className}`} {...props} />;
    return (
        <div className={`relative ${className}`}>
            <Icon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className={`${clases} pl-9 pr-3`} {...props} />
        </div>
    );
}

export function Select({ invalid = false, className = '', ...props }) {
    return <select className={`${inputBase} ${estadoClase(invalid)} px-3 ${className}`} {...props} />;
}
