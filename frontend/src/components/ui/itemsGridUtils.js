export const MAX_ITEMS_POR_DOCUMENTO = 100;

export const normalizarCodigo = (valor) => (valor || '').trim().toLowerCase();

export const aNumero = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
};

export const cantidadValida = (valor) => {
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0;
};
