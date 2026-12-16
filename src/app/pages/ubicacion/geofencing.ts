type Coordenadas = { latitude: number; longitude: number };

export const ZONA_GEOGRAFICA = {
  nombre: 'Parque Colón, Santo Domingo',
  centro: { latitude: 18.47343, longitude: -69.88422 },
  radio: 250,
};

export type EstadoConfirmado = 'dentro' | 'fuera';
export type EstadoZona = EstadoConfirmado | 'impreciso';

const RADIO_TIERRA_METROS = 6_371_008.8;
const RADIANES_POR_GRADO = Math.PI / 180;

export function distanciaHaversine(origen: Coordenadas, destino: Coordenadas): number {
  const latitudOrigen = origen.latitude * RADIANES_POR_GRADO;
  const latitudDestino = destino.latitude * RADIANES_POR_GRADO;
  const deltaLongitud = (destino.longitude - origen.longitude) * RADIANES_POR_GRADO;
  const arco =
    Math.sin((latitudDestino - latitudOrigen) / 2) ** 2 +
    Math.cos(latitudOrigen) * Math.cos(latitudDestino) * Math.sin(deltaLongitud / 2) ** 2;
  return 2 * RADIO_TIERRA_METROS * Math.asin(Math.sqrt(Math.min(1, arco)));
}

export function evaluarZona(distancia: number, precision: number, radio: number): EstadoZona {
  if (distancia + precision <= radio) return 'dentro';
  if (distancia - precision > radio) return 'fuera';
  return 'impreciso';
}
