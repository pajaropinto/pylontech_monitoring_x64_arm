# Monitor Pylontech — versión 5.3

**Español** · [English](#pylontech-monitor--version-53)

Monitorización de **baterías de litio de baja tensión Pylontech** (US2000C, US3000C, US5000 y similares) a través de su **puerto de consola**, con web propia, histórico de un año, publicación en **MQTT** y **autodescubrimiento en Home Assistant**. Todo va en un único contenedor Docker para **x86-64 y ARM64** (Raspberry Pi).

- Código fuente (GitHub): <https://github.com/pajaropinto/pylontech_monitoring_x64_arm>
- Imagen Docker (Docker Hub): <https://hub.docker.com/r/pajaropinto/pylontech_monitoring_x64_arm> — `docker pull pajaropinto/pylontech_monitoring_x64_arm:latest`

> ⚠️ **Usuario y contraseña por defecto de la web: `admin` / `admin`.**
> Cámbiala en cuanto entres por primera vez (pestaña **Usuarios**). Mientras uses la contraseña por defecto, la web te lo recordará con un aviso.

---

## Índice

1. [Filosofía](#filosofía)
2. [Cómo funciona](#cómo-funciona)
3. [Requisitos](#requisitos)
4. [Instalación](#instalación)
5. [Primeros pasos](#primeros-pasos)
6. [Uso de la web](#uso-de-la-web)
7. [Configuración](#configuración)
8. [MQTT y Home Assistant](#mqtt-y-home-assistant)
9. [Alarmas](#alarmas)
10. [Capacidad de las baterías](#capacidad-de-las-baterías)
11. [Mantenimiento y solución de problemas](#mantenimiento-y-solución-de-problemas)
12. [Estructura del proyecto y licencia](#estructura-del-proyecto-y-licencia)

---

## Filosofía

La aplicación nace de una necesidad concreta: **saber en todo momento qué está pasando dentro de un banco de baterías Pylontech**, no solo el SOC que da el inversor, sino cada módulo y cada celda, y tenerlo integrado en Home Assistant. Sus principios son:

- **Solo lectura, nunca tocar.** La aplicación solo envía a las baterías órdenes de consulta (`pwr`, `bat`, `stat`, `info`). Nunca cambia ninguna configuración del BMS. Lo peor que puede pasar si algo falla es que deje de leer, no que altere las baterías.
- **Autosuficiente.** Un único contenedor pequeño (unos 50 MB) que lleva todo dentro: el programa (C++ compilado de forma estática), la web y la base de datos del histórico ([VictoriaMetrics](https://victoriametrics.com/)). No necesita servicios externos salvo el conversor de las baterías y, si quieres usarlo, un broker MQTT.
- **Robusta ante comunicaciones frágiles.** La consola serie a través de un conversor TCP pierde y mezcla datos. Por eso cada respuesta se valida (eco de la orden, fin de comando, dirección de la batería, tabla completa de celdas) y los valores críticos, como los ciclos, solo se aceptan si dos lecturas seguidas coinciden. Una batería que no responde no bloquea al resto: se marca como "sin comunicación" y se recupera sola.
- **Datos útiles, no solo crudos.** Además de los datos del BMS, la aplicación calcula totales del sistema, potencia, energía almacenada, capacidad real (con el desgaste de cada módulo), desequilibrio de celdas y alarmas pensadas para detectar problemas antes de que el BMS proteja.
- **Integración sin trabajo.** Con el autodescubrimiento, Home Assistant crea solo los dispositivos y las entidades; no hay que escribir YAML.
- **Sencilla de usar.** Una web clara, en español o inglés, con modo día/noche, que funciona en el ordenador y en el móvil.

## Cómo funciona

```
Baterías ── consola RS232 ── conversor TCP/serie ──► Monitor Pylontech ──► Broker MQTT ──► Home Assistant
                                                          │
                                                          ├── Web :61616 (datos en directo, gráficas, configuración)
                                                          └── Histórico de 1 año (VictoriaMetrics, dentro del contenedor)
```

1. **Lectura por la consola.** La aplicación se conecta por TCP al conversor serie que está enchufado al puerto de consola de la batería maestra. Desde ahí interroga a todo el grupo:
   - **`pwr`** (una sola orden para todas las baterías), cada pocos segundos: tensión, corriente, SOC del BMS, celda más alta y más baja, temperaturas, MOSFET y estados del BMS de cada módulo.
   - **`bat N`**, por turnos (unas pocas baterías en cada vuelta): el detalle de las 15 celdas (tensión, corriente, temperatura, estados, SOC, capacidad restante y balanceo). Solo vale si llega la tabla completa.
   - **`stat N`**, al arrancar y cada 12 horas: ciclos, SOH y contadores de protecciones del BMS. Los ciclos solo se aceptan si dos lecturas seguidas dan lo mismo.
   - **`info N`**, junto con los ciclos: número de serie, versión de firmware, modelo y capacidad nominal de cada módulo.
2. **Cálculo.** Con esos datos se calculan los valores de cada batería y los **totales del sistema**: tensión media, corriente total, potencia (+ = carga), energía almacenada, SOC ponderado por capacidad, ciclos, SOH mínimo, desequilibrio máximo, capacidades y alarmas.
3. **Publicación.** Cada 30 segundos (configurable) se publica todo en MQTT y, al arrancar, el autodescubrimiento de Home Assistant.
4. **Histórico.** Cada minuto se guarda un punto de los valores principales en la base de datos interna, que conserva un año.
5. **Web.** La web pide los datos directamente a la aplicación cada 3 segundos (no pasa por MQTT) y muestra totales, baterías, gráficas y configuración.
6. **Vigilancia.** `/api/health` informa de si el ciclo de lectura sigue vivo (lo usa el HEALTHCHECK de Docker) y el topic `estado_app` pasa a `offline` al instante si la aplicación cae.

## Requisitos

- Baterías Pylontech con **puerto de consola** (RS232) accesible en la batería maestra del grupo.
- Un **conversor TCP/serie** (en modo servidor TCP) conectado a ese puerto, con los parámetros serie de la consola de tu modelo (normalmente 115200 8N1 en los modelos actuales).
- **Docker** en un equipo x86-64 o ARM64 (por ejemplo, una Raspberry Pi 4/5).
- Opcional: un **broker MQTT** (por ejemplo, Mosquitto) y **Home Assistant**.

## Instalación

### Con `docker run`

```bash
mkdir -p /opt/pylontech/config /opt/pylontech/database
docker run -d \
  --name pylontech-monitor \
  --restart unless-stopped \
  --stop-timeout 30 \
  -p 61616:61616 \
  -v /opt/pylontech/config:/app/config \
  -v /opt/pylontech/database:/app/database \
  -e TZ=Europe/Madrid \
  pajaropinto/pylontech_monitoring_x64_arm:latest
```

### Con Docker Compose

```yaml
services:
  pylontech-monitor:
    image: pajaropinto/pylontech_monitoring_x64_arm:latest
    container_name: pylontech-monitor
    restart: unless-stopped
    stop_grace_period: 30s          # para que la base de datos se cierre bien
    ports:
      - "61616:61616"
    volumes:
      - /opt/pylontech/config:/app/config        # configuración y usuarios
      - /opt/pylontech/database:/app/database    # histórico de las gráficas (1 año)
    environment:
      - TZ=Europe/Madrid
```

```bash
docker compose up -d
```

Docker descarga automáticamente la versión adecuada para tu equipo (x86-64 o ARM64).

**Volúmenes:**

| Carpeta del contenedor | Contenido |
|---|---|
| `/app/config` | `app_config.json` (configuración) y `users.json` (usuarios). Se crean solos la primera vez. |
| `/app/database` | Histórico de las gráficas. Si no lo montas en un volumen, se pierde al recrear el contenedor. |

**Actualizar** a una versión nueva: `docker compose pull && docker compose up -d` (o `docker pull` y volver a crear el contenedor). La configuración, los usuarios y el histórico se conservan en los volúmenes.

## Primeros pasos

1. Abre `http://IP-DEL-EQUIPO:61616` en el navegador.
2. Entra con **`admin` / `admin`**.
3. Ve a **Usuarios → Cambiar mi contraseña** y pon una contraseña propia.
4. Ve a **Configuración** y rellena, como mínimo:
   - **Número de baterías instaladas**, y la **IP y el puerto del conversor TCP/serie**.
   - Si usas MQTT: activa **Publicar en MQTT** y pon la **IP, el puerto, el usuario y la contraseña del broker**.
   - El **idioma** de la aplicación (Español / English).
5. Pulsa **Salvar**. La aplicación aplica los cambios en unos segundos, sin reiniciar.
6. En la pestaña **Totales** deberías ver los datos en menos de un minuto. Los ciclos, el SOH, el número de serie y el firmware tardan unos minutos más (se verifican batería a batería).
7. Si tienes Home Assistant con la integración MQTT, aparecerán solos el dispositivo **Pylontech Sistema** y uno **Pylontech Batería NN** por cada módulo.

## Uso de la web

En la cabecera están tu usuario, el botón **Salir**, el botón de **modo Auto / Día / Noche** (cada navegador recuerda el suyo) y el **indicador de MQTT**:

| Indicador | Significado |
|---|---|
| 🟢 MQTT activo | Conectado al broker y la última publicación fue bien |
| 🔴 MQTT en error | No conecta, el broker rechaza el usuario/contraseña o falló una publicación (pasa el ratón por encima para ver el motivo) |
| ⚪ MQTT desactivado | La publicación MQTT está desactivada en Configuración |
| 🟡 MQTT conectando… | Solo los primeros segundos tras arrancar |

**Pestañas:**

- **Totales**: estado de la lectura y de los ciclos; tabla **Totales del sistema** (tensión, corriente, temperatura, SOC, potencia, energía, estado, capacidad restante, ciclos, SOH mínimo, desequilibrio máximo y alarmas); tabla **Capacidad de las baterías** (ver más abajo) y tabla **Totales por batería**, una fila por módulo.
- **Baterías**: una tarjeta por módulo con número de serie, firmware, tensión, corriente, SOC, desequilibrio y estado en la cabecera, y la tabla de sus 15 celdas. La celda más baja y la más alta se resaltan, y las celdas en alarma aparecen detalladas.
- **Gráficas**: histórico del sistema o de una batería concreta (selector), con botones de periodo **1d 1w 1m 3m 6m 1y**. A partir de una semana se muestra la media con una banda de mínimo y máximo. Al pasar el ratón se ve el valor exacto.
- **Configuración** (solo administradores): todos los parámetros de la aplicación, agrupados en Baterías y consola, Alarmas, MQTT y Home Assistant, y Presentación (idioma).
- **Usuarios**: cada usuario puede cambiar su contraseña; los administradores además crean, modifican y eliminan usuarios.

**Usuarios y permisos:**

| Categoría | Puede |
|---|---|
| `admin` | Todo: ver datos y gráficas, cambiar la configuración y gestionar usuarios |
| `user` | Ver Totales, Baterías y Gráficas, y cambiar su propia contraseña |

- Las contraseñas se guardan cifradas (PBKDF2-SHA256 con sal) en `config/users.json`.
- El usuario `admin` se puede eliminar siempre que quede otro administrador.
- Tras 5 intentos fallidos, ese usuario queda bloqueado 30 segundos. La sesión dura 8 horas.
- **Si pierdes el acceso**: para el contenedor, borra `config/users.json` y arráncalo; vuelve a existir `admin` / `admin`.
- La web va por HTTP. Para usarla desde fuera de tu red local, ponla detrás de un proxy inverso con HTTPS (Caddy, Nginx, Traefik…); la aplicación lo detecta (`X-Forwarded-Proto`) y marca la cookie de sesión como segura.

## Configuración

Todo se cambia desde la pestaña **Configuración**. También se puede editar `config/app_config.json` (los cambios se aplican en el siguiente ciclo).

| Parámetro | Por defecto | Descripción |
|---|---|---|
| `num_batteries` | 15 | Baterías instaladas (1–16) |
| `battery_tcp_ip` / `battery_tcp_port` | — | Conversor TCP/serie de la consola |
| `delay_between_batteries` | 2000 | Pausa entre órdenes a la consola (ms) |
| `delay_between_cycle_battery` | 5 | Cada cuántos minutos se revisan la configuración y las lecturas pendientes |
| `cycles_interval_hours` | 12 | Cada cuántas horas se leen ciclos, SOH, número de serie y firmware |
| `cells_per_cycle` | 2 | Baterías con lectura del detalle de celdas en cada vuelta |
| `comm_alarm_failures` | 3 | Lecturas fallidas seguidas para dar una batería por sin comunicación |
| `cell_imbalance_mv` | 50 | Umbral de la alarma de desequilibrio de celdas (mV) |
| `soc_alarm_threshold` | 8 | Umbral de la alarma de SOC (puntos respecto a la mediana de su modelo) |
| `dod_percent` | 95 | Profundidad de descarga útil para la capacidad real (%) |
| `mqtt_enabled` | `true` | Publicar en MQTT |
| `mqtt_broker_ip` / `mqtt_broker_port` | — / 1883 | Broker MQTT |
| `mqtt_user` / `mqtt_password` | vacío | Credenciales MQTT (vacío = sin autenticación) |
| `mqtt_publish_interval_s` | 30 | Cada cuántos segundos se publican los totales |
| `mqtt_topic_base` | `homeassistant/pylon` | Topic base de los datos |
| `mqtt_discovery` | `true` | Publicar el autodescubrimiento de Home Assistant |
| `mqtt_discovery_prefix` | `homeassistant` | Prefijo de autodescubrimiento |
| `mqtt_discovery_celdas` | `false` | Crear también entidades de cada celda (unas 450) |
| `language` | `es` | Idioma de la web: `es` o `en` |

La contraseña MQTT nunca se envía al navegador; si al salvar dejas el campo vacío, se conserva la que había.

## MQTT y Home Assistant

Con `BASE` = `mqtt_topic_base`:

| Topic | Contenido |
|---|---|
| `BASE/total_system` | Totales del sistema: tensión, corriente, potencia, energía, temperatura, SOC, estado, capacidades, ciclos, SOH mínimo y alarmas |
| `BASE/total_battery` | Un objeto `battery_N` por módulo con sus valores, número de serie, firmware, modelo y alarmas |
| `BASE/batNN` | Las 15 celdas del módulo NN |
| `BASE/batNN/alarmas` | Detalle de las celdas en alarma (solo mientras haya alguna) |
| `BASE/batNN/estadisticas` | Retenido: ciclos, SOH y contadores de protección del BMS |
| `BASE/ciclos` | Retenido: ciclos de cada batería, máximo y fecha de verificación |
| `BASE/estado_app` | Retenido: `online` / `offline` (último deseo MQTT) |

Con el **autodescubrimiento** activo, Home Assistant crea:

- **Pylontech Sistema**: tensión, corriente, temperatura, SOC, potencia, energía almacenada, capacidades (ideal, real, restante, consumida y sus %), ciclos, SOH mínimo, baterías con y sin comunicación, estado y alarmas.
- **Pylontech Batería NN**, uno por módulo: los mismos valores, número de serie, firmware, modelo, capacidad nominal, alarmas, "Celdas en alarma" y "Celdas" (con los datos de las 15 celdas en los atributos; conviene excluirlo del recorder).

Todas las entidades se marcan como "no disponible" si la aplicación deja de funcionar. Si reduces el número de baterías, las entidades que sobran se eliminan solas.

## Alarmas

Valen `OK` o `ALARMA`. La **alarma general** reúne todas.

| Alarma | Salta cuando… |
|---|---|
| Voltaje / Corriente / Temperatura | Alguna celda tiene ese estado distinto de `Normal` según el BMS |
| SOC | El SOC de un módulo se separa más de `soc_alarm_threshold` puntos de la **mediana de los módulos del mismo modelo** (los módulos pequeños suben y bajan de SOC más deprisa) |
| Desequilibrio | La diferencia entre la celda más alta y la más baja supera `cell_imbalance_mv` (salvo al final de carga, por encima de 3,45 V) |
| BMS | El módulo informa de un estado anómalo propio (alarma de sistema, estados de tensión o temperatura del módulo, MOSFET) |
| Comunicación | Un módulo deja de responder `comm_alarm_failures` veces seguidas |

## Capacidad de las baterías

La tabla **Capacidad de las baterías** (también en MQTT) se calcula así, con los datos del fabricante para cada modelo (por ejemplo, US5000 = 4,8 kWh, US3000C = 3,552 kWh, ambos con un 95 % de profundidad de descarga):

| Valor | Cálculo |
|---|---|
| Capacidad ideal | Suma de la capacidad nominal de cada módulo (tensión × Ah nominales leídos con `info`) |
| Capacidad real | Suma de nominal × profundidad de descarga útil (`dod_percent`) × SOH de cada módulo |
| Capacidad restante | Capacidad real × SOC del sistema |
| Capacidad consumida | Capacidad real − capacidad restante |
| % capacidad restante / consumida | Respecto a la capacidad real; suman 100 % |

## Mantenimiento y solución de problemas

- **Registro**: `docker logs pylontech-monitor` (o `logs/app.log` dentro del contenedor).
- **Estado**: `http://IP-DEL-EQUIPO:61616/api/health` responde sin necesidad de sesión.
- **Consola dentro del contenedor**: `docker exec -it pylontech-monitor bash`. La imagen incluye `nano`, `curl`, `jq`, `htop`, `ping`, `dig`, `nc` y `mosquitto_sub`, y el comando `apt` (traduce a `apk`) para instalar otros paquetes.
- **No llegan datos**: revisa la IP y el puerto del conversor, los parámetros serie y que ningún otro programa esté usando la consola a la vez.
- **MQTT en rojo**: pasa el ratón por el indicador para ver el motivo (broker inalcanzable, usuario o contraseña incorrectos…).
- **Algunos módulos no dan SOH**: ciertos firmwares no lo calculan; se muestra como "-".

## Estructura del proyecto y licencia

- `src/` — programa en C++ (y librerías incluidas: nlohmann/json, Mongoose).
- `www/` — web (HTML, CSS y JavaScript sin dependencias externas).
- `config/` — ejemplo de configuración.
- `docker/` y `Dockerfile` — construcción de la imagen multiarquitectura (`docker/build_and_push.sh`).
- `dockercompose/` — ejemplo de despliegue con Docker Compose.
- `notas/` — análisis del protocolo y capturas reales de la consola.

Licencia **MIT** — ver [LICENSE.txt](LICENSE.txt).

---
---

# Pylontech Monitor — version 5.3

[Español](#monitor-pylontech--versión-53) · **English**

Monitoring of **Pylontech low-voltage lithium batteries** (US2000C, US3000C, US5000 and similar) through their **console port**, with its own web interface, one year of history, **MQTT** publishing and **Home Assistant auto-discovery**. Everything runs in a single Docker container for **x86-64 and ARM64** (Raspberry Pi).

- Source code (GitHub): <https://github.com/pajaropinto/pylontech_monitoring_x64_arm>
- Docker image (Docker Hub): <https://hub.docker.com/r/pajaropinto/pylontech_monitoring_x64_arm> — `docker pull pajaropinto/pylontech_monitoring_x64_arm:latest`

> ⚠️ **Default web user and password: `admin` / `admin`.**
> Change it as soon as you log in for the first time (**Users** tab). While you use the default password, the web will remind you with a warning.

---

## Contents

1. [Philosophy](#philosophy)
2. [How it works](#how-it-works)
3. [Requirements](#requirements)
4. [Installation](#installation)
5. [Getting started](#getting-started)
6. [Using the web interface](#using-the-web-interface)
7. [Settings](#settings)
8. [MQTT and Home Assistant](#mqtt-and-home-assistant-1)
9. [Alarms](#alarms)
10. [Battery capacity](#battery-capacity)
11. [Maintenance and troubleshooting](#maintenance-and-troubleshooting)
12. [Project structure and licence](#project-structure-and-licence)

---

## Philosophy

The application was born from a specific need: **to know at all times what is happening inside a Pylontech battery bank**, not just the SOC reported by the inverter, but every module and every cell, and to have it all in Home Assistant. Its principles are:

- **Read only, never touch.** The application only sends query commands to the batteries (`pwr`, `bat`, `stat`, `info`). It never changes any BMS setting. The worst that can happen if something fails is that it stops reading, not that it alters the batteries.
- **Self-contained.** A single small container (about 50 MB) with everything inside: the program (statically compiled C++), the web interface and the history database ([VictoriaMetrics](https://victoriametrics.com/)). It needs no external services apart from the battery converter and, if you want it, an MQTT broker.
- **Robust against fragile communications.** A serial console through a TCP converter loses and mixes data. That is why every reply is validated (command echo, end of command, battery address, complete cell table) and critical values such as cycles are only accepted when two consecutive readings match. A battery that does not answer does not block the others: it is flagged as "no communication" and recovers on its own.
- **Useful data, not just raw data.** Besides the BMS data, the application calculates system totals, power, stored energy, real capacity (including the wear of each module), cell imbalance and alarms designed to spot problems before the BMS has to protect.
- **Effortless integration.** With auto-discovery, Home Assistant creates the devices and entities on its own; no YAML to write.
- **Easy to use.** A clear web interface, in Spanish or English, with day/night mode, that works on a computer and on a phone.

## How it works

```
Batteries ── RS232 console ── TCP/serial converter ──► Pylontech Monitor ──► MQTT broker ──► Home Assistant
                                                            │
                                                            ├── Web :61616 (live data, charts, settings)
                                                            └── 1-year history (VictoriaMetrics, inside the container)
```

1. **Console reading.** The application connects over TCP to the serial converter plugged into the console port of the master battery. From there it queries the whole group:
   - **`pwr`** (a single command for all batteries), every few seconds: voltage, current, BMS SOC, highest and lowest cell, temperatures, MOSFET and BMS states of each module.
   - **`bat N`**, in turns (a few batteries per round): the detail of the 15 cells (voltage, current, temperature, states, SOC, remaining capacity and balancing). Only valid if the complete table arrives.
   - **`stat N`**, at start-up and every 12 hours: cycles, SOH and BMS protection counters. Cycles are only accepted if two consecutive readings agree.
   - **`info N`**, together with the cycles: serial number, firmware version, model and nominal capacity of each module.
2. **Calculation.** From that data the application calculates the values of each battery and the **system totals**: average voltage, total current, power (+ = charging), stored energy, capacity-weighted SOC, cycles, minimum SOH, maximum imbalance, capacities and alarms.
3. **Publishing.** Every 30 seconds (configurable) everything is published to MQTT, and the Home Assistant auto-discovery at start-up.
4. **History.** Every minute one point of the main values is stored in the internal database, which keeps one year.
5. **Web.** The web interface asks the application directly for the data every 3 seconds (it does not go through MQTT) and shows totals, batteries, charts and settings.
6. **Watchdog.** `/api/health` reports whether the reading loop is alive (used by the Docker HEALTHCHECK), and the `estado_app` topic switches to `offline` immediately if the application stops.

## Requirements

- Pylontech batteries with an accessible **console port** (RS232) on the master battery of the group.
- A **TCP/serial converter** (in TCP server mode) connected to that port, with the console serial settings of your model (usually 115200 8N1 on current models).
- **Docker** on an x86-64 or ARM64 machine (for example a Raspberry Pi 4/5).
- Optional: an **MQTT broker** (for example Mosquitto) and **Home Assistant**.

## Installation

### With `docker run`

```bash
mkdir -p /opt/pylontech/config /opt/pylontech/database
docker run -d \
  --name pylontech-monitor \
  --restart unless-stopped \
  --stop-timeout 30 \
  -p 61616:61616 \
  -v /opt/pylontech/config:/app/config \
  -v /opt/pylontech/database:/app/database \
  -e TZ=Europe/Madrid \
  pajaropinto/pylontech_monitoring_x64_arm:latest
```

### With Docker Compose

```yaml
services:
  pylontech-monitor:
    image: pajaropinto/pylontech_monitoring_x64_arm:latest
    container_name: pylontech-monitor
    restart: unless-stopped
    stop_grace_period: 30s          # lets the database close cleanly
    ports:
      - "61616:61616"
    volumes:
      - /opt/pylontech/config:/app/config        # settings and users
      - /opt/pylontech/database:/app/database    # chart history (1 year)
    environment:
      - TZ=Europe/Madrid
```

```bash
docker compose up -d
```

Docker automatically downloads the right build for your machine (x86-64 or ARM64).

**Volumes:**

| Container folder | Contents |
|---|---|
| `/app/config` | `app_config.json` (settings) and `users.json` (users). Created automatically the first time. |
| `/app/database` | Chart history. If it is not on a volume, it is lost when the container is recreated. |

**Updating** to a new version: `docker compose pull && docker compose up -d` (or `docker pull` and recreate the container). Settings, users and history are kept in the volumes.

## Getting started

1. Open `http://MACHINE-IP:61616` in your browser.
2. Log in with **`admin` / `admin`**.
3. Go to **Users → Change my password** and set your own password.
4. Go to **Settings** and fill in at least:
   - **Number of installed batteries**, and the **IP and port of the TCP/serial converter**.
   - If you use MQTT: enable **Publish to MQTT** and enter the **broker IP, port, user and password**.
   - The application **language** (Español / English).
5. Click **Save**. The application applies the changes within a few seconds, without restarting.
6. The **Totals** tab should show data in less than a minute. Cycles, SOH, serial number and firmware take a few more minutes (they are verified battery by battery).
7. If you have Home Assistant with the MQTT integration, the **Pylontech Sistema** device and one **Pylontech Batería NN** device per module will appear on their own.

## Using the web interface

The header shows your user, the **Log out** button, the **Auto / Day / Night** mode button (each browser remembers its own) and the **MQTT indicator**:

| Indicator | Meaning |
|---|---|
| 🟢 MQTT active | Connected to the broker and the last publish succeeded |
| 🔴 MQTT error | Cannot connect, the broker rejects the user/password, or a publish failed (hover over it to see why) |
| ⚪ MQTT disabled | MQTT publishing is disabled in Settings |
| 🟡 MQTT connecting… | Only during the first seconds after start-up |

**Tabs:**

- **Totals**: reading and cycle status; **System totals** table (voltage, current, temperature, SOC, power, energy, status, remaining capacity, cycles, minimum SOH, maximum imbalance and alarms); **Battery capacity** table (see below) and **Totals per battery** table, one row per module.
- **Batteries**: one card per module with serial number, firmware, voltage, current, SOC, imbalance and status in the header, plus the table of its 15 cells. The lowest and highest cells are highlighted, and cells in alarm are listed in detail.
- **Charts**: history of the system or of a single battery (selector), with period buttons **1d 1w 1m 3m 6m 1y**. From one week on, the average is shown with a minimum/maximum band. Hover to see the exact value.
- **Settings** (administrators only): all application parameters, grouped into Batteries and console, Alarms, MQTT and Home Assistant, and Display (language).
- **Users**: every user can change their password; administrators can also create, edit and delete users.

**Users and permissions:**

| Role | Can |
|---|---|
| `admin` | Everything: view data and charts, change settings and manage users |
| `user` | View Totals, Batteries and Charts, and change their own password |

- Passwords are stored hashed (PBKDF2-SHA256 with salt) in `config/users.json`.
- The `admin` user can be deleted as long as another administrator remains.
- After 5 failed attempts, that user is locked for 30 seconds. Sessions last 8 hours.
- **If you lose access**: stop the container, delete `config/users.json` and start it again; `admin` / `admin` is back.
- The web interface uses HTTP. To use it from outside your local network, put it behind a reverse proxy with HTTPS (Caddy, Nginx, Traefik…); the application detects it (`X-Forwarded-Proto`) and marks the session cookie as secure.

## Settings

Everything can be changed in the **Settings** tab. You can also edit `config/app_config.json` (changes apply in the next cycle).

| Parameter | Default | Description |
|---|---|---|
| `num_batteries` | 15 | Installed batteries (1–16) |
| `battery_tcp_ip` / `battery_tcp_port` | — | Console TCP/serial converter |
| `delay_between_batteries` | 2000 | Pause between console commands (ms) |
| `delay_between_cycle_battery` | 5 | How often (minutes) settings and pending readings are checked |
| `cycles_interval_hours` | 12 | How often (hours) cycles, SOH, serial number and firmware are read |
| `cells_per_cycle` | 2 | Batteries with cell detail reading per round |
| `comm_alarm_failures` | 3 | Consecutive failed readings before a battery is flagged as not communicating |
| `cell_imbalance_mv` | 50 | Cell imbalance alarm threshold (mV) |
| `soc_alarm_threshold` | 8 | SOC alarm threshold (points from the median of the same model) |
| `dod_percent` | 95 | Usable depth of discharge for the real capacity (%) |
| `mqtt_enabled` | `true` | Publish to MQTT |
| `mqtt_broker_ip` / `mqtt_broker_port` | — / 1883 | MQTT broker |
| `mqtt_user` / `mqtt_password` | empty | MQTT credentials (empty = no authentication) |
| `mqtt_publish_interval_s` | 30 | How often (seconds) totals are published |
| `mqtt_topic_base` | `homeassistant/pylon` | Base topic for the data |
| `mqtt_discovery` | `true` | Publish Home Assistant auto-discovery |
| `mqtt_discovery_prefix` | `homeassistant` | Auto-discovery prefix |
| `mqtt_discovery_celdas` | `false` | Also create per-cell entities (about 450) |
| `language` | `es` | Web language: `es` or `en` |

The MQTT password is never sent to the browser; if you leave the field empty when saving, the existing one is kept.

## MQTT and Home Assistant

With `BASE` = `mqtt_topic_base`:

| Topic | Contents |
|---|---|
| `BASE/total_system` | System totals: voltage, current, power, energy, temperature, SOC, status, capacities, cycles, minimum SOH and alarms |
| `BASE/total_battery` | One `battery_N` object per module with its values, serial number, firmware, model and alarms |
| `BASE/batNN` | The 15 cells of module NN |
| `BASE/batNN/alarmas` | Detail of the cells in alarm (only while there is one) |
| `BASE/batNN/estadisticas` | Retained: cycles, SOH and BMS protection counters |
| `BASE/ciclos` | Retained: cycles of each battery, maximum and verification time |
| `BASE/estado_app` | Retained: `online` / `offline` (MQTT last will) |

MQTT field names, values (`OK`/`ALARMA`, `Cargando`…) and Home Assistant entity names are in Spanish whatever the web language, so that automations and dashboards never break.

With **auto-discovery** enabled, Home Assistant creates:

- **Pylontech Sistema**: voltage, current, temperature, SOC, power, stored energy, capacities (ideal, real, remaining, used and their %), cycles, minimum SOH, batteries with and without communication, status and alarms.
- **Pylontech Batería NN**, one per module: the same values, serial number, firmware, model, nominal capacity, alarms, "Celdas en alarma" (cells in alarm) and "Celdas" (with the data of the 15 cells as attributes; best excluded from the recorder).

All entities become "unavailable" if the application stops working. If you reduce the number of batteries, the extra entities are removed automatically.

## Alarms

Their values are `OK` or `ALARMA`. The **general alarm** combines all of them.

| Alarm | Triggers when… |
|---|---|
| Voltage / Current / Temperature | Any cell reports that state other than `Normal` according to the BMS |
| SOC | A module's SOC moves more than `soc_alarm_threshold` points away from the **median of the modules of the same model** (smaller modules rise and fall in SOC faster) |
| Imbalance | The difference between the highest and lowest cell exceeds `cell_imbalance_mv` (except at the end of charge, above 3.45 V) |
| BMS | The module reports an abnormal state of its own (system alarm, module voltage or temperature states, MOSFET) |
| Communication | A module fails to answer `comm_alarm_failures` times in a row |

## Battery capacity

The **Battery capacity** table (also on MQTT) is calculated as follows, using the manufacturer's data for each model (for example US5000 = 4.8 kWh, US3000C = 3.552 kWh, both with 95 % depth of discharge):

| Value | Calculation |
|---|---|
| Ideal capacity | Sum of the nominal capacity of each module (voltage × nominal Ah read with `info`) |
| Real capacity | Sum of nominal × usable depth of discharge (`dod_percent`) × SOH of each module |
| Remaining capacity | Real capacity × system SOC |
| Used capacity | Real capacity − remaining capacity |
| % remaining / used capacity | Relative to the real capacity; they add up to 100 % |

## Maintenance and troubleshooting

- **Log**: `docker logs pylontech-monitor` (or `logs/app.log` inside the container).
- **Status**: `http://MACHINE-IP:61616/api/health` answers without a session.
- **Shell inside the container**: `docker exec -it pylontech-monitor bash`. The image includes `nano`, `curl`, `jq`, `htop`, `ping`, `dig`, `nc` and `mosquitto_sub`, plus an `apt` command (translated to `apk`) to install other packages.
- **No data arrives**: check the converter IP and port, the serial settings, and that no other program is using the console at the same time.
- **MQTT in red**: hover over the indicator to see why (broker unreachable, wrong user or password…).
- **Some modules show no SOH**: some firmware versions do not calculate it; it is shown as "-".

## Project structure and licence

- `src/` — C++ program (and bundled libraries: nlohmann/json, Mongoose).
- `www/` — web interface (HTML, CSS and JavaScript without external dependencies).
- `config/` — example settings.
- `docker/` and `Dockerfile` — multi-architecture image build (`docker/build_and_push.sh`).
- `dockercompose/` — example Docker Compose deployment.
- `notas/` — protocol analysis and real console captures.

**MIT** licence — see [LICENSE.txt](LICENSE.txt).
