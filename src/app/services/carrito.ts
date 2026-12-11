import { Injectable, signal } from '@angular/core';

import catalogo from '../../assets/catalogo.json';

export interface Producto {
  id: number;
  nombre: string;
  precio: number;
  categoria: string;
  unidad: string;
  imagen: string;
  cantidadSeleccionada: number;
  paso: number;
}

export interface ProductoCarrito {
  producto: Producto;
  cantidad: number;
}

const catalogoPorId = new Map(catalogo.map((producto) => [producto.id, producto]));

@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly items = signal<ProductoCarrito[]>([]);

  get carrito(): ProductoCarrito[] {
    return this.items();
  }

  agregar(producto: Producto, cantidad: number): void {
    if (cantidad <= 0) return;
    if (this.cantidadDe(producto.id)) {
      this.cambiarCantidad(producto.id, cantidad);
    } else {
      this.items.update((items) => [...items, { producto, cantidad }]);
    }
  }

  agregarPedidoBluetooth(lineas: { id: number; unidad: string; cantidad: number }[]): boolean {
    const productosRecibidos: ProductoCarrito[] = [];
    for (const { id, unidad, cantidad } of lineas) {
      const ficha = catalogoPorId.get(id);
      if (!ficha || ficha.unidad !== unidad) return false;
      productosRecibidos.push({ producto: { ...ficha, cantidadSeleccionada: ficha.paso }, cantidad });
    }

    this.items.update((items) => {
      const porId = new Map(items.map((item) => [item.producto.id, item]));
      for (const item of productosRecibidos) {
        const id = item.producto.id;
        const anterior = porId.get(id);
        porId.set(id, anterior ? { ...anterior, cantidad: anterior.cantidad + item.cantidad } : item);
      }
      return [...porId.values()];
    });
    return true;
  }

  quitar(id: number): void {
    this.items.update((items) => items.filter((item) => item.producto.id !== id));
  }

  cambiarCantidad(id: number, cambio: number): void {
    this.items.update((items) =>
      items
        .map((item) => (item.producto.id === id ? { ...item, cantidad: item.cantidad + cambio } : item))
        .filter((item) => item.cantidad > 0),
    );
  }

  actualizarProductos(productos: Producto[]): void {
    const porId = new Map(productos.map((producto) => [producto.id, producto]));
    this.items.update((items) =>
      items.map((item) => ({ ...item, producto: porId.get(item.producto.id) ?? item.producto })),
    );
  }

  cantidadDe(id: number): number {
    return this.carrito.find((item) => item.producto.id === id)?.cantidad ?? 0;
  }

  get totalProductos(): number {
    return this.carrito.reduce((total, item) => total + item.cantidad, 0);
  }

  get totalCarrito(): number {
    return this.carrito.reduce((total, item) => total + item.producto.precio * item.cantidad, 0);
  }

  vaciar(): void {
    this.items.set([]);
  }
}
