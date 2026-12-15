# Grúas Alvarez

Sitio web de Grúas Alvarez, empresa de transporte con grúa de plancha en Santa Marta, Colombia. Presenta los servicios de traslado y maniobra, muestra fotografías de los vehículos, la maquinaria y las cargas que transporta la empresa, y permite solicitar una cotización por llamada o WhatsApp.

La página se genera como HTML estático con Astro. Los textos y datos del negocio se editan en Markdown, los estilos usan Tailwind CSS y las animaciones se implementan con Motion. El sitio incluye tema claro y oscuro, contacto rápido en móvil, un visor de fotografías y preguntas frecuentes. Respeta la preferencia de movimiento reducido y mantiene el contenido visible si falla la carga de las animaciones.

## Desarrollo local

Se requiere Node.js 22.12 o superior y pnpm. Desde la raíz del proyecto, ejecuta:

```sh
pnpm install
pnpm dev
```

Abre `http://localhost:4321` o la dirección que indique Astro en la terminal.

| Comando | Uso |
| --- | --- |
| `pnpm dev --host` | Probar desde un teléfono conectado a la misma red. |
| `pnpm check` | Comprobar los tipos de TypeScript y los componentes Astro. |
| `pnpm build` | Validar el contenido y generar el sitio estático en `dist/`. |
| `pnpm preview` | Revisar localmente la última compilación. |

## Contenido y mantenimiento

Los archivos de [src/data/](src/data/) guardan sus campos en el encabezado YAML delimitado por `---`. Los componentes controlan la presentación y las colecciones de Astro validan los datos. Para las tareas habituales, empieza por estos archivos:

| Para cambiar… | Edita |
| --- | --- |
| Nombre, teléfono, horario o ubicación | [business.md](src/data/site/business.md) |
| Título de búsqueda, descripción o imagen al compartir | [seo.md](src/data/site/seo.md) |
| Navegación, botones y textos del encabezado o del pie | [src/data/site/](src/data/site/) |
| Portada, servicios, proceso, pagos, reseñas o contacto | El archivo correspondiente en [src/data/sections/](src/data/sections/) |
| Categorías, fotos y textos del visor | [cargo.md](src/data/sections/cargo.md) |
| Preguntas frecuentes y sus respuestas | [questions.md](src/data/sections/questions.md) |
| Mensajes de la página 404 | [not-found.md](src/data/pages/not-found.md) |
| Orden de las secciones | [index.astro](src/pages/index.astro) |

**Datos de contacto.** Escribe el teléfono nacional sin espacios en `phone.number` y el indicativo en `phone.countryCode`. Estos campos alimentan los enlaces de llamada, WhatsApp y los datos estructurados. El horario se introduce en formato de 24 horas. Si cambia la ciudad o el nombre comercial, revisa también las menciones escritas dentro de los textos de cada sección.

**Textos y listas.** El orden de los bloques en Markdown determina el orden en pantalla. Conserva los marcadores como `{position}` y `{count}` en los mensajes del visor. Los títulos admiten segmentos con `highlight` o `underline`, y algunos botones tienen etiquetas `short` y `full` según el ancho de pantalla. Las preguntas visibles y su marcado para buscadores se generan desde la misma lista.

**Fotografías.** Guarda el archivo en [src/assets/photos/](src/assets/photos/), con las placas ya ocultas si corresponde. Para la galería usa la subcarpeta `cargo/` y actualiza la categoría en `cargo.md`:

```yaml
photo:
  image: 'cargo/forklift.png'
  alt: 'Grúa con un montacargas blanco sobre la plancha'
```

Astro y Sharp generan versiones WebP de distintos anchos a partir del original. Al sustituir una foto, actualiza el texto alternativo para describir lo que muestra. La imagen de vista previa al compartir se mantiene en [public/og-image.jpg](public/og-image.jpg), con dimensiones de 1200 × 630 px y una URL estable.

## Organización del código

| Ruta | Responsabilidad |
| --- | --- |
| `src/pages/` y `src/layouts/` | Rutas, estructura HTML común, página 404 y generación de robots.txt. |
| `src/components/` | Secciones, navegación, controles de contacto, componentes de interfaz y SEO. |
| `src/content.config.ts` | Definición de las colecciones y validación de los campos de Markdown. |
| `src/scripts/` | Interacciones de la página, animaciones y controles del visor. |
| `src/styles/` | Tipografía, paleta y colores de la barra del navegador. |
| `src/utils/` y `src/types/` | Lectura del contenido, datos derivados, configuración de imágenes y tipos compartidos. |
| `public/` | Favicons, manifest, imagen social, licencias y reglas de caché. |

## Despliegue en Cloudflare Workers

El proyecto usa Workers Static Assets. [wrangler.jsonc](wrangler.jsonc) indica que Cloudflare debe servir `dist/` y responder a las rutas inexistentes con `404.html` y el estado HTTP 404.

Para conectar GitHub a Workers Builds, usa estos valores:

| Campo | Valor |
| --- | --- |
| Nombre del Worker | `gruas-alvarez` |
| Rama de producción | `main` |
| Directorio de trabajo | Raíz del repositorio |
| Comando de compilación | `pnpm build` |
| Comando de despliegue | `pnpm exec wrangler deploy` |

Una vez conectada la rama, Cloudflare compila el proyecto al recibir los cambios. Para publicar manualmente desde un equipo autorizado, el proyecto incluye un comando que compila y despliega en una sola operación:

```sh
pnpm exec wrangler login
pnpm run deploy:cloudflare
```

### Dominio y verificación

El dominio principal configurado en [astro.config.mjs](astro.config.mjs) es `https://gruasalvarezsm.com`. De él se derivan la URL canónica, el sitemap y las direcciones absolutas de las imágenes sociales.

1. Asocia `gruasalvarezsm.com` al Worker como dominio personalizado.
2. En la zona DNS de Cloudflare, configura un registro con proxy para `www`. Crea una regla 301 desde `https://www.gruasalvarezsm.com/*` hacia `https://gruasalvarezsm.com/${1}` y activa la conservación de la cadena de consulta. Activa también **Always Use HTTPS**.
3. Comprueba que la portada responde con 200, una ruta inexistente con 404 y la variante con `www` conserva la ruta y los parámetros al redirigir.
4. Verifica que `/robots.txt`, `/sitemap-index.xml` y `/og-image.jpg` sean accesibles. Envía el sitemap publicado desde la propiedad del dominio en Google Search Console.

[public/_headers](public/_headers) permite guardar durante un año los recursos versionados de `/_astro/`. Cuando cambia su contenido, Astro genera un nombre nuevo. El HTML conserva la política de revalidación de Cloudflare.

## Incidencias de desarrollo

- **Animaciones o tema detenidos con un error 504.** Si la consola muestra `Outdated Optimize Dep` para Motion, detén el servidor y vuelve a ejecutar `pnpm dev` para regenerar la caché de dependencias de Vite.
- **Cambios en las colecciones.** Los cambios de texto en un Markdown existente se reflejan al guardar. Reinicia el servidor después de crear o renombrar archivos de contenido o modificar `src/content.config.ts`.

## Recursos de terceros

- **Geist Variable**, distribuida mediante Fontsource y alojada con el sitio. Si actualizas el paquete, sincroniza su archivo `LICENSE` con la copia pública. [SIL Open Font License 1.1](public/assets/geist-font-license.txt)
- **Tabler Icons**, utilizados en los controles y las secciones de la página. [Licencia MIT](public/assets/tabler-icons-license.txt)
