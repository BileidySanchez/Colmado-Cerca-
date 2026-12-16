import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Geolocation as CapacitorGeolocation } from '@capacitor/geolocation';
import type { Position, PositionOptions, WatchPositionCallback } from '@capacitor/geolocation';

const OPCIONES_POSICION: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 0,
};

export function mensajeUbicacion(error: unknown): string {
  const codigo = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  switch (codigo) {
    case 1:
    case 'OS-PLUG-GLOC-0003':
    case 'OS-PLUG-GLOC-0008':
      return 'Permiso de ubicación denegado. Actívalo en los ajustes de la aplicación.';
    case 'OS-PLUG-GLOC-0007':
    case 'OS-PLUG-GLOC-0009':
    case 'OS-PLUG-GLOC-0017':
      return 'Activa la ubicación del dispositivo y vuelve a intentarlo.';
    case 3:
    case 'OS-PLUG-GLOC-0010':
      return 'No se pudo obtener la ubicación a tiempo. Comprueba la señal GPS.';
    default:
      return error instanceof Error
        ? error.message
        : 'No se pudo obtener la ubicación. Comprueba la señal GPS y vuelve a intentarlo.';
  }
}

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  async solicitarPermisos(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return true;

    let permisos = await CapacitorGeolocation.checkPermissions();
    if (permisos.location === 'prompt' || permisos.location === 'prompt-with-rationale') {
      permisos = await CapacitorGeolocation.requestPermissions();
    }
    return permisos.location === 'granted' || permisos.coarseLocation === 'granted';
  }

  async obtenerUbicacion(): Promise<Position> {
    await this.comprobarPermiso();
    return CapacitorGeolocation.getCurrentPosition(OPCIONES_POSICION);
  }

  async seguirUbicacion(callback: WatchPositionCallback): Promise<string> {
    await this.comprobarPermiso();
    return CapacitorGeolocation.watchPosition(
      { ...OPCIONES_POSICION, interval: 5_000, minimumUpdateInterval: 2_000 },
      callback,
    );
  }

  detenerSeguimiento(id: string): Promise<void> {
    return CapacitorGeolocation.clearWatch({ id });
  }

  private async comprobarPermiso(): Promise<void> {
    if (!(await this.solicitarPermisos())) {
      throw new Error('Permiso de ubicación denegado. Actívalo en los ajustes de la aplicación.');
    }
  }
}
