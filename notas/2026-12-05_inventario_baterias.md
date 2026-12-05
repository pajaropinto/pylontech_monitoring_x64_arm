# Inventario de baterías (orden `info N` de la consola, solo lectura) — 2026-12-05

| Bat | Modelo | Nº de serie (Barcode) | Firmware principal | Soft | Boot | Placa | Fecha firmware | Especificación | Desc. máx. |
| - | - | - | - | - | - | - | - | - | - |
| 1 | US5000 | Y240920C50340300 | B69.25.0.0 | V2.0 | V1.0 | V10R04 | 2024-05-13 | 48V/100AH | 105 A |
| 2 | US5000 | Y240920C50340306 | B69.25.0.0 | V2.0 | V1.0 | V10R04 | 2024-05-13 | 48V/100AH | 105 A |
| 3 | US5000 | Y240321C50590014 | B69.20.1.1 | V1.9 | V1.0 | V10R04 | 2024-02-01 | 48V/100AH | 105 A |
| 4 | US5000 | Y240306C50140493 | B69.20.1.1 | V1.9 | V1.0 | V10R04 | 2024-02-01 | 48V/100AH | 105 A |
| 5 | US5000 | Y240601C50730859 | B69.25.0.0 | V2.0 | V1.0 | V10R04 | 2024-05-13 | 48V/100AH | 105 A |
| 6 | US5000 | Y230106C50172861 | B69.16.0.0 | V1.3 | V1.0 | V10R04 | 2022-08-10 | 48V/100AH | 100 A |
| 7 | US5000 | Y240827C51590133 | B69.25.0.0 | V2.0 | V1.0 | V10R04 | 2024-05-13 | 48V/100AH | 105 A |
| 8 | US5000 | Y230207C50480821 | B69.16.0.0 | V1.3 | V1.0 | V10R04 | 2022-08-10 | 48V/100AH | 100 A |
| 9 | US5000 | Y240727C50860379 | B69.25.0.0 | V2.0 | V1.0 | V10R04 | 2024-05-13 | 48V/100AH | 105 A |
| 10 | US5000 | Y240804C50010253 | B69.25.0.0 | V2.0 | V1.0 | V10R04 | 2024-05-13 | 48V/100AH | 105 A |
| 11 | US3000C | PPTCR05101705321 | B68.5.0.0 | V2.8 | V2.1 | V10R04 | 2022-09-02 | 48V/74AH | 90 A |
| 12 | US3000C | PPTCR05101705324 | B68.5.0.0 | V2.8 | V2.1 | V10R04 | 2022-09-02 | 48V/74AH | 90 A |
| 13 | US3000C | PPTCR05101605266 | B68.5.0.0 | V2.8 | V2.0 | V10R04 | 2022-09-02 | 48V/74AH | 90 A |
| 14 | US3000C | PPTCR05101605278 | B68.5.0.0 | V2.8 | V2.0 | V10R04 | 2022-09-02 | 48V/74AH | 90 A |
| 15 | US3000C | PPTCR05101605267 | B68.5.0.0 | V2.8 | V2.0 | V10R04 | 2022-09-02 | 48V/74AH | 90 A |


Todas: fabricante Pylon, 15 celdas, consola a 115200, puerto EPON a 1200, Customer Ver.ID STD. Los módulos que dan `SOH : 0` en `stat` (6, 8 y 11–15) son justo los de firmware 2022 (B69.16 y B68.5). Respuesta completa de cada orden: ver `consola/2026-12-05_info_1-15.txt`.


## Firmware más reciente encontrado (búsqueda web 2026-12-05, sin confirmación oficial de Pylontech)

- **US5000** (baterías 1–10; serie con "C5" en posiciones 8–9 y placa NF4.E3): la versión más alta documentada públicamente es **B69.25.0.0 / V2.0 (2024-05-13)**, la que ya tienen 1, 2, 5, 7, 9 y 10. Un foro (Power Forum) menciona una "V2.3" para series C5 y placa E3 (no verificada). La guía de Pylontech: para series "C5" usar el .zip completo con BatteryView ≥ 3.0.28. Descarga en el distribuidor Effekta (página "Firmware update for US5000", actualizada 2026-03-19, sin número de versión visible).
- **US3000C** (baterías 11–15; firmware B68.5.0.0 / V2.8, 2022): la versión citada como actual es **V3.1** (un usuario la ve como B68.11.0.0); también circulan B68.6 y B68.8. Effekta "Firmware update for US2000C, 3000C" (actualizada 2026-01-27). **Ojo**: firmware de chip nuevo y viejo no son intercambiables (el nº de serie lo indica; un firmware equivocado inutiliza la batería). Nuestras series (PPTCR…) no siguen el formato de esa nota: confirmar con el distribuidor.
- Recomendación: pedir los ficheros oficiales a Pylontech/distribuidor con los números de serie; no usar ficheros de foros.

## US3000C: qué chip y qué firmware (2026-12-05, con la nota de Effekta de 2022-03-01 y las etiquetas físicas comprobadas por Fernan)

- Posiciones 8–9 del número de serie: **"10"** en las cinco (PPTCR05**10**1…), no "E2" ni "C3" → **chip antiguo**.
- Lo confirma el firmware que llevan: V2.8 (rama `us_c_V2.x` del chip antiguo); el chip nuevo lleva la rama `US_C_NT_V1.x` / `US_E2C3`.
- Firmware adecuado: rama **chip antiguo**. Según la respuesta de soporte de Pylontech citada en Power Forum: no E2/C3 → `US_C_V3.1_Crc.bin` (E2/C3 → `US_E2C3_V2.5_Crc.bin`). Tablas más antiguas (Effekta/offgridtec, paquete "NT1.7+2.8") daban V2.8 como última del chip antiguo, que es la que ya tienen.
- **Nunca** instalar ficheros `NT_V1.x` ni `E2C3` en estas baterías (las inutiliza). Pedir confirmación del fichero `US_C_V3.1` al distribuidor antes de actualizar.

## Paquetes de Effekta que tiene Fernan (`Escritorio/FIRMWARE/US3000C/`, revisados 2026-12-05, sin instalar nada)

- `Firmwareupdate-Pylontech-US2000_3000-V6_1.zip` → contiene `US2000_C3000C_C_V3.1&E2_2.5.zip` (dentro: `US_C_V3.1_Crc.bin` chip antiguo y `US_E2_V2.5_Crc.bin` chip nuevo), `UpdateTool V1.0.10_3.zip` e instrucciones (alemán). **Es el adecuado para las US3000C**: cargar el zip interior **sin descomprimir** en el Update Tool, que detecta el chip y aplicará la V3.1.
- `Firmwareupdate-Pylontech-US2000_3000_Typ-D_V7.zip` → añade `US_D_NT_V1.5_Crc.bin`, que es para la serie **Typ D** (US2000D/US3000D): **no** sirve para las US3000C.
- La tabla de Effekta (V6/V7) da para US5000 con "C5" en las posiciones 8–9 (nuestras 1–10, placa E3) el fichero `US_E3_V2.3_Crc.bin` (las nuestras van con V2.0).
- Requisitos según Effekta: PC con Windows, Update Tool V1.0.10, conversor USB–RS232 (no todos funcionan) y cable SubD9–RJ45 al puerto Console de cada batería. Effekta indica consultar con el distribuidor antes (garantía).
