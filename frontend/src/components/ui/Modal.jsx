import { useEffect } from 'react';
import { X } from 'lucide-react';

const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };

export function Modal({ isOpen, onClose, title, children, footer, size = 'md', closeOnBackdrop = true }) {
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4"
            onMouseDown={(e) => {
                if (closeOnBackdrop && e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`w-full ${sizes[size]} max-h-[90vh] flex flex-col bg-surface border border-border rounded-container`}
            >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
                    <h2 className="text-lg font-semibold">{title}</h2>
                    <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 text-muted hover:text-app-text rounded-control">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-5 overflow-y-auto">{children}</div>
                {footer && (
                    <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-border">{footer}</div>
                )}
            </div>
        </div>
    );
}
