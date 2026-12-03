import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage';


@Injectable({ providedIn: 'root' })
export class OfflineService {
  private readonly almacenamiento = new Storage().create();

  async guardarPendiente(
    productos: { id: number; cantidad: number }[],
    total: number,
  ) {
    const storage = await this.almacenamiento;
    const pedido = {
      id: crypto.randomUUID(),
      productos,
      total,
      estado: 'pendiente',
    };

    await storage.set(`pedido:${pedido.id}`, pedido);
    return pedido;
  }
}