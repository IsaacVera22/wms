import { Card } from './Card';

export function PageHeader({ icon: Icon, title, description, actions }) {
    return (
        <Card className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                {Icon && (
                    <div className="p-2.5 bg-primary-light text-primary-text rounded-control shrink-0">
                        <Icon className="w-5 h-5" />
                    </div>
                )}
                <div className="min-w-0">
                    <div className="flex items-center min-w-0">
                        <h2 className="text-lg font-semibold leading-[1.2] tracking-[-0.02em] truncate">{title}</h2>
                    </div>
                    {description && <p className="text-sm text-muted mt-1">{description}</p>}
                </div>
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
        </Card>
    );
}
