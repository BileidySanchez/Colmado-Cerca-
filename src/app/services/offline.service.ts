
import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage';

export interface PedidoPendiente {
  id: string;
  productos: { id: number; cantidad: number }[];
  total: number;
  estado: 'pendiente';
}

@Injectable({
  providedIn: 'root'
})
export class OfflineService {
  private readonly almacenamiento = new Storage().create();

  // Guarda un pedido en el almacenamiento local.
  async guardarPendiente(
    productos: { id: number; cantidad: number }[],
    total: number,
  ): Promise<PedidoPendiente> {
    const storage = await this.almacenamiento;

    const pedido: PedidoPendiente = {
      id: crypto.randomUUID(),
      productos,
      total,
      estado: 'pendiente',
    };

    await storage.set(`pedido:${pedido.id}`, pedido);

    return pedido;
  }

  // Recupera todos los pedidos pendientes.
  async obtenerPendientes(): Promise<PedidoPendiente[]> {
    const storage = await this.almacenamiento;
    const claves = await storage.keys();

    const pedidos: PedidoPendiente[] = [];

    for (const clave of claves) {
      if (clave.startsWith('pedido:')) {
        const pedido = await storage.get(clave);

        if (pedido) {
          pedidos.push(pedido as PedidoPendiente);
        }
      }
    }

    return pedidos;
  }

  // Elimina un pedido del almacenamiento cuando se sincroniza correctamente.
  async eliminarPendiente(id: string): Promise<void> {
    const storage = await this.almacenamiento;
    await storage.remove(`pedido:${id}`);
  }
}
