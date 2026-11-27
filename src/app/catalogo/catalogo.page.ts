
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular';
import { Router } from '@angular/router';

import {
  CarritoService,
  Producto
} from '../services/carrito';

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.page.html',
  styleUrls: ['./catalogo.page.scss'],
  standalone: true,
  imports: [
    FormsModule,
    IonContent
  ],
})
export class CatalogoPage {

  constructor(
    public carritoService: CarritoService,
    private router: Router
  ) {}

  busqueda = '';
  categoria = 'Todos';

  productos: Producto[] = [
    {
      id: 1,
      nombre: 'Arroz selecto',
      precio: 45,
      categoria: 'Alimentos',
      unidad: 'lb',
      cantidadSeleccionada: 1,
      paso: 1
    },
    {
      id: 2,
      nombre: 'Leche entera',
      precio: 80,
      categoria: 'Bebidas',
      unidad: 'litro',
      cantidadSeleccionada: 1,
      paso: 1
    },
    {
      id: 3,
      nombre: 'Habichuelas rojas',
      precio: 65,
      categoria: 'Alimentos',
      unidad: 'lb',
      cantidadSeleccionada: 1,
      paso: 1
    },
    {
      id: 4,
      nombre: 'Jugo de naranja',
      precio: 95,
      categoria: 'Bebidas',
      unidad: 'litro',
      cantidadSeleccionada: 1,
      paso: 1
    },
    {
      id: 5,
      nombre: 'Huevos',
      precio: 10,
      categoria: 'Alimentos',
      unidad: 'unidad',
      cantidadSeleccionada: 1,
      paso: 1
    },
    {
      id: 6,
      nombre: 'Azúcar crema',
      precio: 38,
      categoria: 'Alimentos',
      unidad: 'lb',
      cantidadSeleccionada: 1,
      paso: 1
    }
  ];

  productosFiltrados = [...this.productos];

  filtrarProductos(): void {
    this.productosFiltrados = this.productos.filter(producto => {

      const coincideNombre = producto.nombre
        .toLowerCase()
        .includes(this.busqueda.toLowerCase());

      const coincideCategoria =
        this.categoria === 'Todos' ||
        producto.categoria === this.categoria;

      return coincideNombre && coincideCategoria;
    });
  }

  cambiarCantidad(producto: Producto, cambio: number): void {
    const nuevaCantidad =
      producto.cantidadSeleccionada + cambio;

    if (nuevaCantidad >= 0) {
      producto.cantidadSeleccionada = nuevaCantidad;
    }
  }

  agregarAlCarrito(producto: Producto): void {
    this.carritoService.agregar(
      producto,
      producto.cantidadSeleccionada
    );

    producto.cantidadSeleccionada = 1;
  }

  quitarDelCarrito(producto: Producto): void {
    this.carritoService.quitar(producto.id);
  }

  cantidadEnCarrito(producto: Producto): number {
    return this.carritoService.cantidadDe(producto.id);
  }

  get totalProductos(): number {
    return this.carritoService.totalProductos;
  }

  get totalCarrito(): number {
    return this.carritoService.totalCarrito;
  }

  // Ir al carrito
  irAlCarrito(): void {
    this.router.navigateByUrl('/carrito');
  }

  // Regresar al login
  irAlLogin(): void {
    this.router.navigateByUrl('/home');
  }

}
