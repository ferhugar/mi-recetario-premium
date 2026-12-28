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
