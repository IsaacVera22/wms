import { Card } from './Card';

export function Section({ title, aside, children, className = '' }) {
    return (
        <Card className={`p-5 space-y-4 ${className}`}>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
                <h2 className="text-base font-semibold">{title}</h2>
                {aside}
            </div>
            {children}
        </Card>
    );
}
