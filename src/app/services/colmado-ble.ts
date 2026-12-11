import { InjectionToken } from '@angular/core';
import { registerPlugin } from '@capacitor/core';

interface CompatibilidadBluetooth {
  apiAndroid: number;
  soportaBle: boolean;
  permisoAnunciar: boolean;
}

interface ColmadoBlePlugin {
  consultarCompatibilidad(): Promise<CompatibilidadBluetooth>;
}

const pluginAndroid = registerPlugin<ColmadoBlePlugin>('ColmadoBle');

export const COLMADO_BLE = new InjectionToken<ColmadoBlePlugin>('ColmadoBle', {
  providedIn: 'root',
  factory: () => ({ consultarCompatibilidad: () => pluginAndroid.consultarCompatibilidad() }),
});
