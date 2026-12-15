# Cosmology Engine

**Explore. Create. Transcend.** · [English](README.md) · [Notas de lanzamiento](CHANGELOG.md)

[GitHub](https://github.com/Krozzii/cosmology-engine) · [Demo en vivo](https://krozzii.github.io/cosmology-engine/) · [v1.0.0](https://github.com/Krozzii/cosmology-engine/releases/tag/v1.0.0)

Crea mundos ficticios y explóralos en 3D, desde un planeta hasta cosmologías personalizadas y representaciones metaficcionales simbólicas. Funciona en el navegador, en español e inglés, sin cuentas, servicios de pago ni servidor de aplicación obligatorio.

![Inicio de la muestra pública de ArkFates Desire](docs/start.png)

## Instalación local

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

![Oria en el atlas interactivo](docs/atlas.png)

La muestra pública comienza en Forsnight. Permite explorar 48 planetas, 24 sistemas, 16 galaxias, ocho universos, cuatro cosmologías inferiores, dos superiores y un Outerversal. Estas cantidades, los nombres auxiliares, los mapas procedurales y las vistas simbólicas son provisionales y no canónicos. Los planetas sin visitar se exportan como recetas y generan su geografía al entrar. Las fronteras son aproximadas y los mapas guardados conservan su trazado.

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
