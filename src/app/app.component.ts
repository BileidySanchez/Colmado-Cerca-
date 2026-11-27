import { Component } from '@angular/core';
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
import { basketOutline, cartOutline, homeOutline, storefrontOutline } from 'ionicons/icons';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrl: 'app.component.scss',
  imports: [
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
  readonly tienda = storefrontOutline;
  readonly enlaces = [
    { titulo: 'Inicio', ruta: '/home', icono: homeOutline },
    { titulo: 'Catálogo', ruta: '/catalogo', icono: basketOutline },
    { titulo: 'Mi carrito', ruta: '/carrito', icono: cartOutline },
  ];
}
