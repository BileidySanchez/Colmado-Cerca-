
import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonApp,
  IonContent,
  IonIcon,
  IonItem,
  IonList,
  IonMenu,
  IonMenuToggle,
  IonRouterOutlet,
  IonSplitPane,
} from '@ionic/angular';
import {
  basketOutline,
  bluetoothOutline,
  cartOutline,
  homeOutline,
  storefrontOutline
} from 'ionicons/icons';

import { NetworkService } from './services/network.service';
import { SyncService } from './services/sync.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrl: 'app.component.scss',
  imports: [
    AsyncPipe,
    RouterLink,
    RouterLinkActive,
    IonApp,
    IonContent,
    IonIcon,
    IonItem,
    IonList,
    IonMenu,
    IonMenuToggle,
    IonRouterOutlet,
    IonSplitPane,
  ],
})
export class AppComponent {
  private readonly networkService = inject(NetworkService);
  private readonly syncService = inject(SyncService);

  readonly isOnline$ = this.networkService.isOnline$;

  readonly tienda = storefrontOutline;

  readonly enlaces = [
    { titulo: 'Inicio', ruta: '/home', icono: homeOutline },
    { titulo: 'Catálogo', ruta: '/catalogo', icono: basketOutline },
    { titulo: 'Mi carrito', ruta: '/carrito', icono: cartOutline },
    { titulo: 'Recibir pedidos', ruta: '/recibir-pedidos', icono: bluetoothOutline },
  ];

  constructor() {
    void this.inicializarServicios();
  }

  // Primero detecta la conexión y después activa la sincronización.
  private async inicializarServicios(): Promise<void> {
    await this.networkService.initializeNetworkListener();
    this.syncService.iniciarSincronizacion();
  }
}
