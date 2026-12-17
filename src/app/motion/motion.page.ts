import { DecimalPipe } from '@angular/common';
import { Component, HostListener, InjectionToken, inject, signal } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Motion } from '@capacitor/motion';
import type { AccelListenerEvent, MotionPlugin } from '@capacitor/motion';
import { IonContent } from '@ionic/angular';

import { CabeceraComponent } from '../cabecera.component';

export const MOTION_SENSOR = new InjectionToken<MotionPlugin>('Motion', { providedIn: 'root', factory: () => Motion });

@Component({
  selector: 'app-motion',
  imports: [CabeceraComponent, IonContent, DecimalPipe],
  templateUrl: './motion.page.html',
  styleUrl: './motion.page.scss',
})
export class MotionPage implements OnDestroy {
  private readonly sensor = inject(MOTION_SENSOR);
  readonly activo = signal(false);
  readonly iniciando = signal(false);
  readonly estado = signal('Sensor detenido.');
  readonly lectura = signal<{ x: number; y: number; z: number } | null>(null);
  readonly sacudidas = signal(0);
  private listener?: PluginListenerHandle;
  private sesion = 0;
  private ultimaSacudida = -Infinity;
  private espera?: ReturnType<typeof setTimeout>;

  async iniciar(): Promise<void> {
    if (this.activo() || this.iniciando()) return;
    const sesion = ++this.sesion;
    this.iniciando.set(true);
    this.lectura.set(null);
    try {
      if (!window.isSecureContext) throw new Error('Abre la aplicación mediante HTTPS o localhost.');
      if (typeof DeviceMotionEvent === 'undefined')
        throw new Error('Este dispositivo no ofrece acceso al sensor de movimiento.');
      const api = DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (api.requestPermission && (await api.requestPermission()) !== 'granted') {
        throw new Error('Permiso de movimiento denegado. Revisa los permisos del navegador.');
      }
      if (sesion !== this.sesion) return;
      this.activo.set(true);
      this.ultimaSacudida = -Infinity;
      this.estado.set('Esperando datos del acelerómetro…');
      const listener = await this.sensor.addListener('accel', (evento) => {
        if (sesion === this.sesion && this.activo()) this.recibir(evento);
      });
      if (sesion !== this.sesion) {
        await listener.remove();
        return;
      }
      this.listener = listener;
      this.espera = setTimeout(() => {
        if (!this.lectura()) this.estado.set('Sin datos. Comprueba el sensor y los permisos, o prueba en un teléfono.');
      }, 5000);
    } catch (error: unknown) {
      if (sesion === this.sesion) {
        this.activo.set(false);
        this.estado.set(error instanceof Error ? error.message : 'No se pudo iniciar el sensor.');
      }
    } finally {
      if (sesion === this.sesion) this.iniciando.set(false);
    }
  }

  private recibir(evento: AccelListenerEvent): void {
    const valor = evento.accelerationIncludingGravity;
    if (!valor || ![valor.x, valor.y, valor.z].every((n) => typeof n === 'number' && Number.isFinite(n))) return;
    this.lectura.set({ x: valor.x, y: valor.y, z: valor.z });
    this.estado.set('Recibiendo datos del acelerómetro.');
    clearTimeout(this.espera);
    // La magnitud evita depender de la orientación. Incluye gravedad (~9,81 en reposo).
    const magnitud = Math.hypot(valor.x, valor.y, valor.z);
    const ahora = performance.now();
    if (magnitud > 25 && ahora - this.ultimaSacudida >= 1000) {
      this.ultimaSacudida = ahora;
      this.sacudidas.update((cantidad) => cantidad + 1);
    }
  }

  async detener(): Promise<void> {
    ++this.sesion;
    clearTimeout(this.espera);
    this.activo.set(false);
    this.iniciando.set(false);
    this.lectura.set(null);
    this.estado.set('Sensor detenido.');
    const listener = this.listener;
    this.listener = undefined;
    try {
      await listener?.remove();
    } catch {
      this.estado.set('Lectura detenida; no se pudo liberar el listener. Recarga la aplicación.');
    }
  }

  @HostListener('document:visibilitychange')
  alCambiarVisibilidad(): void {
    if (document.hidden) void this.detener();
  }

  ionViewWillLeave(): void {
    void this.detener();
  }

  ngOnDestroy(): void {
    void this.detener();
  }
}
