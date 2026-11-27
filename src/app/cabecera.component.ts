import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonButtons, IonHeader, IonIcon, IonMenuButton, IonTitle, IonToolbar } from '@ionic/angular';
import { cartOutline } from 'ionicons/icons';

@Component({
  selector: 'app-cabecera',
  imports: [RouterLink, IonButton, IonButtons, IonHeader, IonIcon, IonMenuButton, IonTitle, IonToolbar],
  template: ` <ion-header class="ion-no-border">
    <ion-toolbar>
      <ion-buttons slot="start">
        <ion-menu-button menu="principal" aria-label="Abrir menú principal"></ion-menu-button>
      </ion-buttons>
      <ion-title>Colmado Cerca</ion-title>
      @if (mostrarCarrito()) {
        <ion-buttons slot="end">
          <ion-button routerLink="/carrito" aria-label="Abrir mi carrito">
            <ion-icon slot="icon-only" [icon]="carrito" aria-hidden="true"></ion-icon>
          </ion-button>
        </ion-buttons>
      }
    </ion-toolbar>
  </ion-header>`,
  styles: `
    :host {
      display: block;
      flex: none;
    }
    ion-toolbar {
      --background: #174a38;
      --color: white;
      --min-height: 54px;
    }
    ion-title {
      font-weight: 700;
      font-size: 18px;
    }
    ion-menu-button,
    ion-button {
      --color: white;
    }
  `,
})
export class CabeceraComponent {
  readonly mostrarCarrito = input(false);
  readonly carrito = cartOutline;
}
