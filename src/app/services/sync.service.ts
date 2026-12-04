
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { NetworkService } from './network.service';
import { OfflineService } from './offline.service';

@Injectable({
  providedIn: 'root'
})
export class SyncService {
  private readonly apiUrl = 'http://localhost:3000/pedidos';
  private sincronizando = false;

  constructor(
    private http: HttpClient,
    private networkService: NetworkService,
    private offlineService: OfflineService
  ) {}

  // Inicia la escucha de conexión y sincroniza al recuperar internet.
  iniciarSincronizacion(): void {
    this.networkService.isOnline$.subscribe((conectado) => {
      if (conectado) {
        void this.sincronizarPedidos();
      }
    });
  }

  // Envía los pedidos pendientes al servidor.
  async sincronizarPedidos(): Promise<void> {
    if (this.sincronizando) return;

    this.sincronizando = true;

    try {
      const pedidos = await this.offlineService.obtenerPendientes();

      for (const pedido of pedidos) {
        try {
          await firstValueFrom(
            this.http.post(this.apiUrl, pedido)
          );

          // Eliminar del dispositivo solo después de recibir respuesta exitosa.
          await this.offlineService.eliminarPendiente(pedido.id);

          console.log(`Pedido ${pedido.id} sincronizado correctamente.`);
        } catch (error) {
          console.error(`No se pudo sincronizar el pedido ${pedido.id}:`, error);
        }
      }
    } finally {
      this.sincronizando = false;
    }
  }
}
