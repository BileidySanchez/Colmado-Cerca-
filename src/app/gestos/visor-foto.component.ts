import { Component, input, output, signal } from '@angular/core';

import type { Producto } from '../services/carrito';

@Component({
  selector: 'app-visor-foto',
  templateUrl: './visor-foto.component.html',
  styleUrl: './visor-foto.component.scss',
})
export class VisorFotoComponent {
  readonly producto = input.required<Producto>();
  readonly cerrar = output<void>();
  readonly escala = signal(1);
  readonly origen = signal('50% 50%');
  private readonly dedos = new Map<number, { x: number; y: number }>();
  private distanciaInicial = 0;
  private escalaInicial = 1;

  apoyar(evento: PointerEvent): void {
    if (evento.pointerType === 'mouse' || this.dedos.size >= 2) return;
    const marco = evento.currentTarget as HTMLElement;
    marco.setPointerCapture(evento.pointerId);
    this.dedos.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (this.dedos.size === 2) {
      this.distanciaInicial = this.distancia();
      this.escalaInicial = this.escala();
      if (this.escalaInicial === 1) {
        const [a, b] = [...this.dedos.values()];
        const rect = marco.getBoundingClientRect();
        const centroX = ((a.x + b.x) / 2 - rect.left) / rect.width;
        const centroY = ((a.y + b.y) / 2 - rect.top) / rect.height;
        this.origen.set(`${centroX * 100}% ${centroY * 100}%`);
      }
    }
  }

  mover(evento: PointerEvent): void {
    if (!this.dedos.has(evento.pointerId)) return;
    this.dedos.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (this.dedos.size === 2 && this.distanciaInicial > 0) {
      this.ajustar((this.escalaInicial * this.distancia()) / this.distanciaInicial);
    }
  }

  levantar(evento: PointerEvent): void {
    if (this.dedos.delete(evento.pointerId)) this.distanciaInicial = 0;
  }

  ajustar(valor: number): void {
    this.escala.set(Math.max(1, Math.min(3, valor)));
    if (this.escala() === 1) this.origen.set('50% 50%');
  }

  porcentaje(): number {
    return Math.round(this.escala() * 100);
  }

  private distancia(): number {
    const [a, b] = [...this.dedos.values()];
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
}
