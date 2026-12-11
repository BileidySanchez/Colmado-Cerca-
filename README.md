# Colmado Cerca

Aplicación de Ionic y Angular para consultar seis productos de colmado, elegir cantidades y gestionar un carrito en pesos dominicanos. La rama `gestos-y-menu` añade interacción táctil y navegación para móvil y tableta al [repositorio de origen](https://github.com/BileidySanchez/Colmado-Cerca-).

## Abrir la aplicación en Windows

1. Extrae todo el ZIP y abre la carpeta **Colmado-Cerca** en Visual Studio Code. Debes ver `package.json` en esa carpeta.
2. Con Node.js 24.15 o posterior de la serie 24 instalado, abre **Terminal → Nuevo terminal** y ejecuta lo siguiente.

   ```powershell
   npm ci
   npm start
   ```

3. Abre [la aplicación local](http://localhost:4200) y selecciona **Continuar como invitado**. El botón de carrito está arriba, a la derecha del catálogo.

La copia incluye el historial de Git y abre en la rama `gestos-y-menu`. Puedes comprobarlo con `git branch --show-current`. Para clonar esta versión en otra carpeta desde el directorio que contiene **Colmado-Cerca**, ejecuta `git clone --branch gestos-y-menu ./Colmado-Cerca ./Mi-Colmado`.

## Probar los gestos

| Gesto | Cómo probarlo | Propósito | Dónde está el código |
| --- | --- | --- | --- |
| Deslizar para eliminar | Agrega dos productos, abre el carrito y desliza una fila hacia la izquierda hasta el fondo. Un deslizamiento corto también permite tocar **Eliminar**. | Quita el artículo elegido y recalcula el total. | [Plantilla del carrito](src/app/carrito/carrito.page.html) y [eliminación](src/app/carrito/carrito.page.ts) |
| Tirar para actualizar | En el límite superior del catálogo, tira hacia abajo y suelta al ver el indicador. | Vuelve a leer los productos y conserva la búsqueda, la categoría y las cantidades. | [Refresher](src/app/catalogo/catalogo.page.html) y [recarga del catálogo](src/app/catalogo/catalogo.page.ts) |
| Ampliar o reducir con dos dedos | Toca una foto y separa o junta dos dedos sobre ella. En la computadora también puedes usar los botones **+** y **−**. | Permite examinar el producto entre el 100 % y el 300 % de su tamaño inicial. | [Visor de imágenes](src/app/gestos/visor-foto.component.ts) |
| Mantener presionado | Mantén un dedo quieto sobre la foto o el nombre durante algo más de medio segundo. El botón de tres puntos abre las mismas opciones. | Abre un menú para agregar una unidad o ver la imagen del producto seleccionado. | [Detección de la pulsación](src/app/gestos/pulsacion-larga.directive.ts) y [acciones](src/app/catalogo/catalogo.page.ts) |

El catálogo vuelve a consultar [el archivo de productos](src/assets/catalogo.json) al actualizar. Si una lectura falla, conserva los últimos datos disponibles y permite reintentar. Las fotos están incluidas en el proyecto y tienen sus [créditos y licencias](src/assets/productos/CREDITOS.md).

## Menú lateral

El botón de tres líneas abre **Inicio**, **Catálogo** y **Mi carrito**. Cada destino tiene su icono y la opción activa queda resaltada. A partir de 768 píxeles de ancho, `ion-split-pane` mantiene el menú visible al lado del contenido. [Código del menú](src/app/app.component.html)

## Capturas

| Función | Evidencia de la aplicación |
| --- | --- |
| Deslizamiento en el carrito | [Durante el gesto](evidencias/01-deslizar.png) · [Después de eliminar](evidencias/01-deslizar-resultado.png) |
| Actualización del catálogo | [Indicador al tirar](evidencias/02-actualizar.png) |
| Zoom de la foto | [Arroz selecto al 243 %](evidencias/03-zoom.png) |
| Pulsación larga | [Opciones sobre Leche entera](evidencias/04-pulsacion.png) |
| Navegación | [Menú móvil abierto](evidencias/05-menu-movil.png) · [Panel de tableta](evidencias/06-menu-tableta.png) |

## Compilar y ejecutar las pruebas

```powershell
npm run build
npm run lint
npx playwright install chromium
npm test
```

Las pruebas de Playwright recorren la aplicación desde **Continuar como invitado** y reproducen los gestos con entradas táctiles de Chromium. Las pruebas unitarias comprueban también que una actualización fallida cierre el indicador y conserve el catálogo. [Pruebas de los gestos](e2e/app.spec.ts)

## Enviar y recibir pedidos por Bluetooth en Android

Instala la misma versión en dos dispositivos Android con Bluetooth LE. En ambos, activa Bluetooth y permite el acceso a dispositivos cercanos cuando Android lo solicite.

1. En el equipo receptor, abre **☰ → Recibir pedidos** y pulsa **Activar recepción**. Deja esa pantalla abierta.
2. En el equipo emisor, agrega los productos al carrito. En **☰ → Mi carrito**, pulsa **Enviar por Bluetooth** y selecciona el receptor cuando termine la búsqueda.
3. En el receptor, pulsa **Ver mi carrito**. Los productos se agregan automáticamente y las cantidades se suman si el producto ya estaba en el carrito. El emisor muestra la confirmación cuando la lista completa se agrega.

Para comprobar el flujo sin internet, apaga Wi-Fi y los datos móviles mientras mantienes Bluetooth encendido. El guardado del carrito y su sincronización con el servidor siguen disponibles como acciones independientes. La pantalla receptora conserva los últimos pedidos mientras la app está abierta.

Para compilar esta versión, ejecuta en la raíz `npm ci`, `npm run build`, `npx cap sync android` y `npx cap open android`. La carpeta `android/` ya forma parte del repositorio.

### APK de prueba y compatibilidad en Android

El APK **Colmado Cerca BLE Prueba** se instala como una app independiente. Para generarlo desde Android, sincroniza Capacitor y ejecuta `.\gradlew.bat :app:assembleDebug -PcolmadoBlePrueba` en la carpeta `android/`.

- Android 12 y posteriores usan el permiso **Dispositivos cercanos**. En Android 7 a 11, el dispositivo emisor necesita permiso y servicios de ubicación activos para descubrir al receptor.
- El catálogo y el carrito siguen disponibles sin hardware BLE. Para la prueba por radio, ambos equipos deben admitir BLE y el receptor debe poder anunciarse.
- El mínimo de instalación es Android 7 (API 24). Para la práctica, usa Android 12 o posterior y actualiza Android System WebView.
