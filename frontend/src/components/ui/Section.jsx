import { Card } from './Card';

export function Section({ title, aside, children, className = '' }) {
    return (
        <Card className={`overflow-hidden ${className}`}>
            <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-surface-alt border-b border-border">
                <h2 className="text-base font-semibold">{title}</h2>
                {aside}
            </div>
            <div className="p-5 space-y-4">
                {children}
            </div>
        </Card>
    );
}
