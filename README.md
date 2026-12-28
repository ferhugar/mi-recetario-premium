# Mi Recetario Premium · Ferhugar

PWA instalable en Android, iOS y PC. GitHub Pages sirve exclusivamente el código y los archivos visuales. Los datos se guardan en IndexedDB y, si se conecta una cuenta familiar autorizada, se sincronizan con Supabase. No depende de una suscripción a ChatGPT.

## Publicación
GitHub Settings → Pages → Deploy from a branch → main / root.

## Nube familiar
1. Crear un proyecto en Supabase.
2. En Authentication, desactivar altas públicas si se desea, crear dos usuarios confirmados (correos particulares y contraseñas diferentes), copiar sus UUID.
3. Ejecutar setup-supabase.sql en el SQL Editor privado tras sustituir los UUID. Las políticas RLS limitan las recetas a esos dos usuarios.
4. En cloud-config.js, poner la URL del proyecto y la clave **publishable / anon**; nunca una clave secreta ni service_role. También se pueden introducir estos datos en Nube familiar desde la app.
5. Cada persona inicia sesión con su propia cuenta Supabase. El PC puede usar una de ellas.
6. Importar la copia JSON desde la versión anterior o comenzar desde cero.

El código es público; las recetas, emails y contraseñas no se suben a GitHub.
El modo sin nube permite guardar datos en el equipo, pero no compartirlos. Los cambios locales se sincronizan al reconectar. Exportar copias periódicamente. Si dos personas editan el mismo registro simultáneamente se aplica el último guardado.

## Fuentes
src/App.tsx, src/cloud.ts, src/main.tsx, src/style.css. Bundle con React y lucide-react usando esbuild.

## Actualizaciones
Al publicar una revisión, incrementar APP_VERSION en src/App.tsx, el número de version.json, los sufijos de los recursos en index.html y sw.js y el nombre de caché del service worker; volver a compilar assets. La aplicación comprueba el manifiesto de versión publicado cada minuto y al volver al primer plano.

## Importación de recetas
Pegar texto, seleccionar hasta 8 capturas en orden y revisar el borrador generado. La clasificación usa reglas de texto y solicita revisión humana si el método es ambiguo. La lectura de capturas utiliza Tesseract.js 6.0.1 en el navegador; requiere internet la primera vez para cargar el motor y los datos de idioma desde sus CDN. Las imágenes se procesan en el dispositivo y se guardan en la nube familiar solo al guardar una receta. Los enlaces son referencias, no se extrae automáticamente contenido de páginas externas. Código de OCR bajo licencia Apache 2.0, incluida en assets.

## Compartir desde otra aplicación
La PWA instalada en Android puede registrarse como receptor del menú Compartir. Recibe título, texto, enlace o una imagen mediante Web Share Target (POST interceptado localmente por el service worker), luego abre el importador para revisar. Los sitios Cookidoo/Thermomix se clasifican como Thermomix cuando el método no se conoce de otro modo. Puede guardarse solo el enlace, sin extraer recetas privadas ni acceder a suscripciones ajenas. El registro del menú Compartir depende del navegador y de la instalación de la PWA.

## Transferir texto desde un enlace
Los enlaces con fragmento `#receta=...` (texto codificado con encodeURIComponent, opcionalmente titulo y origen) abren el importador y permiten revisar y guardar sin escribir el texto de nuevo. El fragmento no se envía en la solicitud HTTP a GitHub.

## Vídeos de pantalla (v9)
Seleccionar MP4, MOV o WebM de hasta 60 segundos y 100 MB. Se leen hasta 28 fotogramas en local, se omiten los casi idénticos y se unen líneas coincidentes. Conviene desplazarse despacio y revisar que no falte texto. La compatibilidad del formato depende del navegador. No se transcribe el audio.

## Limpieza de ingredientes (v10)
El OCR usa las posiciones de palabras para detectar y excluir la columna de imágenes cuando identifica cantidades alineadas; también elimina prefijos de reconocimiento espurios. Se puede limpiar manualmente la lista desde Editar receta y revisar antes de guardar.

## Editor de imágenes (v11)
Al adjuntar una foto se abre el recorte local, con selección libre mediante arrastre y proporciones iniciales 1:1, 4:3 y 16:9. Se puede volver a recortar la foto de una receta o la captura que se guardará como foto, sin modificar el OCR. Cancelar mantiene la foto anterior.

## Instalación en Windows (v12)
Se captura el aviso de instalación desde que carga el documento; si el navegador no ofrece el diálogo, se muestran los pasos para instalar mediante el menú de Chrome o Edge, sin borrar datos locales.

## Identidad de instalación (v13)
El manifest debe conservar id `/mi-recetario-premium/` (no `./`), ya que el ID se resuelve desde el origen y podría colisionar con otras PWA del mismo dominio. No cambiar este ID en futuras versiones. El almacenamiento y la sincronización no cambian.
