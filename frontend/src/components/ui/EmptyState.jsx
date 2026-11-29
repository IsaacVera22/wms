export function EmptyState({ icon: Icon, children }) {
    return (
        <div className="p-8 text-center text-sm text-muted bg-surface-alt rounded-control border border-dashed border-border">
            {Icon && <Icon className="w-8 h-8 mx-auto mb-2 opacity-50" />}
            {children}
        </div>
    );
}
