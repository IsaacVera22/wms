export function obtenerMensajeError(err, fallback = 'Ocurrió un error.') {
    const detail = err?.response?.data?.detail;

    if (typeof detail === 'string' && detail.trim()) {
        return detail;
    }

    if (Array.isArray(detail)) {
        const mensajes = detail
            .map((item) => {
                if (typeof item === 'string') return item;
                const campo = Array.isArray(item?.loc)
                    ? item.loc.filter((parte) => parte !== 'body').join('.')
                    : '';
                const texto = item?.msg || item?.mensaje || '';
                return `${campo ? `${campo}: ` : ''}${texto}`.trim();
            })
            .filter(Boolean);
        if (mensajes.length > 0) return mensajes.join(' ');
    }

    if (detail && typeof detail === 'object') {
        if (typeof detail.mensaje === 'string' && detail.mensaje.trim()) {
            return detail.mensaje;
        }
        if (typeof detail.detail === 'string' && detail.detail.trim()) {
            return detail.detail;
        }
    }

    if (typeof err?.message === 'string' && err.message.trim() && !err.response) {
        return err.message;
    }

    return fallback;
}
