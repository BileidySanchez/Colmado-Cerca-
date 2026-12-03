import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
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
  cartOutline,
  homeOutline,
  storefrontOutline
} from 'ionicons/icons';

import { NetworkService } from './services/network.service';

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

  readonly isOnline$ = this.networkService.isOnline$;

  readonly tienda = storefrontOutline;

  readonly enlaces = [
    { titulo: 'Inicio', ruta: '/home', icono: homeOutline },
    { titulo: 'Catálogo', ruta: '/catalogo', icono: basketOutline },
    { titulo: 'Mi carrito', ruta: '/carrito', icono: cartOutline },
  ];

  constructor() {
    void this.networkService.initializeNetworkListener();
  }
}
