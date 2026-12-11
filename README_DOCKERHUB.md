# Monitor Pylontech — versión 5.3

**Español** · English version below / versión en inglés más abajo

Monitorización de **baterías de litio Pylontech de baja tensión** (US2000C, US3000C, US5000 y similares) por su **puerto de consola**, con web propia, histórico de un año, **MQTT** y **autodescubrimiento en Home Assistant**. Un único contenedor para **x86-64 y ARM64** (Raspberry Pi).

- Código fuente y documentación completa (GitHub): https://github.com/pajaropinto/pylontech_monitoring_x64_arm
- Imagen: `docker pull pajaropinto/pylontech_monitoring_x64_arm:latest`

> ⚠️ **Usuario y contraseña por defecto de la web: `admin` / `admin`.** Cámbiala al entrar por primera vez (pestaña **Usuarios**).

## Filosofía

- **Solo lectura.** Solo envía órdenes de consulta (`pwr`, `bat`, `stat`, `info`); nunca cambia la configuración del BMS.
- **Autosuficiente.** Unos 50 MB con todo dentro: programa en C++ estático, web y base de datos del histórico (VictoriaMetrics). Solo necesita el conversor de las baterías y, si quieres, un broker MQTT.
- **Robusta.** Cada respuesta de la consola se valida (eco de la orden, fin de comando, dirección, tabla completa) y los ciclos solo se aceptan si dos lecturas coinciden. Una batería que no responde no bloquea al resto y se recupera sola.
- **Datos útiles.** Totales del sistema, potencia, energía, capacidad real con el desgaste de cada módulo, desequilibrio de celdas y alarmas.
- **Integración sin trabajo.** Home Assistant crea solo los dispositivos y entidades.
- **Sencilla.** Web en español o inglés, con modo día/noche, para ordenador y móvil.

## Cómo funciona

```
Baterías ── consola RS232 ── conversor TCP/serie ──► Monitor Pylontech ──► Broker MQTT ──► Home Assistant
                                                          ├── Web :61616
                                                          └── Histórico de 1 año (dentro del contenedor)
```

- **`pwr`** (todas las baterías, cada pocos segundos): tensión, corriente, SOC, celdas extremas, temperaturas y estados del BMS.
- **`bat N`** (por turnos): detalle de las 15 celdas.
- **`stat N`** (al arrancar y cada 12 h): ciclos, SOH y contadores de protección.
- **`info N`** (con los ciclos): número de serie, firmware, modelo y capacidad nominal.

Con esto calcula los valores de cada batería y los totales del sistema, publica en MQTT cada 30 s, guarda un punto por minuto en el histórico y sirve la web (que lee los datos de la app cada 3 s, sin pasar por MQTT). `/api/health` alimenta el HEALTHCHECK de Docker y el topic `estado_app` pasa a `offline` si la app cae.

## Requisitos

- Puerto de **consola** (RS232) de la batería maestra conectado a un **conversor TCP/serie** en modo servidor (normalmente 115200 8N1).
- **Docker** en x86-64 o ARM64. Opcional: **broker MQTT** y **Home Assistant**.

## Instalación

```bash
mkdir -p /opt/pylontech/config /opt/pylontech/database
docker run -d --name pylontech-monitor --restart unless-stopped --stop-timeout 30 \
  -p 61616:61616 \
  -v /opt/pylontech/config:/app/config \
  -v /opt/pylontech/database:/app/database \
  -e TZ=Europe/Madrid \
  pajaropinto/pylontech_monitoring_x64_arm:latest
```

Docker Compose:

```yaml
services:
  pylontech-monitor:
    image: pajaropinto/pylontech_monitoring_x64_arm:latest
    container_name: pylontech-monitor
    restart: unless-stopped
    stop_grace_period: 30s
    ports:
      - "61616:61616"
    volumes:
      - /opt/pylontech/config:/app/config
      - /opt/pylontech/database:/app/database
    environment:
      - TZ=Europe/Madrid
```

| Volumen | Contenido |
|---|---|
| `/app/config` | `app_config.json` (configuración) y `users.json` (usuarios); se crean solos |
| `/app/database` | Histórico de las gráficas (se pierde si no está en un volumen) |

**Actualizar:** `docker compose pull && docker compose up -d`. Configuración, usuarios e histórico se conservan.

## Primeros pasos

1. Abre `http://IP-DEL-EQUIPO:61616` y entra con **`admin` / `admin`**.
2. **Usuarios → Cambiar mi contraseña.**
3. **Configuración**: número de baterías, IP y puerto del conversor; si usas MQTT, activa **Publicar en MQTT** y pon IP, puerto, usuario y contraseña del broker; elige el idioma. Pulsa **Salvar** (se aplica sin reiniciar).
4. En **Totales** verás datos en menos de un minuto; ciclos, SOH, número de serie y firmware tardan unos minutos más.
5. En Home Assistant aparecerán solos **Pylontech Sistema** y un **Pylontech Batería NN** por módulo.

## Uso de la web

Cabecera: usuario, **Salir**, botón **Auto / Día / Noche** (por navegador) e **indicador MQTT**: 🟢 activo · 🔴 error (el motivo al pasar el ratón) · ⚪ desactivado · 🟡 conectando.

- **Totales**: totales del sistema, tabla **Capacidad de las baterías** y una fila por batería.
- **Baterías**: tarjeta por módulo (S/N, firmware, V, A, SOC, desequilibrio, estado) con sus 15 celdas; celdas extremas resaltadas y celdas en alarma detalladas.
- **Gráficas**: sistema o una batería, periodos **1d 1w 1m 3m 6m 1y**; desde 1 semana, media con banda mín./máx.
- **Configuración** (solo admin) y **Usuarios**.

| Categoría | Puede |
|---|---|
| `admin` | Todo: datos, gráficas, configuración y usuarios |
| `user` | Ver Totales, Baterías y Gráficas, y cambiar su contraseña |

Contraseñas cifradas (PBKDF2-SHA256). 5 fallos bloquean el usuario 30 s; la sesión dura 8 h. **Si pierdes el acceso**: para el contenedor, borra `config/users.json` y arranca (vuelve `admin` / `admin`). La web va por HTTP; para acceso externo, ponla tras un proxy HTTPS (la cookie se marca segura con `X-Forwarded-Proto`).

## Configuración

Desde la pestaña **Configuración** o en `config/app_config.json`.

| Parámetro | Defecto | Descripción |
|---|---|---|
| `num_batteries` | 15 | Baterías (1–16) |
| `battery_tcp_ip` / `_port` | — | Conversor TCP/serie |
| `delay_between_batteries` | 2000 | Pausa entre órdenes (ms) |
| `delay_between_cycle_battery` | 5 | Revisión de configuración y pendientes (min) |
| `cycles_interval_hours` | 12 | Lectura de ciclos, SOH, S/N y firmware (h) |
| `cells_per_cycle` | 2 | Baterías con detalle de celdas por vuelta |
| `comm_alarm_failures` | 3 | Fallos seguidos para "sin comunicación" |
| `cell_imbalance_mv` | 50 | Alarma de desequilibrio (mV) |
| `soc_alarm_threshold` | 8 | Alarma de SOC (puntos sobre la mediana de su modelo) |
| `dod_percent` | 95 | Profundidad de descarga útil (%) |
| `mqtt_enabled` | `true` | Publicar en MQTT |
| `mqtt_broker_ip` / `_port` | — / 1883 | Broker MQTT |
| `mqtt_user` / `mqtt_password` | vacío | Credenciales MQTT |
| `mqtt_publish_interval_s` | 30 | Intervalo de publicación (s) |
| `mqtt_topic_base` | `homeassistant/pylon` | Topic base |
| `mqtt_discovery` / `_prefix` | `true` / `homeassistant` | Autodescubrimiento de HA |
| `mqtt_discovery_celdas` | `false` | Entidades por celda (~450) |
| `language` | `es` | Idioma de la web (`es` / `en`) |

La contraseña MQTT nunca llega al navegador; vacía al salvar = se conserva.

## MQTT y Home Assistant

| Topic (`BASE` = topic base) | Contenido |
|---|---|
| `BASE/total_system` | Totales: tensión, corriente, potencia, energía, temperatura, SOC, estado, capacidades, ciclos, SOH mínimo, alarmas |
| `BASE/total_battery` | `battery_N` por módulo: valores, S/N, firmware, modelo, alarmas |
| `BASE/batNN` | Las 15 celdas del módulo |
| `BASE/batNN/alarmas` | Celdas en alarma (solo si hay) |
| `BASE/batNN/estadisticas` | Retenido: ciclos, SOH, protecciones |
| `BASE/ciclos` | Retenido: ciclos de cada batería y máximo |
| `BASE/estado_app` | Retenido: `online` / `offline` |

Dispositivos de HA: **Pylontech Sistema** (totales, capacidades y alarmas) y **Pylontech Batería NN** (valores, S/N, firmware, modelo, alarmas, "Celdas en alarma" y "Celdas" con las 15 celdas en atributos; conviene excluirlo del recorder). Se marcan "no disponible" si la app cae. Los nombres MQTT y de entidades están siempre en español para no romper automatizaciones.

## Alarmas

`OK` / `ALARMA`; la **general** reúne todas.

- **Voltaje / Corriente / Temperatura**: alguna celda con estado distinto de `Normal`.
- **SOC**: el módulo se separa más de `soc_alarm_threshold` puntos de la mediana de los de su mismo modelo.
- **Desequilibrio**: celda más alta − más baja > `cell_imbalance_mv` (salvo por encima de 3,45 V).
- **BMS**: estado anómalo del propio módulo (alarma de sistema, tensión, temperatura, MOSFET).
- **Comunicación**: el módulo no responde `comm_alarm_failures` veces seguidas.

## Capacidad de las baterías

Con los datos del fabricante (US5000 = 4,8 kWh; US3000C = 3,552 kWh; 95 % de profundidad de descarga):

- **Ideal** = suma de nominales (V × Ah de `info`).
- **Real** = suma de nominal × `dod_percent` × SOH de cada módulo.
- **Restante** = real × SOC del sistema; **consumida** = real − restante.
- **% restante + % consumida** = 100 % (sobre la real).

## Solución de problemas

- Registro: `docker logs pylontech-monitor`. Estado: `http://IP-DEL-EQUIPO:61616/api/health`.
- Consola: `docker exec -it pylontech-monitor bash` (incluye `nano`, `curl`, `jq`, `htop`, `ping`, `dig`, `nc`, `mosquitto_sub` y `apt` → `apk`).
- Sin datos: revisa IP/puerto del conversor, parámetros serie y que nadie más use la consola.
- MQTT en rojo: pasa el ratón por el indicador para ver el motivo.
- SOH "-": algunos firmwares no lo calculan.

Licencia MIT.

---

# Pylontech Monitor — version 5.3

**English** · Spanish version above / versión en español más arriba

Monitoring of **Pylontech low-voltage lithium batteries** (US2000C, US3000C, US5000 and similar) through their **console port**, with its own web interface, one year of history, **MQTT** and **Home Assistant auto-discovery**. A single container for **x86-64 and ARM64** (Raspberry Pi).

- Source code and full documentation (GitHub): https://github.com/pajaropinto/pylontech_monitoring_x64_arm
- Image: `docker pull pajaropinto/pylontech_monitoring_x64_arm:latest`

> ⚠️ **Default web user and password: `admin` / `admin`.** Change it after your first login (**Users** tab).

## Philosophy

- **Read only.** It only sends query commands (`pwr`, `bat`, `stat`, `info`); it never changes the BMS settings.
- **Self-contained.** About 50 MB with everything inside: static C++ program, web interface and history database (VictoriaMetrics). It only needs the battery converter and, optionally, an MQTT broker.
- **Robust.** Every console reply is validated (command echo, end of command, address, complete table) and cycles are only accepted when two readings match. A battery that does not answer does not block the others and recovers on its own.
- **Useful data.** System totals, power, energy, real capacity including each module's wear, cell imbalance and alarms.
- **Effortless integration.** Home Assistant creates the devices and entities on its own.
- **Simple.** Web in Spanish or English, with day/night mode, for computer and phone.

## How it works

```
Batteries ── RS232 console ── TCP/serial converter ──► Pylontech Monitor ──► MQTT broker ──► Home Assistant
                                                            ├── Web :61616
                                                            └── 1-year history (inside the container)
```

- **`pwr`** (all batteries, every few seconds): voltage, current, SOC, extreme cells, temperatures and BMS states.
- **`bat N`** (in turns): detail of the 15 cells.
- **`stat N`** (at start-up and every 12 h): cycles, SOH and protection counters.
- **`info N`** (with the cycles): serial number, firmware, model and nominal capacity.

From this it calculates each battery's values and the system totals, publishes to MQTT every 30 s, stores one point per minute in the history and serves the web interface (which reads the data from the app every 3 s, not through MQTT). `/api/health` feeds the Docker HEALTHCHECK and the `estado_app` topic switches to `offline` if the app stops.

## Requirements

- **Console** port (RS232) of the master battery connected to a **TCP/serial converter** in server mode (usually 115200 8N1).
- **Docker** on x86-64 or ARM64. Optional: **MQTT broker** and **Home Assistant**.

## Installation

```bash
mkdir -p /opt/pylontech/config /opt/pylontech/database
docker run -d --name pylontech-monitor --restart unless-stopped --stop-timeout 30 \
  -p 61616:61616 \
  -v /opt/pylontech/config:/app/config \
  -v /opt/pylontech/database:/app/database \
  -e TZ=Europe/Madrid \
  pajaropinto/pylontech_monitoring_x64_arm:latest
```

Docker Compose:

```yaml
services:
  pylontech-monitor:
    image: pajaropinto/pylontech_monitoring_x64_arm:latest
    container_name: pylontech-monitor
    restart: unless-stopped
    stop_grace_period: 30s
    ports:
      - "61616:61616"
    volumes:
      - /opt/pylontech/config:/app/config
      - /opt/pylontech/database:/app/database
    environment:
      - TZ=Europe/Madrid
```

| Volume | Contents |
|---|---|
| `/app/config` | `app_config.json` (settings) and `users.json` (users); created automatically |
| `/app/database` | Chart history (lost if not on a volume) |

**Update:** `docker compose pull && docker compose up -d`. Settings, users and history are kept.

## Getting started

1. Open `http://MACHINE-IP:61616` and log in with **`admin` / `admin`**.
2. **Users → Change my password.**
3. **Settings**: number of batteries, converter IP and port; if you use MQTT, enable **Publish to MQTT** and enter the broker IP, port, user and password; choose the language. Click **Save** (applied without restarting).
4. **Totals** shows data in less than a minute; cycles, SOH, serial number and firmware take a few more minutes.
5. In Home Assistant, **Pylontech Sistema** and one **Pylontech Batería NN** per module appear on their own.

## Using the web interface

Header: user, **Log out**, **Auto / Day / Night** button (per browser) and **MQTT indicator**: 🟢 active · 🔴 error (hover for the reason) · ⚪ disabled · 🟡 connecting.

- **Totals**: system totals, **Battery capacity** table and one row per battery.
- **Batteries**: one card per module (S/N, firmware, V, A, SOC, imbalance, status) with its 15 cells; extreme cells highlighted and cells in alarm detailed.
- **Charts**: system or one battery, periods **1d 1w 1m 3m 6m 1y**; from 1 week, average with min/max band.
- **Settings** (admin only) and **Users**.

| Role | Can |
|---|---|
| `admin` | Everything: data, charts, settings and users |
| `user` | View Totals, Batteries and Charts, and change their password |

Passwords hashed (PBKDF2-SHA256). 5 failures lock the user for 30 s; sessions last 8 h. **If you lose access**: stop the container, delete `config/users.json` and start it (`admin` / `admin` is back). The web uses HTTP; for external access, put it behind an HTTPS proxy (the cookie is marked secure with `X-Forwarded-Proto`).

## Settings

From the **Settings** tab or in `config/app_config.json`.

| Parameter | Default | Description |
|---|---|---|
| `num_batteries` | 15 | Batteries (1–16) |
| `battery_tcp_ip` / `_port` | — | TCP/serial converter |
| `delay_between_batteries` | 2000 | Pause between commands (ms) |
| `delay_between_cycle_battery` | 5 | Settings and pending check (min) |
| `cycles_interval_hours` | 12 | Cycles, SOH, S/N and firmware reading (h) |
| `cells_per_cycle` | 2 | Batteries with cell detail per round |
| `comm_alarm_failures` | 3 | Consecutive failures for "no communication" |
| `cell_imbalance_mv` | 50 | Imbalance alarm (mV) |
| `soc_alarm_threshold` | 8 | SOC alarm (points from the median of its model) |
| `dod_percent` | 95 | Usable depth of discharge (%) |
| `mqtt_enabled` | `true` | Publish to MQTT |
| `mqtt_broker_ip` / `_port` | — / 1883 | MQTT broker |
| `mqtt_user` / `mqtt_password` | empty | MQTT credentials |
| `mqtt_publish_interval_s` | 30 | Publish interval (s) |
| `mqtt_topic_base` | `homeassistant/pylon` | Base topic |
| `mqtt_discovery` / `_prefix` | `true` / `homeassistant` | HA auto-discovery |
| `mqtt_discovery_celdas` | `false` | Per-cell entities (~450) |
| `language` | `es` | Web language (`es` / `en`) |

The MQTT password never reaches the browser; empty when saving = kept.

## MQTT and Home Assistant

| Topic (`BASE` = base topic) | Contents |
|---|---|
| `BASE/total_system` | Totals: voltage, current, power, energy, temperature, SOC, status, capacities, cycles, minimum SOH, alarms |
| `BASE/total_battery` | `battery_N` per module: values, S/N, firmware, model, alarms |
| `BASE/batNN` | The module's 15 cells |
| `BASE/batNN/alarmas` | Cells in alarm (only if any) |
| `BASE/batNN/estadisticas` | Retained: cycles, SOH, protections |
| `BASE/ciclos` | Retained: cycles of each battery and maximum |
| `BASE/estado_app` | Retained: `online` / `offline` |

HA devices: **Pylontech Sistema** (totals, capacities and alarms) and **Pylontech Batería NN** (values, S/N, firmware, model, alarms, "Celdas en alarma" and "Celdas" with the 15 cells as attributes; best excluded from the recorder). They become "unavailable" if the app stops. MQTT and entity names are always in Spanish so automations never break.

## Alarms

`OK` / `ALARMA`; the **general** alarm combines all.

- **Voltage / Current / Temperature**: any cell with a state other than `Normal`.
- **SOC**: the module moves more than `soc_alarm_threshold` points from the median of its model.
- **Imbalance**: highest − lowest cell > `cell_imbalance_mv` (except above 3.45 V).
- **BMS**: abnormal state of the module itself (system alarm, voltage, temperature, MOSFET).
- **Communication**: the module fails to answer `comm_alarm_failures` times in a row.

## Battery capacity

Using manufacturer data (US5000 = 4.8 kWh; US3000C = 3.552 kWh; 95 % depth of discharge):

- **Ideal** = sum of nominals (V × Ah from `info`).
- **Real** = sum of nominal × `dod_percent` × SOH of each module.
- **Remaining** = real × system SOC; **used** = real − remaining.
- **% remaining + % used** = 100 % (of the real capacity).

## Troubleshooting

- Log: `docker logs pylontech-monitor`. Status: `http://MACHINE-IP:61616/api/health`.
- Shell: `docker exec -it pylontech-monitor bash` (includes `nano`, `curl`, `jq`, `htop`, `ping`, `dig`, `nc`, `mosquitto_sub` and `apt` → `apk`).
- No data: check the converter IP/port, serial settings and that nobody else is using the console.
- MQTT in red: hover over the indicator to see why.
- SOH "-": some firmware versions do not calculate it.

MIT licence.
