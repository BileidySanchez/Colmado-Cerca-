import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import type { RefresherCustomEvent } from '@ionic/angular';

import { CatalogoPage } from './catalogo.page';

const arroz = {
  id: 1,
  nombre: 'Arroz selecto',
  categoria: 'Alimentos',
  precio: 45,
  unidad: 'lb',
  paso: 1,
  imagen: 'assets/productos/arroz.webp',
};

describe('CatalogoPage', () => {
  function iniciar() {
    TestBed.configureTestingModule({
      imports: [CatalogoPage],
      providers: [provideRouter([]), provideIonicAngular(), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CatalogoPage);
    return { pagina: fixture.componentInstance, http: TestBed.inject(HttpTestingController) };
  }

  it('actualiza precios sin perder la búsqueda ni las cantidades', async () => {
    const { pagina, http } = iniciar();
    let carga = pagina.recargar();
    http.expectOne('assets/catalogo.json').flush([arroz]);
    await carga;
    pagina.busqueda.set('arroz');
    pagina.agregarAlCarrito(pagina.productos()[0]);
    pagina.cambiarCantidad(pagina.productos()[0], 2);

    carga = pagina.recargar();
    http.expectOne('assets/catalogo.json').flush([{ ...arroz, precio: 50 }]);
    await carga;
    expect(pagina.productosFiltrados()[0].cantidadSeleccionada).toBe(3);
    expect(pagina.busqueda()).toBe('arroz');
    expect(pagina.carritoService.totalProductos).toBe(1);
    expect(pagina.carritoService.totalCarrito).toBe(50);
    http.verify();
  });

  it('conserva los productos y cierra el refresco aunque falle la lectura', async () => {
    const { pagina, http } = iniciar();
    let carga = pagina.recargar();
    http.expectOne('assets/catalogo.json').flush([arroz]);
    await carga;

    const complete = vi.fn();
    carga = pagina.recargar({ detail: { complete } } as unknown as RefresherCustomEvent);
    http.expectOne('assets/catalogo.json').flush('', { status: 503, statusText: 'Sin conexión' });
    await carga;
    expect(pagina.productos()[0].nombre).toBe(arroz.nombre);
    expect(pagina.errorCarga()).toBe(true);
    expect(complete).toHaveBeenCalledOnce();
    http.verify();
  });
});
