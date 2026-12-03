import { Injectable } from '@angular/core';
import { Network } from '@capacitor/network';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class NetworkService {
  private onlineSubject = new BehaviorSubject<boolean>(true);

  isOnline$ = this.onlineSubject.asObservable();

  async initializeNetworkListener(): Promise<void> {
    // Obtener el estado inicial de la conexión
    const status = await Network.getStatus();
    this.onlineSubject.next(status.connected);

    // Escuchar los cambios de conexión
    await Network.addListener('networkStatusChange', (status) => {
      this.onlineSubject.next(status.connected);
    });
  }
}
