
import { Injectable } from '@angular/core';
import {
  Geolocation as CapacitorGeolocation,
  Position
} from '@capacitor/geolocation';

@Injectable({
  providedIn: 'root'
})
export class GeolocationService {

  async solicitarPermisos(): Promise<boolean> {
    try {
      let permisos = await CapacitorGeolocation.checkPermissions();

      if (
        permisos.location === 'prompt' ||
        permisos.location === 'prompt-with-rationale'
      ) {
        permisos = await CapacitorGeolocation.requestPermissions();
      }

      return permisos.location === 'granted';

    } catch (error) {
      console.error('Error solicitando permisos:', error);
      throw new Error('No fue posible solicitar los permisos de ubicación.');
    }
  }

  async obtenerUbicacion(): Promise<Position> {
    const tienePermiso = await this.solicitarPermisos();

    if (!tienePermiso) {
      throw new Error(
        'Permiso de ubicación denegado. Actívalo desde los ajustes de la aplicación.'
      );
    }

    try {
      return await CapacitorGeolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      });

    } catch (error: any) {
      console.error('Error obteniendo ubicación:', error);

      if (error?.message?.toLowerCase().includes('timeout')) {
        throw new Error(
          'No se pudo obtener la ubicación a tiempo. Comprueba la señal GPS.'
        );
      }

      throw new Error(
        'No se pudo obtener la ubicación. Comprueba que el GPS esté activado.'
      );
    }
  }
}
