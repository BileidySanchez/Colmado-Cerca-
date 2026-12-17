# Sensor Motion: integración y demostración

## Alcance

Implementación local en la rama `aporte/sensor-movimiento`, basada en `main` (3613b4d). Añade la ruta `/motion` y la opción **Sensor Motion** al menú. La carpeta original `Colmado-Cerca` se conserva sin cambios. Este trabajo se publica en una rama separada. No cambia main ni se incorpora automáticamente al proyecto.

## Implementación

- Dependencia `@capacitor/motion` compatible con Capacitor 8.
- Activación explícita mediante botón; solicitud de permiso en los dispositivos que implementan `DeviceMotionEvent.requestPermission`.
- Lectura de `accelerationIncludingGravity`: X lateral, Y longitudinal y Z perpendicular a la pantalla, en m/s². La orientación y el dispositivo determinan los signos.
- Lecturas inexistentes se muestran como un guion, nunca como un cero ficticio. Se informa si no hay datos tras cinco segundos.
- Shake demostrativo: magnitud `sqrt(x² + y² + z²) > 25 m/s²`, con un intervalo mínimo de 1000 ms entre detecciones. Es una heurística ajustable, no una medición calibrada; un movimiento brusco también puede activarla.
- Una sacudida incrementa un contador, sin modificar compras. El contador se puede reiniciar.
- Limpieza del listener al detener, salir de la vista, destruir la página u ocultar el documento. La reactivación es manual.
- Cancelación de solicitudes de inicio pendientes para evitar listeners activos después de salir.

La implementación sigue la [documentación oficial de Motion para Capacitor 8](https://capacitorjs.com/docs/v8/apis/motion). Motion utiliza APIs web; no requiere agregar permisos nativos específicos de Motion al manifiesto.

## Ejecución local

Desde esta carpeta, con Node compatible con las dependencias del repositorio:

```powershell
npm ci
npm start
```

Abrir `http://localhost:4200/motion` o entrar mediante el menú. Una computadora sin acelerómetro puede no producir datos. Para probar desde un teléfono, usar un despliegue HTTPS de desarrollo o la aplicación Android: una dirección HTTP de la red local no es un contexto seguro.

```powershell
npm run build
npx cap sync android
npx cap open android
```

Android Studio y el SDK Android son necesarios para compilar e instalar el APK. El proyecto ya incluye Android; no se agrega una plataforma iOS en esta tarea.

## Guion para presentar resultados

1. Abrir **Sensor Motion** y explicar las unidades y los tres ejes.
2. Pulsar **Activar sensor** y aceptar el permiso si aparece.
3. Dejar el teléfono quieto: la magnitud debe estar cerca de 9,81 m/s² por la gravedad.
4. Inclinarlo sobre cada eje y observar cómo cambian los valores.
5. Sacudir con buen agarre: mostrar el contador y que eventos consecutivos no cuentan más de una vez por segundo.
6. Reiniciar el contador y detener: los valores vuelven a guiones.
7. Salir de la pantalla y volver: el sensor debe permanecer detenido hasta activarlo de nuevo.
8. Mostrar el mensaje de ausencia de datos en un equipo sin sensor.

## Evidencia manual pendiente

No se deben presentar las pruebas simuladas como mediciones físicas. Registrar en un teléfono real: modelo, sistema, navegador/WebView, permisos, lecturas en reposo, respuesta al movimiento y sacudidas. Adjuntar capturas o un video al futuro PR. La validación física y el APK requieren dispositivo/SDK y quedan pendientes si no están disponibles.

## Pruebas automatizadas

`src/app/motion/motion.page.spec.ts` cubre ejes, gravedad en reposo, intervalo de sacudidas, datos nulos, permisos denegados, limpieza al salir, cancelación de permisos pendientes y fallos de inicio. Los eventos son simulados.

```powershell
npm run test:unit -- --include src/app/motion/motion.page.spec.ts
npm run build
npm run lint
```

Consultar `docs/MOTION-VALIDACION.md` para los resultados reales de esta ejecución.

En esta máquina también puedes ejecutar `powershell -ExecutionPolicy Bypass -File .\INICIAR-MOTION.ps1`: utiliza el Node local disponible y abre el servidor en el puerto 4301. Visita `http://localhost:4301/motion`.
