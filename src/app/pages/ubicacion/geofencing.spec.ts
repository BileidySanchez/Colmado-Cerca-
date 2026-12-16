import { describe, expect, it } from 'vitest';

import { distanciaHaversine, evaluarZona, ZONA_GEOGRAFICA } from './geofencing';

describe('geofencing', () => {
  it('mide en metros la distancia de dos posiciones', () => {
    const centro = ZONA_GEOGRAFICA.centro;
    expect(distanciaHaversine(centro, centro)).toBe(0);
    expect(distanciaHaversine(centro, { ...centro, latitude: centro.latitude + 0.001 })).toBeCloseTo(111.195, 2);
  });

  it('contempla el meridiano de 180 grados', () => {
    expect(distanciaHaversine({ latitude: 0, longitude: 179.999 }, { latitude: 0, longitude: -179.999 })).toBeCloseTo(
      222.39,
      1,
    );
  });

  it('confirma el lado de la zona cuando todo el margen de precisión queda del mismo lado', () => {
    expect(evaluarZona(240, 10, 250)).toBe('dentro');
    expect(evaluarZona(280, 20, 250)).toBe('fuera');
    expect(evaluarZona(260, 10, 250)).toBe('impreciso');
    expect(evaluarZona(248, 10, 250)).toBe('impreciso');
  });
});
