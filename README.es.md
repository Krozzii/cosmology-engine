# Continuum

**Space. Time. Imagination.** · [English](README.md) · [Notas de lanzamiento](CHANGELOG.md)

[GitHub](https://github.com/Krozzii/cosmology-engine) · [Demo en vivo](https://krozzii.github.io/cosmology-engine/) · [v1.2.1](https://github.com/Krozzii/cosmology-engine/releases/tag/v1.2.1)

Crea mundos ficticios y explóralos en 3D, desde un planeta hasta cosmologías personalizadas y representaciones metaficcionales simbólicas. Funciona en el navegador, en español e inglés, sin cuentas, servicios de pago ni servidor de aplicación obligatorio.

**v1.2.1 · Planetary & Cartographic Update**

La plantilla pública de ArkFates Desire utiliza los nombres oficiales **VII · Codex Absoluto** y **VIII · Origen Primordial** en ambos idiomas.

Abre Catálogo para buscar, filtrar por categoría y ámbito o marcar favoritos por proyecto. Selecciona un resultado para ir a su ubicación o consultar su ficha. Las demostraciones anteriores se encuentran en Proyectos → Archivo.

![Inicio de la muestra pública de ArkFates Desire](docs/start.png)

## Instalación local

En Windows, haz doble clic en **Continuum.bat** desde la carpeta del proyecto. Con Node.js y npm disponibles, instala las dependencias locales que falten, abre el navegador y reutiliza el servidor si ya está activo. Para detenerlo, pulsa **Q** y **Entrar** en la ventana que lo inició, o usa **Ctrl+C**.

Usa Node.js 22.12 o una rama LTS posterior compatible, con npm. Ejecuta en PowerShell de Windows o en la terminal de Linux desde la carpeta del proyecto

```sh
npm ci
npm run dev
```

Abre [la aplicación local](http://127.0.0.1:5173/). Si PowerShell bloquea los scripts de npm, escribe `npm.cmd` en lugar de `npm`. La instalación requiere acceso a los paquetes. Después, la generación se realiza localmente. Se necesita un navegador moderno con WebGL 2, IndexedDB y OffscreenCanvas. Probado en Windows con Node 26.13.1 y Chromium. Los comandos de Linux están pendientes de validación en esa plataforma.

## Primer recorrido

1. Elige **Explorar ArkFates Desire** o **Crear mi cosmología**. También puedes iniciar la creación guiada dentro de un proyecto.
2. Genera un planeta mediante una semilla. Edita continentes y ciudades en el globo o el mapa. Organiza sistemas, galaxias, universos y relaciones abstractas. Haz clic para inspeccionar, doble clic para entrar y arrastra para girar. Usa la rueda, el explorador o los botones para cambiar de escala. Escape permite invertir la transición final.
3. Usa **Proyectos → Exportar proyecto** para guardar una copia portable `.cosmos.json`. Importar crea un proyecto independiente. El guardado pertenece al perfil del navegador y al origen web. Exporta antes de borrar datos o cambiar de navegador o servidor. Los sitios de un mismo origen comparten almacenamiento. Para obras sensibles utiliza un origen propio y de confianza.

![Catálogo de entidades de Continuum](docs/atlas.png)

La muestra abre en Mirintia, tercero de los siete planetas de Aureon. Aetherion añade 48 mundos en 15 sistemas y cinco galaxias junto a los ocho universos anteriores. Los nombres secundarios, mapas y límites son experimentales. Los mundos sin visitar se exportan mediante semillas.

Elige un perfil al crear un mundo. La semilla, el relieve y la densidad se aplican al generar. Solo la civilización presente permite asentamientos automáticos. Editar la ficha conserva la geografía. Regenerarla requiere confirmación y sustituye los territorios. Las capas del atlas se comparten entre el globo y el mapa.

Selecciona una región para pintar o borrar territorio sobre tierra existente. Sitúa puntos de interés en el mapa y, si lo deseas, vincúlalos a una ciudad de la misma región. Cada ficha admite hasta ocho imágenes locales que se guardan en el proyecto como JPEG con un máximo de 1200 píxeles en el lado mayor. Exporta una copia .cosmos.json antes de borrar los datos del navegador.

Las cronologías, calendarios, viajes y estados históricos quedan para una posible actualización futura.

## Alojamiento estático

```sh
npm run build
npm run preview -- --base /cosmology-engine/
```

Comprueba [la vista previa](http://127.0.0.1:4173/cosmology-engine/). Sirve únicamente el contenido de `dist/` mediante HTTPS, incluidos el worker, las imágenes y los avisos. Las rutas relativas admiten la raíz del dominio o una subcarpeta de GitHub Pages con barra final. Evita abrir el HTML directamente o exponer el servidor de desarrollo.

## Créditos y derechos

- **Krozzii** — concepto original, autoría literaria, dirección creativa, diseño del producto y validación.
- **ChatGPT** — asistencia conceptual, planificación y propuestas técnicas.
- **OpenAI Codex** — implementación técnica asistida por IA y pruebas.

El código original del motor utiliza la [licencia MIT](LICENSE). Consulta los [avisos de terceros](THIRD_PARTY_NOTICES) para Loremapper, React, Three.js, React Three Fiber, las bibliotecas de globos, Lucide y los demás colaboradores. Krozzii conserva los derechos literarios de ArkFates Desire, fuera de la licencia del motor.

[Cómo contribuir](CONTRIBUTING.md)
