export function Card({ className = '', ...props }) {
    return (
        <div
            className={`bg-surface border border-border rounded-card shadow-[0_1px_2px_rgba(15,28,46,0.10)] ${className}`}
            {...props}
        />
    );
}
