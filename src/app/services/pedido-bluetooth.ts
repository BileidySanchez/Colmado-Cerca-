import type { ProductoCarrito } from './carrito';
import type { PedidoPendiente } from './offline.service';

type LineaBluetooth = PedidoPendiente['productos'][number] & {
  nombre: string;
  unidad: string;
  precio: number;
};

export interface PedidoBluetooth extends Pick<PedidoPendiente, 'id' | 'total'> {
  fechaCreacion: string;
  productos: LineaBluetooth[];
  envio: number;
}

const TAMANO_TRAMA = 20;
const TAMANO_ENCABEZADO = 2;
const MAX_BYTES = 8192;
const ULTIMA_TRAMA = 0x80;
const VIDA_TRAMA_MS = 30000;
const MAX_REMITENTES = 8;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function crearPedidoBluetooth(items: ProductoCarrito[], envio: number, total: number): PedidoBluetooth {
  return {
    id: crypto.randomUUID(),
    fechaCreacion: new Date().toISOString(),
    productos: items.map(({ producto, cantidad }) => ({
      id: producto.id,
      nombre: producto.nombre,
      unidad: producto.unidad,
      precio: producto.precio,
      cantidad,
    })),
    envio,
    total: Math.round(total * 100) / 100,
  };
}

function importe(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 10_000_000;
}

function esLinea(valor: unknown): valor is LineaBluetooth {
  if (typeof valor !== 'object' || valor === null) return false;
  const linea = valor as Partial<LineaBluetooth>;
  return (
    typeof linea.id === 'number' &&
    Number.isSafeInteger(linea.id) &&
    linea.id > 0 &&
    typeof linea.nombre === 'string' &&
    linea.nombre.trim().length > 0 &&
    linea.nombre.length <= 100 &&
    typeof linea.unidad === 'string' &&
    linea.unidad.trim().length > 0 &&
    linea.unidad.length <= 24 &&
    typeof linea.cantidad === 'number' &&
    Number.isFinite(linea.cantidad) &&
    linea.cantidad > 0 &&
    linea.cantidad <= 10_000 &&
    importe(linea.precio)
  );
}

function esPedido(valor: unknown): valor is PedidoBluetooth {
  if (typeof valor !== 'object' || valor === null) return false;
  const pedido = valor as Partial<PedidoBluetooth>;
  if (
    typeof pedido.id !== 'string' ||
    !UUID.test(pedido.id) ||
    typeof pedido.fechaCreacion !== 'string' ||
    pedido.fechaCreacion.length !== 24 ||
    !Number.isFinite(Date.parse(pedido.fechaCreacion)) ||
    !importe(pedido.envio) ||
    !importe(pedido.total) ||
    !Array.isArray(pedido.productos) ||
    pedido.productos.length === 0 ||
    pedido.productos.length > 50 ||
    !pedido.productos.every(esLinea)
  ) {
    return false;
  }

  const subtotal = pedido.productos.reduce((suma, linea) => suma + linea.cantidad * linea.precio, 0);
  return (
    new Set(pedido.productos.map(({ id }) => id)).size === pedido.productos.length &&
    Math.round((subtotal + pedido.envio) * 100) === Math.round(pedido.total * 100)
  );
}

export function codificarPedido(pedido: PedidoBluetooth): number[][] {
  if (!esPedido(pedido)) throw new Error('Revisa las cantidades y el total del carrito.');

  const bytes = new TextEncoder().encode(JSON.stringify(pedido));
  if (bytes.length > MAX_BYTES) throw new Error('El pedido es demasiado grande para enviarlo por Bluetooth.');

  const tramas: number[][] = [];
  const capacidad = TAMANO_TRAMA - TAMANO_ENCABEZADO;
  for (let inicio = 0; inicio < bytes.length; inicio += capacidad) {
    const numero = tramas.length;
    const fin = Math.min(inicio + capacidad, bytes.length);
    const ultima = fin === bytes.length ? ULTIMA_TRAMA : 0;
    tramas.push([ultima | (numero >> 8), numero & 0xff, ...bytes.subarray(inicio, fin)]);
  }
  return tramas;
}

interface Recepcion {
  bytes: number[];
  secuencia: number;
  ultimaActividad: number;
}

export type ResultadoTrama = { estado: 'parcial' | 'rechazado' } | { estado: 'recibido'; pedido: PedidoBluetooth };

export class EnsambladorPedidosBluetooth {
  private readonly recepciones = new Map<string, Recepcion>();

  borrar(dispositivo: string): void {
    this.recepciones.delete(dispositivo);
  }

  limpiar(): void {
    this.recepciones.clear();
  }

  agregar(dispositivo: string, trama: number[]): ResultadoTrama {
    const ahora = Date.now();
    for (const [id, recepcion] of this.recepciones) {
      if (ahora - recepcion.ultimaActividad > VIDA_TRAMA_MS) this.borrar(id);
    }

    if (
      trama.length <= TAMANO_ENCABEZADO ||
      trama.length > TAMANO_TRAMA ||
      trama.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)
    ) {
      this.borrar(dispositivo);
      return { estado: 'rechazado' };
    }

    const numero = ((trama[0] & ~ULTIMA_TRAMA) << 8) | trama[1];
    if (numero === 0 && (this.recepciones.has(dispositivo) || this.recepciones.size < MAX_REMITENTES)) {
      this.recepciones.set(dispositivo, { bytes: [], secuencia: 0, ultimaActividad: ahora });
    }

    const recepcion = this.recepciones.get(dispositivo);
    const datos = trama.slice(TAMANO_ENCABEZADO);
    if (!recepcion || recepcion.secuencia !== numero || recepcion.bytes.length + datos.length > MAX_BYTES) {
      this.borrar(dispositivo);
      return { estado: 'rechazado' };
    }

    recepcion.bytes.push(...datos);
    recepcion.secuencia++;
    recepcion.ultimaActividad = ahora;
    if (!(trama[0] & ULTIMA_TRAMA)) return { estado: 'parcial' };

    this.borrar(dispositivo);
    try {
      const texto = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(recepcion.bytes));
      const pedido: unknown = JSON.parse(texto);
      if (esPedido(pedido)) return { estado: 'recibido', pedido };
    } catch {
      // Una trama final ilegible se rechaza sin conservar datos incompletos.
    }
    return { estado: 'rechazado' };
  }
}

export function bytesConfirmacion(id: string): number[] {
  const hexadecimal = id.replaceAll('-', '');
  return [1, ...Array.from({ length: 16 }, (_, i) => Number.parseInt(hexadecimal.slice(i * 2, i * 2 + 2), 16))];
}
