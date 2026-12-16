
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButton,
  IonCard,
  IonCardContent,
  IonSpinner
} from '@ionic/angular';

import { GeolocationService } from '../../services/geolocation';

@Component({
  selector: 'app-ubicacion',
  templateUrl: './ubicacion.page.html',
  styleUrls: ['./ubicacion.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButton,
    IonCard,
    IonCardContent,
    IonSpinner
  ],
})
export class UbicacionPage {

  latitud: number | null = null;
  longitud: number | null = null;
  precision: number | null = null;

  cargando = false;
  estado = 'Sin consultar';
  error = '';

  constructor(
    private geolocationService: GeolocationService
  ) {}

  async obtenerUbicacion(): Promise<void> {
    this.cargando = true;
    this.error = '';
    this.estado = 'Obteniendo ubicación...';

    try {
      const posicion = await this.geolocationService.obtenerUbicacion();

      this.latitud = posicion.coords.latitude;
      this.longitud = posicion.coords.longitude;
      this.precision = posicion.coords.accuracy;

      this.estado = 'Ubicación disponible';

    } catch (error: unknown) {
      this.estado = 'No disponible';

      this.error = error instanceof Error
        ? error.message
        : 'Ocurrió un error al obtener la ubicación.';

    } finally {
      this.cargando = false;
    }
  }
}
