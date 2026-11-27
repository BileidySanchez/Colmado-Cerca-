import { HttpClient } from '@angular/common/http';
import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ActionSheetController,
  IonContent,
  IonIcon,
  IonModal,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/angular';
import type { RefresherCustomEvent } from '@ionic/angular';
import {
  addCircleOutline,
  arrowDownOutline,
  ellipsisHorizontal,
  expandOutline,
  imageOutline,
  refreshOutline,
} from 'ionicons/icons';
import { firstValueFrom } from 'rxjs';

import { CabeceraComponent } from '../cabecera.component';
import { PulsacionLargaDirective } from '../gestos/pulsacion-larga.directive';
import { VisorFotoComponent } from '../gestos/visor-foto.component';
import { CarritoService } from '../services/carrito';
import type { Producto } from '../services/carrito';

type FichaCatalogo = Omit<Producto, 'cantidadSeleccionada'>;

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.page.html',
  styleUrls: ['./catalogo.page.scss'],
  imports: [
    FormsModule,
    RouterLink,
    IonContent,
    IonIcon,
    IonModal,
    IonRefresher,
    IonRefresherContent,
    CabeceraComponent,
    PulsacionLargaDirective,
    VisorFotoComponent,
  ],
})
export class CatalogoPage implements OnInit {
  readonly carritoService = inject(CarritoService);
  private readonly http = inject(HttpClient);
  private readonly hoja = inject(ActionSheetController);
  private cargaActual?: Promise<void>;
  private opcionesAbiertas = false;

  readonly iconos = {
    actualizar: refreshOutline,
    bajar: arrowDownOutline,
    opciones: ellipsisHorizontal,
    ampliar: expandOutline,
  };
  readonly busqueda = signal('');
  readonly categoria = signal('Todos');
  readonly categorias = ['Todos', 'Alimentos', 'Bebidas'];
  readonly productos = signal<Producto[]>([]);
  readonly cargando = signal(true);
  readonly aviso = signal('');
  readonly errorCarga = signal(false);
  readonly foto = signal<Producto | null>(null);
  readonly productosFiltrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.productos().filter(
      (producto) =>
        producto.nombre.toLowerCase().includes(texto) &&
        (this.categoria() === 'Todos' || producto.categoria === this.categoria()),
    );
  });

  ngOnInit(): void {
    void this.recargar();
  }

  async recargar(evento?: RefresherCustomEvent, manual = false): Promise<void> {
    try {
      this.cargaActual ??= this.leerCatalogo().finally(() => {
        this.cargaActual = undefined;
      });
      await this.cargaActual;
      if ((evento || manual) && !this.errorCarga()) this.aviso.set('Catálogo actualizado.');
    } finally {
      evento?.detail.complete();
    }
  }

  private async leerCatalogo(): Promise<void> {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.aviso.set('');
    try {
      const datos = await firstValueFrom(this.http.get<FichaCatalogo[]>('assets/catalogo.json', { cache: 'no-store' }));
      const anteriores = new Map(this.productos().map((p) => [p.id, p.cantidadSeleccionada]));
      const productos = datos.map((p) => ({ ...p, cantidadSeleccionada: anteriores.get(p.id) ?? p.paso }));
      this.productos.set(productos);
      this.carritoService.actualizarProductos(productos);
    } catch {
      this.errorCarga.set(true);
      this.aviso.set('No se pudo actualizar el catálogo. Toca Actualizar para reintentar.');
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarCantidad(producto: Producto, cambio: number): void {
    producto.cantidadSeleccionada = Math.max(0, producto.cantidadSeleccionada + cambio);
  }

  agregarAlCarrito(producto: Producto): void {
    this.carritoService.agregar(producto, producto.cantidadSeleccionada);
    producto.cantidadSeleccionada = producto.paso;
  }

  async abrirOpciones(producto: Producto): Promise<void> {
    if (this.opcionesAbiertas) return;
    this.opcionesAbiertas = true;
    try {
      const menu = await this.hoja.create({
        header: producto.nombre,
        buttons: [
          { text: 'Agregar una unidad al carrito', icon: addCircleOutline, role: 'agregar' },
          { text: 'Ampliar imagen', icon: imageOutline, role: 'foto' },
          { text: 'Cancelar', role: 'cancel' },
        ],
      });
      await menu.present();
      const { role } = await menu.onDidDismiss();
      if (role === 'agregar') this.carritoService.agregar(producto, producto.paso);
      if (role === 'foto') this.foto.set(producto);
    } finally {
      this.opcionesAbiertas = false;
    }
  }
}
