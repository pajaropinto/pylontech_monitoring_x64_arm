# Actualizar el firmware de las baterías Pylontech — paso a paso (2026-12-05)

Basado en las instrucciones de Effekta incluidas en los paquetes ("Firmwareupdate Pylontech US2000_3000 V6_0.pdf") y en el inventario `2026-12-05_inventario_baterias.md`. Effekta pide consultar con el distribuidor antes de actualizar (garantía).

## 0. Qué firmware va en cada batería (no mezclar NUNCA)

| Baterías | Modelo | Fichero que se carga en el Update Tool |
|---|---|---|
| 1 a 10 | US5000 (serie "C5", placa E3) | `US_E3_V2.3_Crc.bin` (carpeta `FIRMWARE/US5000/`) |
| 11 a 15 | US3000C (chip antiguo) | `US2000_C3000C_C_V3.1&E2_2.5.zip` **sin descomprimir** (carpeta `FIRMWARE/US3000C/`, dentro de `Firmwareupdate-Pylontech-US2000_3000-V6_1.zip`) |

Antes de pulsar "Program", mira la ventana del Update Tool: si dice US5000, el fichero tiene que ser el de US5000; si dice US3000C, el zip de US3000C.

## 1. Material

- Portátil con **Windows**.
- Conversor **USB–RS232** (Effekta avisa de que no todos funcionan con el Update Tool; si no conecta, probar otro, p. ej. con chip FTDI).
- Cable **SubD9 hembra → RJ45** para el puerto "Console" de las baterías serie C y US5000 (Effekta nº pyWI0SFC048M20). Pines del SubD: 2 = Tx, 3 = Rx, 5 = GND.
- Los dos paquetes de firmware y el **Update Tool V1.0.10_3** (viene dentro de los paquetes, en un zip: descomprimir solo el Update Tool).

## 2. Preparación (el día antes o una hora antes)

1. Elegir un día **soleado, a media mañana**, con las baterías **entre 40 % y 80 %** y **consumo bajo** en casa (nada de termo, estufas, horno).
2. Pasar el firmware y el Update Tool al portátil Windows. Descomprimir **solo** el Update Tool. El zip de US3000C se deja como está.
3. Instalar el driver del conversor USB–RS232 y comprobar en el Administrador de dispositivos que aparece un puerto COM.
4. Avisar a Claude: anota el estado de cada batería (`info`) para comparar después. Las lecturas en Home Assistant mostrarán alarmas de comunicación mientras dure: es normal.

## 3. Orden

1. **Una US5000 de prueba**: la **10** (ya tiene V2.0, es la que menos cambia).
2. Si va bien: **2, 3, 4, 5, 7, 9**.
3. **6 y 8** (las más antiguas, V1.3) — mejor con la confirmación del distribuidor.
4. **US3000C**: 11, 12, 13, 14, 15.
5. **La 1, la última**: es la maestra (habla con los inversores y en su puerto Console está el conversor de la app de monitorización).

**Una batería cada vez.** Entre una y otra, esperar 5 minutos y comprobar que la anterior está bien.

## 4. Actualizar UNA batería

1. Localizar la batería por su número de serie en la etiqueta frontal (para no equivocarse de módulo).
2. Enchufar el cable RJ45 en su puerto **Console** (solo es comunicación de baja tensión; **no tocar** los cables de potencia, el interruptor ni el disyuntor).
   - En la batería 1, antes hay que **desenchufar el cable del conversor TCP/serie** de la app (volverlo a enchufar al terminar).
3. Conectar el otro extremo al conversor USB–RS232 y al portátil.
4. La batería se deja **encendida y funcionando** dentro del banco, como está.
5. Abrir **Update Tool**. El puerto y la velocidad se ponen solos.
6. Pulsar **Connect**. En la ventana deben salir los datos de la batería (modelo, número de serie, versión). **Comprobar que el número de serie es el de la batería que quieres** y que el modelo coincide con el fichero.
7. **Browse** → elegir el fichero correcto de la tabla del punto 0.
8. Comprobar que el "File Path" muestra el fichero correcto.
9. Pulsar **Program**. Ver avanzar la barra "Progress". **No tocar nada, no desenchufar, no apagar** mientras avanza (unos minutos).
10. Cuando salga **"Update is finished"** y el botón **Complete**: pulsar **Disconnect** y luego **Complete**.
11. La batería se reinicia sola. Esperar a que sus LEDs vuelvan a la normalidad (sin ALM en rojo).
12. Desenchufar el cable y pasar a la siguiente (o, si era la 1, volver a enchufar el cable del conversor TCP).

## 5. Comprobación después de cada batería

- LEDs normales, sin alarma.
- En la web de la app / Home Assistant: la batería vuelve a comunicar en 1–2 minutos con voltaje y SOC parecidos a sus vecinas.
- Claude puede leer `info N` (solo lectura) para confirmar la versión nueva.

## 6. Si algo va mal

- **No conecta**: revisar el COM, el cable (RJ45 en "Console", no en "Link" ni "CAN/RS485") y probar otro conversor USB–RS232.
- **Se corta a mitad**: **no apagar la batería**. Volver a Connect y repetir Program con el mismo fichero. Si no responde, dejarla como está y llamar al distribuidor.
- **Alarma de comunicación en los inversores** al tocar la batería 1: es por la desconexión momentánea; debe desaparecer al terminar. Si persiste, avisar.
- Ante cualquier duda: parar, no seguir con la siguiente batería.

## 7. Al terminar todas

- Claude repite el inventario (`info` de las 15) y revisa el log de la app: 15 baterías comunicando, sin alarmas nuevas.
- Comprobar si ahora las baterías 6, 8 y 11–15 dan SOH (con firmware nuevo deberían calcularlo).
