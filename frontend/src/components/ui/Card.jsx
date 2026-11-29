export function Card({ className = '', ...props }) {
    return (
        <div
            className={`bg-surface border border-border rounded-card ${className}`}
            {...props}
        />
    );
}
