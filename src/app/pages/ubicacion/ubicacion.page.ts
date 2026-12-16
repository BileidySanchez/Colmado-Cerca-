import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal, viewChild } from '@angular/core';
import type { ElementRef, OnDestroy } from '@angular/core';
import type { Position } from '@capacitor/geolocation';
import { IonButton, IonContent } from '@ionic/angular';
import { circle, circleMarker, latLng, map, tileLayer } from 'leaflet';
import type { CircleMarker, Map as LeafletMap } from 'leaflet';

import { CabeceraComponent } from '../../cabecera.component';
import { GeolocationService, mensajeUbicacion } from '../../services/geolocation';

import { distanciaHaversine, evaluarZona, ZONA_GEOGRAFICA } from './geofencing';
import type { EstadoConfirmado, EstadoZona } from './geofencing';

const TEXTO_ZONA: Record<EstadoZona, string> = {
  dentro: 'Dentro de la zona',
  fuera: 'Fuera de la zona',
  impreciso: 'Precisión insuficiente para confirmar el límite',
};

@Component({
  selector: 'app-ubicacion',
  templateUrl: './ubicacion.page.html',
  styleUrl: './ubicacion.page.scss',
  imports: [CabeceraComponent, DatePipe, DecimalPipe, IonButton, IonContent],
})
export class UbicacionPage implements OnDestroy {
  private readonly geolocation = inject(GeolocationService);
  private readonly contenedorMapa = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private mapa?: LeafletMap;
  private marcador?: CircleMarker;
  private vigilancia?: string;
  private solicitud = 0;
  private estadoConfirmado?: EstadoConfirmado;

  readonly zona = ZONA_GEOGRAFICA;
  readonly textosZona = TEXTO_ZONA;
  readonly posicion = signal<Position | null>(null);
  readonly zonaActual = signal<{ estado: EstadoZona; distancia: number } | null>(null);
  readonly evento = signal('');
  readonly seguimiento = signal<'detenido' | 'iniciando' | 'activo'>('detenido');
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly errorMapa = signal(false);

  ionViewDidEnter(): void {
    this.mapa ??= this.crearMapa();
    this.mapa.invalidateSize();
    const posicion = this.posicion();
    if (posicion && !this.marcador) {
      this.actualizarMarcador(posicion.coords.latitude, posicion.coords.longitude);
    }
  }

  ionViewWillLeave(): void {
    void this.detenerRastreo();
  }

  ngOnDestroy(): void {
    void this.detenerRastreo();
    this.mapa?.remove();
  }

  async obtenerUbicacion(): Promise<void> {
    if (this.cargando() || this.seguimiento() !== 'detenido') return;

    const solicitud = ++this.solicitud;
    this.cargando.set(true);
    this.error.set('');
    this.evento.set('');
    try {
      const posicion = await this.geolocation.obtenerUbicacion();
      if (solicitud === this.solicitud) this.registrarPosicion(posicion, false);
    } catch (error) {
      if (solicitud === this.solicitud) this.error.set(mensajeUbicacion(error));
    } finally {
      if (solicitud === this.solicitud) this.cargando.set(false);
    }
  }

  async iniciarRastreo(): Promise<void> {
    if (this.cargando() || this.seguimiento() !== 'detenido') return;

    const solicitud = ++this.solicitud;
    this.seguimiento.set('iniciando');
    this.error.set('');
    this.evento.set('');
    this.estadoConfirmado = undefined;
    try {
      const id = await this.geolocation.seguirUbicacion((posicion, error) => {
        if (solicitud !== this.solicitud) return;
        if (posicion) this.registrarPosicion(posicion, true);
        else if (error) this.error.set(mensajeUbicacion(error));
      });

      if (solicitud !== this.solicitud) {
        await this.geolocation.detenerSeguimiento(id);
        return;
      }
      this.vigilancia = id;
      this.seguimiento.set('activo');
    } catch (error) {
      if (solicitud !== this.solicitud) return;
      this.seguimiento.set('detenido');
      this.error.set(mensajeUbicacion(error));
    }
  }

  async detenerRastreo(): Promise<void> {
    const solicitud = ++this.solicitud;
    const id = this.vigilancia;
    this.vigilancia = undefined;
    this.cargando.set(false);
    this.seguimiento.set('detenido');
    if (id === undefined) return;

    try {
      await this.geolocation.detenerSeguimiento(id);
    } catch {
      if (solicitud === this.solicitud) this.error.set('Android no confirmó que se detuvo el rastreo.');
    }
  }

  private registrarPosicion(posicion: Position, vigilarZona: boolean): void {
    const anterior = this.posicion();
    if (anterior && posicion.timestamp < anterior.timestamp) return;

    const { latitude, longitude, accuracy } = posicion.coords;
    const distancia = distanciaHaversine(this.zona.centro, posicion.coords);
    const estado = evaluarZona(distancia, accuracy, this.zona.radio);
    if (vigilarZona && estado !== 'impreciso') {
      if (this.estadoConfirmado && estado !== this.estadoConfirmado) {
        this.evento.set(estado === 'dentro' ? 'Entraste en la zona.' : 'Saliste de la zona.');
      }
      this.estadoConfirmado = estado;
    }

    this.error.set('');
    this.posicion.set(posicion);
    this.zonaActual.set({ estado, distancia });
    this.actualizarMarcador(latitude, longitude);
  }

  private crearMapa(): LeafletMap {
    const centro = latLng(this.zona.centro.latitude, this.zona.centro.longitude);
    const mapa = map(this.contenedorMapa().nativeElement, { maxZoom: 19 }).setView(centro, 15);
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on('tileerror', () => this.errorMapa.set(true))
      .on('tileload', () => this.errorMapa.set(false))
      .addTo(mapa);
    circle(centro, {
      radius: this.zona.radio,
      color: '#176a52',
      fillColor: '#36ab81',
      fillOpacity: 0.18,
      weight: 3,
    })
      .bindTooltip(`${this.zona.nombre} · ${this.zona.radio} m`)
      .addTo(mapa);
    return mapa;
  }

  private actualizarMarcador(latitude: number, longitude: number): void {
    if (!this.mapa) return;

    const punto = latLng(latitude, longitude);
    if (this.marcador) {
      this.marcador.setLatLng(punto);
      this.mapa.panInside(punto, { padding: [24, 24], animate: false });
      return;
    }

    this.marcador = circleMarker(punto, {
      radius: 9,
      color: '#fff',
      fillColor: '#0759b0',
      fillOpacity: 1,
      weight: 3,
    })
      .bindTooltip('Tu ubicación')
      .addTo(this.mapa);
    this.mapa.setView(punto, 16, { animate: false });
  }
}
