# 🎭 Mis líneas

App web para ensayar y memorizar líneas de teatro. Funciona en el teléfono (Android y iPhone) y en el computador, y se puede instalar en la pantalla de inicio como una app.

## Qué hace

- **Importa el guion**: PDF, Word (.docx) o texto pegado. Lo divide en escenas y líneas y reconoce los personajes.
- **Ensayo de escena**: la app lee a los demás personajes y te escucha decir lo tuyo. Cuando dices la última palabra de tu línea, sigue sola. Lo que dices bien se pone en verde y al final ves en rojo lo que faltó. Si prefieres, usa la pausa con tiempo en vez del micrófono.
- **Voces según el género**: las mujeres se leen con voz femenina y los hombres con voz masculina, según las voces del dispositivo.
- **Lectura expresiva**: entonación para preguntas, exclamaciones y puntos suspensivos, y un tono según las acotaciones: (llorando), (gritando), (en voz baja)…
- **Mostrar / Primera letra / Ocultar** tus líneas para ponerte a prueba.
- **Monólogo**: ir sumando, por fragmentos o de corrido.
- **Trabajo de guion**: resaltado por colores, marcas de beat, anotaciones y comentarios en texto, nota de voz o video. Puedes grabar tu propia lectura de una línea.
- **Tomas**: graba ensayos completos de la escena.
- **Compartir con un enlace**: la obra (o una sola escena) viaja comprimida dentro del enlace, después del `#`, así que no pasa por ningún servidor. Quien lo toca elige su personaje y empieza a ensayar. También se puede pegar el enlace dentro de la app o enviar la obra como archivo.

## Privacidad

Los guiones, grabaciones y comentarios se guardan solo en el dispositivo de cada persona. El reconocimiento de voz lo hace el navegador (Google en Chrome, Apple en Safari) y necesita internet.

## Publicación

Es un sitio estático: no necesita compilación. Se publica con GitHub Pages desde la rama `main`, carpeta raíz.

Al cambiar archivos, sube el número de `VERSION` en `sw.js` para que los teléfonos descarguen la versión nueva.
