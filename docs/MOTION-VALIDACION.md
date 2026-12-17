# Resultados de validación — Motion

Fecha: 16 de diciembre de 2026 (America/Santo_Domingo).
Base: `3613b4d`, rama local `aporte/sensor-movimiento`.
Entorno: Windows, Node 26.13.1, @capacitor/motion 8.0.1.

| Comprobación | Resultado |
| --- | --- |
| Instalación de dependencias | Correcta; lockfile actualizado, Motion 8.0.1 fijado |
| Compilación de producción final | Correcta |
| Suite unitaria completa | 14 pruebas aprobadas en 7 archivos; 7 pruebas nuevas de Motion |
| E2E Motion en Chromium con perfil Pixel 7 | 1 prueba aprobada con eventos sintéticos |
| ESLint de Motion y sus pruebas/configuración | Correcto |
| TypeScript de E2E | Correcto |
| Prettier de archivos nuevos TS/HTML | Correcto |
| `git diff --check` | Correcto |
| `cap sync android` tras compilación final | Correcto |
| Lint general | 21 errores previos en app.component, carrito, ubicación, Bluetooth, geolocalización y sincronización |
| Teléfono físico / APK | Pendiente; no se encontró SDK Android en su ubicación habitual |

La compilación conserva advertencias previas de Browserslist, presupuestos SCSS de catálogo/carrito y CommonJS de localforage. El navegador también informa que falta registrar el icono `cloud-done-outline` del indicador de conexión existente.

La sincronización de Capacitor actualizó dos archivos Gradle generados para incluir la geolocalización ya declarada en main. Ese ajuste de GPS se dejó fuera de esta rama para publicar solo lo solicitado. Motion es web y no añade un módulo Gradle nativo.

## Evidencia de interfaz

![Motion con valores simulados y una sacudida](evidencias/motion-simulado.png)

La captura se inspeccionó visualmente. Proviene de Chromium con eventos sintéticos, no de un acelerómetro físico. Comprueba la presentación de ejes y el contador; no demuestra calibración ni permisos en un teléfono.

## Reproducir la prueba de interfaz

```powershell
npx playwright install chromium
npx playwright test --config playwright.motion.config.ts
```

La configuración usa un servidor propio en el puerto 4301 y no reutiliza otra aplicación local. El servidor temporal se cierra al terminar.

## Pendiente antes del PR

- Validar en teléfono físico siguiendo `MOTION.md` y adjuntar evidencia real.
- Revisar los 21 errores previos del lint general con el equipo.
- Revisar esta rama antes de abrir o aprobar un pull request. Main permanece sin cambios.
