import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'catalogo',
    loadComponent: () => import('./catalogo/catalogo.page').then((m) => m.CatalogoPage),
  },
  {
    path: 'carrito',
    loadComponent: () => import('./carrito/carrito.page').then((m) => m.CarritoPage),
  },
  {
    path: 'recibir-pedidos',
    loadComponent: () => import('./recibir-pedidos/recibir-pedidos.page').then((m) => m.RecibirPedidosPage),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];
