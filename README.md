# Motor de bloques

Motor 3D propio para crear videos verticales animados (1080x1920) a partir de un guion en JSON. Está hecho con WebGL2 puro, sin Three.js ni paquetes de npm.

![Cuatro escenas del ejemplo incluido](imagenes/portada.jpg)

## Qué hace

- **Personajes de bloques** con caras expresivas, brazos y manos.
- **Luces, sombras y desenfoque** calculados por el propio motor.
- **Voces** con Gemini, guardadas para no volver a pedirlas.
- **Subtítulos, música y efectos de sonido** generados por el programa.
- **Exportación a MP4** cuadro por cuadro, a 30 o 60 fps.

## Requisitos

- Windows con Microsoft Edge o Chrome
- Node 22 o más nuevo
- FFmpeg: `winget install Gyan.FFmpeg.Essentials`

## Uso

```
node montar.js dedos --sin-voz --fotos   # una foto por escena
node montar.js dedos --sin-voz           # video de prueba sin voz
node montar.js dedos                     # video con voz de Gemini
```

No hace falta `npm install`. Las dos primeras opciones no necesitan llave.

Para usar voces, copia `.env.example` como `.env` y pega ahí tu llave de Google AI Studio. **Nunca subas `.env`**: ya está en `.gitignore`.

## Crear tu propio video

1. Copia `videos/dedos` con otro nombre, por ejemplo `videos/mi-video`.
2. Cambia los textos y las voces en `guion.json`.
3. Dibuja tus escenas en `escenas.js`.
4. Ejecuta `node montar.js mi-video --sin-voz --fotos` para revisarlas.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `montar.js` | Voces, subtítulos, música, efectos y exportación |
| `motor/tres.js` | Motor 3D: luces, sombras, desenfoque, personajes, manos y caras |
| `motor/dibujo.js` | Motor 2D de caricatura |
| `motor/navegador.js` | Abre el navegador sin ventana y captura los cuadros |
| `videos/dedos/` | Ejemplo completo: por qué se arrugan los dedos en el agua |

## Origen

Nació para el canal **Nadie Te Contó**, de historia, datos curiosos y miedo.

## Licencia

[MIT](LICENSE): puedes usarlo, modificarlo y compartirlo si conservas el aviso de autoría.
