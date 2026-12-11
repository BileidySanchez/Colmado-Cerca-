import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent } from '@ionic/angular';

import { CabeceraComponent } from '../cabecera.component';
import { BluetoothService } from '../services/bluetooth.service';

@Component({
  selector: 'app-recibir-pedidos',
  imports: [CabeceraComponent, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, RouterLink],
  templateUrl: './recibir-pedidos.page.html',
  styleUrl: './recibir-pedidos.page.scss',
})
export class RecibirPedidosPage {
  private readonly bluetooth = inject(BluetoothService);
  private visible = false;
  readonly receptorActivo = this.bluetooth.receptorActivo;
  readonly pedidos = this.bluetooth.pedidosRecibidos;
  readonly avisoCarrito = this.bluetooth.avisoCarrito;
  readonly ocupado = signal(false);
  readonly aviso = signal('');

  ionViewWillEnter(): void {
    this.visible = true;
  }

  ionViewWillLeave(): void {
    this.visible = false;
    void this.bluetooth.detenerReceptor();
  }

  async cambiarRecepcion(): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.aviso.set('');

    try {
      if (this.receptorActivo()) {
        await this.bluetooth.detenerReceptor();
      } else {
        await this.bluetooth.activarReceptor();
        if (!this.visible) await this.bluetooth.detenerReceptor();
      }
    } catch (error) {
      this.aviso.set(error instanceof Error ? error.message : String(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}
