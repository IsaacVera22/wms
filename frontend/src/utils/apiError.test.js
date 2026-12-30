import { describe, expect, it } from 'vitest';
import { obtenerMensajeError } from './apiError';

describe('obtenerMensajeError', () => {
  it('usa el detail cuando es un string', () => {
    const err = { response: { data: { detail: 'Usuario no encontrado' } } };
    expect(obtenerMensajeError(err)).toBe('Usuario no encontrado');
  });

  it('ignora un detail vacio y usa el fallback', () => {
    const err = { response: { data: { detail: '   ' } } };
    expect(obtenerMensajeError(err, 'Error por defecto')).toBe('Error por defecto');
  });

  it('une los errores de validacion de FastAPI con su campo', () => {
    const err = {
      response: {
        data: {
          detail: [
            { loc: ['body', 'username'], msg: 'Field required' },
            { loc: ['body', 'password'], msg: 'String should have at least 8 characters' },
          ],
        },
      },
    };

    expect(obtenerMensajeError(err)).toBe(
      'username: Field required password: String should have at least 8 characters'
    );
  });

  it('soporta items string y objetos sin loc en los errores de validacion', () => {
    const err = {
      response: {
        data: {
          detail: [
            'Error generico',
            { loc: ['body'], msg: 'Valor invalido' },
          ],
        },
      },
    };

    expect(obtenerMensajeError(err)).toBe('Error generico Valor invalido');
  });

  it('lee mensaje y detail cuando el detail es un objeto', () => {
    expect(obtenerMensajeError({ response: { data: { detail: { mensaje: 'Sin stock' } } } })).toBe(
      'Sin stock'
    );
    expect(obtenerMensajeError({ response: { data: { detail: { detail: 'No permitido' } } } })).toBe(
      'No permitido'
    );
  });

  it('usa el mensaje de red cuando no hay respuesta del servidor', () => {
    expect(obtenerMensajeError(new Error('Network Error'))).toBe('Network Error');
  });

  it('devuelve el fallback cuando no puede interpretar el error', () => {
    expect(obtenerMensajeError({}, 'Error por defecto')).toBe('Error por defecto');
    expect(obtenerMensajeError({ response: { data: {} } })).toBe('Ocurrió un error.');
  });
});
