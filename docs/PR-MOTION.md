# Borrador de pull request — Sensor Motion

## Cambio

Añade una pantalla de acelerómetro accesible desde el menú, con activación por el usuario, valores X/Y/Z en m/s² y contador demostrativo de sacudidas. Maneja permisos, ausencia de datos y limpieza al abandonar la pantalla.

## Revisión

- Dependencia de Motion compatible con Capacitor 8.
- Pruebas de lecturas, permisos, sacudidas y ciclo de vida.
- Guion de demostración y limitaciones en `docs/MOTION.md`.
- Resultados automatizados en `docs/MOTION-VALIDACION.md`.
- Pendiente la evidencia en un dispositivo físico; no se afirma validación nativa ni calibración del sensor.

Este archivo contiene el texto propuesto para un futuro PR. Subir esta rama no modifica main.
