# Joey the Passion · Progreso del port

[Abrir Joey Landing](https://mdallagata.github.io/joey-landing/) · [Reportar un error](https://mdallagata.github.io/joey-landing/reportar.html)

Este repositorio contiene la página pública de la beta cerrada de *Yu-Gi-Oh! Power of Chaos: Joey the Passion*. Es un proyecto no oficial hecho por fans, sin relación con Konami.

## Probar la beta

Android 1.63 · Windows 148 · Joey.app 106 · paquete Mac 153 · Web 0.1.57

En tu perfil podés consultar las temporadas de Ranked y tu mejor rango registrado. Las repeticiones permiten pausar, avanzar un paso, ir al siguiente turno, cambiar la velocidad y compartir el registro sin nombres.

En **Online → Duelos en vivo** podés mirar partidas normales de amigos y partidas Ranked. Vas a ver nombres, rangos y puntos de vida. El juego abierto te avisa cuando un amigo se conecta, busca Ranked o te invita. Al terminar, el marcador entre ambos se calcula con el historial de ese equipo.

Al reportar un error podés revisar la versión, la plataforma y las últimas acciones antes de enviarlas. El resumen automático excluye mensajes, correos y códigos de sala.

En **Jugadores**, tocá **Ver duelo** para mirar partidas normales de amigos o partidas Ranked en vivo. Las manos y las cartas boca abajo quedan ocultas. Podés mandar un **zumbido** cada 10 segundos. Al recibirlo, el dispositivo vibra si tenés la vibración activada y usás Android o un navegador compatible.

[Invitación a la beta y grupo de WhatsApp](BETA.md)

[Abrir Joey Web en el navegador](https://mdallagata.github.io/joey-landing/jugar/)

[Android · APK](https://github.com/mdallagata/joey-releases/raw/main/joey.apk) · [Windows · ZIP](https://github.com/mdallagata/joey-releases/raw/main/windows/joey_windows.zip) · [Mac · Joey.app](https://github.com/mdallagata/joey-releases/raw/main/mac/app/Joey.zip)

Necesitás tu propia copia del juego de PC. De ahí obtenés `data.dat` (obligatorio) y `Voice.dat` (opcional, para las voces). Los paquetes no incluyen esos archivos. Al iniciar necesitás conexión a internet y una cuenta de Google.

En [joey-releases](https://github.com/mdallagata/joey-releases) están los paquetes y las instrucciones de instalación. Para jugar online, actualicen ambos dispositivos y creen una sala nueva.

## Reportar un error

Con tu cuenta de Google, [abrí un reporte](https://mdallagata.github.io/joey-landing/reportar.html). Indicá la plataforma, la versión que aparece en la pantalla de título y los pasos para reproducir el problema. Si ocurrió en un duelo, incluí el turno, las cartas involucradas y qué esperabas que pasara.

El formulario recibe texto. Los reportes quedan guardados en el registro privado de la beta. Evitá incluir datos personales, chats y códigos de partida.

El responsable del proyecto puede [consultar el registro y descargar reportes.md](https://mdallagata.github.io/joey-landing/reportes.html).

## Actualizar la página

El sitio usa HTML, CSS y JavaScript en [index.html](index.html). Podés abrirlo en el navegador sin instalar dependencias.

1. Actualizá las tareas y el historial de novedades en el objeto `P`.
2. Si hay una versión nueva, revisá los números y enlaces de descarga de cada plataforma.
3. Probá la página en pantalla angosta y ancha. Después de subir los cambios a `main`, verificá el [sitio publicado](https://mdallagata.github.io/joey-landing/).
