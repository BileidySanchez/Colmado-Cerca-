import type { OnDestroy } from '@angular/core';
import { Directive, ElementRef, inject, output } from '@angular/core';

@Directive({
  selector: '[appPulsacionLarga]',
  host: {
    '(pointerdown)': 'iniciar($event)',
    '(pointermove)': 'mover($event)',
    '(pointerup)': 'cancelar()',
    '(pointercancel)': 'cancelar()',
    '(pointerleave)': 'cancelar()',
    '(contextmenu)': 'menuNativo($event)',
  },
})
export class PulsacionLargaDirective implements OnDestroy {
  readonly appPulsacionLarga = output<void>();
  private readonly elemento: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  private temporizador?: ReturnType<typeof setTimeout>;
  private inicio?: { x: number; y: number };
  private activada = false;

  constructor() {
    // En una foto, el clic posterior a una pulsación larga no debe abrir el visor.
    this.elemento.addEventListener('click', this.filtrarClic, true);
  }

  iniciar(evento: PointerEvent): void {
    this.cancelar();
    if (!evento.isPrimary || evento.button !== 0) return;
    this.activada = false;
    if (this.esControl(evento)) return;
    this.inicio = { x: evento.clientX, y: evento.clientY };
    this.temporizador = setTimeout(() => this.abrir(), 550);
  }

  mover(evento: PointerEvent): void {
    if (this.inicio && Math.hypot(evento.clientX - this.inicio.x, evento.clientY - this.inicio.y) > 10) {
      this.cancelar();
    }
  }

  cancelar(): void {
    clearTimeout(this.temporizador);
    this.inicio = undefined;
  }

  menuNativo(evento: MouseEvent): void {
    if (this.esControl(evento)) return;
    evento.preventDefault();
    if (!this.activada) this.abrir();
  }

  ngOnDestroy(): void {
    this.cancelar();
    this.elemento.removeEventListener('click', this.filtrarClic, true);
  }

  private esControl(evento: Event): boolean {
    return evento.target instanceof Element && !!evento.target.closest('button:not([data-foto]), a, input, select');
  }

  private abrir(): void {
    this.cancelar();
    this.activada = true;
    this.appPulsacionLarga.emit();
  }

  private readonly filtrarClic = (evento: MouseEvent): void => {
    if (this.activada && evento.detail > 0) {
      evento.preventDefault();
      evento.stopImmediatePropagation();
      this.activada = false;
    }
  };
}
