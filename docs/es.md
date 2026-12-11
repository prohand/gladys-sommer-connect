# Sommer Connect

Controle desde Gladys sus puertas de garaje, portones y barreras **SOMMER** conectados a una caja **SOMweb**, como con la app SOMMER: abrir, cerrar, ver si la puerta está abierta y reaccionar en sus escenas.

## Requisitos

- Una caja SOMMER SOMweb, ya configurada con sus puertas en la app SOMMER.
- Un usuario SOMweb para Gladys (cree uno dedicado en SOMweb: podrá revocarlo sin tocar los demás).
- Para el acceso en la nube: el **acceso remoto** activado en SOMweb y el **UDI** de la caja (en su etiqueta o en **Información** de la interfaz web de SOMweb).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Sommer Connect** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

En la pestaña **Configuración** de la integración:

- **UDI de SOMweb**: para pasar por la nube SOMweb (`https://<UDI>.somweb.world`).
- **Dirección local** (opcional): la dirección IP de la caja en su red, por ejemplo `192.168.1.20`. Fíjela en su router.
- **Usuario** y **contraseña** de SOMweb.
- **Intervalo de actualización**: cada cuánto se lee el estado de las puertas (30 s por defecto). Tras una orden, cada 5 s durante 90 s.
- **Preferir la conexión local**: con el UDI y la dirección local, la integración usa primero la red local y pasa a la nube si no responde (o al revés si la opción está desactivada). La insignia de cada dispositivo indica la vía usada, con un punto naranja tras un cambio.

Rellene al menos el UDI **o** la dirección local. Haga clic en **Probar la conexión**: el mensaje indica la vía usada y las puertas encontradas.

## Uso

Abra la pestaña **Descubrimiento**: cada puerta de la caja aparece con dos funciones:

- **Door** (puerta): los botones abrir y cerrar. SOMweb no puede detener una puerta en movimiento, el botón de parada se rechaza.
- **Closed** (cerrada): un sensor de apertura (cerrada / abierta), guardado en el historial y utilizable en las condiciones de escena.

SOMweb indica el estado final de la puerta: durante la maniobra conserva su estado anterior (una puerta que se está cerrando sigue «abierta» hasta el final).

## Escenas y paneles

**Disparadores**

- **Puerta SOMMER abierta o cerrada**: una puerta terminó de abrirse o cerrarse, desde Gladys, un mando o la app SOMMER. Filtre por puerta y por nuevo estado; variables: `door_name`, `state` (`open` o `closed`).
- **Conexión SOMweb perdida o restablecida**: la caja dejó de responder o vuelve a responder. Filtre por evento; variables: `status` (`lost` o `restored`), `message`.

**Acciones**

- **Abrir o cerrar una puerta SOMMER**: abrir, cerrar o arrancar (alternar). Abrir y cerrar no hacen nada si la puerta ya está así. Salidas: `command_sent`, `previous_state`.
- **Leer el estado de una puerta SOMMER**: pide a SOMweb el estado actual. Salidas: `state`, `is_open`.

**Widget «Puertas SOMMER»**: el número de puertas abiertas, el estado de cada puerta y la vía de conexión. Elija una puerta en sus ajustes (o tenga una sola) para mostrar los botones **Abrir** (con confirmación) y **Cerrar**. El botón **Actualizar** vuelve a leer las puertas.

## Seguridad

La contraseña de SOMweb se queda en la configuración de Gladys y nunca se escribe en los registros. Abrir una puerta de garaje a distancia abre su casa: proteja el acceso a Gladys y revise sus escenas.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-sommer-connect/issues).
