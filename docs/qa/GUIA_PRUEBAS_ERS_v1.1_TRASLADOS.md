# Guía de Pruebas — ERS v1.1, Traslados/Flota (Fases 1-6)

Complementa a `docs/qa/GUIA_PRUEBAS.md` (que llega hasta ERS v0.8 y todavía
dice que Traslados/Vehículos/Conductores están "fuera de alcance" — ya no es
cierto). Esta guía cubre **solo** lo nuevo de ERS v1.1 cap. 6.9:
Flota (Fase 1), Ubicaciones unificadas (Fase 2), Traslados con máquina de
estados ampliada y doble movimiento (Fase 3), permisos granulares + rol
"Encargado de Logística" (Fase 4), Kardex/consultas en tránsito (Fase 5), y
el Detalle con stepper de Traslados (Fase 6). Solo queda la Fase 7 del plan
(`docs/PLAN-v1.1-traslados-vehiculos.md`) — QA final — todavía sin hacer.

Igual que la guía general: marca cada casilla a mano, y síguelas en orden —
Traslados no se puede probar sin Flota, y Flota necesita al menos una
sucursal/empresa ya creada.

## 0. Qué cambió y por qué (para entender lo que vas a probar)

El ERS v1.1 obliga a que un traslado se mueva en **dos tramos** (4
movimientos de Kardex en total): al despachar, el origen sale y el vehículo
"recibe"; al recibir, el vehículo "entrega" y el destino recibe. Esto es
new — hasta hace unos días el sistema movía todo de una sola vez, al recibir
(1 solo movimiento). Por eso la máquina de estados también creció:

```
DRAFT → AUTHORIZED → IN_TRANSIT → PARTIALLY_RECEIVED → RECEIVED
                                        ├─ WITH_DISCREPANCY (reportar/resolver)
                                        └─ CANCELLED (solo antes de despachar)
```

Si ves un traslado viejo (de antes de esta fase) con estado `received`, es
normal — ese estado existe en ambos modelos y no necesitó migración. Pero no
va a tener vehículo/conductor asignado ni `quantityRequested` en sus líneas:
es dato histórico, no un bug.

## 1. Fase 1 — Empleados y Vehículos

Ya construido y en `main` hace unos días; esta sección es para confirmarlo
antes de depender de él en Traslados.

- [ ] Crear un empleado (conductor) con DUI en formato `########-#`. Probar un DUI mal formado — debe rechazar.
- [ ] Crear un segundo empleado con el mismo DUI — debe rechazar (duplicado).
- [ ] Crear un vehículo asignándole ese empleado como responsable. Repetir la misma placa en otro vehículo — debe rechazar.
- [ ] Crear un vehículo con año fuera de rango (antes de 1980 o más de un año en el futuro) — debe rechazar.
- [ ] Desactivar el empleado responsable de un vehículo activo. Confirmar que el vehículo sigue existiendo (no se desactiva en cascada) pero que no se puede asignar como conductor de un traslado nuevo mientras esté inactivo.
- [ ] Confirmar que "Flota" (Empleados + Vehículos) aparece en el sidebar solo con los permisos `employees.view`/`vehicles.view`.

## 2. Fase 2 — Ubicaciones unificadas (verificación indirecta)

Esta fase es casi invisible desde la UI a propósito — internamente cambió
cómo se guarda la relación lote↔ubicación, pero el contrato de la API y el
frontend no cambiaron. Lo que hay que confirmar es que **nada que ya
funcionaba se rompió**:

- [ ] Asignar un lote recién comprado a una ubicación (flujo normal de recepción). Confirmar que el Kardex muestra el movimiento con la ubicación correcta.
- [ ] Ver el detalle de una ubicación (ícono de ojo en Ubicaciones) y confirmar que muestra el lote/cantidad correctos.
- [ ] Hacer un ajuste manual de inventario (alta o baja) sobre un lote ya ubicado. Confirmar que el saldo y el Kardex reflejan el ajuste.
- [ ] Repetir cualquiera de los tres puntos anteriores sobre una ubicación que **nunca** tuvo movimiento — debe mostrar "sin existencias", nunca un error 500.

> Si algo de esto falla, es un regreso de la Fase 2 (la migración del
> wrapper `InventoryLocation`), no de Traslados.

## 3. Fase 3 — Traslados: flujo completo feliz

Con un lote ya ubicado en un almacén de origen (Fase 2/Kardex) y al menos un
vehículo + conductor activos (Fase 1):

- [ ] **Crear** un traslado: almacén origen, almacén destino, una o más líneas con lote + ubicación origen + ubicación destino + cantidad **solicitada**. Debe quedar en `Borrador` (DRAFT). Confirmar que el Kardex **no** registra nada todavía.
- [ ] **Autorizar** el traslado. Pasa a `Autorizado` (AUTHORIZED). Sigue sin tocar inventario.
- [ ] **Despachar**: ahora sí se pide vehículo y conductor (y se puede ajustar la cantidad a despachar por línea, por si ya no hay el stock que se solicitó). Pasa a `En tránsito` (IN_TRANSIT).
  - [ ] Confirmar en el Kardex que aparecen **2 movimientos** por línea: salida en el origen, entrada "en el vehículo" (vas a verlo como una ubicación nueva ligada al vehículo, no a un almacén).
  - [ ] Confirmar que el saldo del origen bajó exactamente la cantidad despachada.
- [ ] **Recibir** todo de una vez (sin tocar las cantidades sugeridas). Pasa a `Recibido` (RECEIVED).
  - [ ] Confirmar 2 movimientos más por línea: salida del vehículo, entrada en el destino.
  - [ ] Confirmar que el saldo del destino subió exactamente lo recibido, y que en total son **4 movimientos** por línea entre despacho y recepción (RN-INV-008).

## 4. Recepción parcial (lo verdaderamente nuevo de esta fase)

- [ ] Crear y despachar un traslado como en la sección 3.
- [ ] Al recibir, reducir la cantidad de una línea por debajo de lo despachado. El traslado debe quedar en `Recibido parcial` (PARTIALLY_RECEIVED), no en `Recibido`.
- [ ] Abrir de nuevo "Recibir" sobre ese mismo traslado — debe mostrarte **solo lo que sigue pendiente** (no lo ya recibido otra vez).
- [ ] Recibir el resto. Ahora sí pasa a `Recibido`.
- [ ] Repetir todo el ciclo pero haciendo 3 recepciones parciales en vez de 2, para confirmar que el acumulado no se descuadra.

**Qué NO debería pasar:** que el campo "pendiente" alguna vez muestre más de
lo que se despachó, o que una segunda recepción vuelva a sumar lo que ya
estaba recibido (eso duplicaría stock en el destino).

## 5. Discrepancia (reportar y resolver)

- [ ] Con un traslado `En tránsito` o `Recibido parcial`, reportar una discrepancia (cualquier nota). Pasa a `Discrepancia` (WITH_DISCREPANCY).
- [ ] **Reanudar**: vuelve a `En tránsito` o `Recibido parcial` (según lo que ya se había recibido antes de la discrepancia) — el inventario no se toca.
- [ ] Reportar otra discrepancia y esta vez **dar por perdida** la mercancía pendiente.
  - [ ] Confirmar que se genera un ajuste real (Kardex) que descuenta lo que quedaba en el vehículo — esto es un cambio de comportamiento a propósito: antes no pasaba nada porque nada había salido del origen; ahora sí salió al despachar, así que si se pierde hay que sacarlo de los libros de verdad.
  - [ ] Confirmar que el origen **no** se revierte (ya salió al despachar, se pierde lo que estaba en el vehículo, no lo que había en el almacén).
  - [ ] El traslado se queda visualmente en `Discrepancia` — no hay un estado "cerrado por pérdida" aparte en el ERS. Es el comportamiento esperado, no un bug.
- [ ] Intentar dar por perdida la mercancía **dos veces** sobre el mismo traslado — debe rechazar (ya se resolvió una vez).

## 6. Vehículo ocupado (RN-INV-009)

- [ ] Despachar el Traslado A con el Vehículo X. Mientras A siga `En tránsito`/`Recibido parcial`/con una discrepancia sin resolver, intentar despachar un Traslado B con el mismo Vehículo X — debe rechazar.
- [ ] Cerrar A (recibirlo completo, o dar por perdida su discrepancia). Confirmar que el Vehículo X **ya se puede** asignar a un traslado nuevo.

> Este último punto (el vehículo se libera después de un "dar por perdida")
> fue un bug real que encontramos y corregimos durante esta fase — vale la
> pena confirmarlo con cuidado.

## 7. Cancelar

- [ ] Cancelar un traslado en `Borrador` — debe funcionar sin pedir nada más.
- [ ] Cancelar un traslado en `Autorizado` — debe funcionar igual.
- [ ] Intentar cancelar un traslado `En tránsito` o más adelante — debe rechazar (ya se movió inventario, no se puede cancelar, solo reportar discrepancia).
- [ ] Confirmar que cancelar nunca toca el Kardex ni los saldos (nada se despachó todavía en esos dos estados).

## 8. Checklist rápido de cierre

- [ ] Los 7 estados (`Borrador/Autorizado/En tránsito/Recibido parcial/Recibido/Discrepancia/Cancelado`) se ven con una etiqueta y color distintos en el listado.
- [ ] Los botones de acción en el listado cambian correctamente según el estado (nunca aparece "Despachar" en un traslado ya despachado, por ejemplo).
- [ ] La Bitácora registra cada transición (crear/autorizar/despachar/recibir/discrepancia/resolver/cancelar) con el usuario y la fecha correctos.
- [ ] Todo lo de esta guía se probó con al menos 2 productos/lotes distintos en el mismo traslado, no solo con uno — para descartar que algo funcione "por casualidad" con una sola línea.

## 9. Fase 4 — Permisos granulares y rol "Encargado de Logística"

El permiso único `inventory.transfer` ya no cubre autorizar/despachar/recibir/
discrepancia — cada acción tiene su propia clave (`inventory.transfer.authorize`,
`.dispatch`, `.receive`, `.discrepancy`). `inventory.transfer` sigue siendo el
permiso "paraguas" de listar/crear/cancelar. También se agregaron
`inventory.view` (lectura general de existencias, alternativa a
`inventory.lots.view`) e `inventory.receive` (alternativa formal a
`purchases.create` para registrar una recepción de compra).

- [ ] Abrir **Roles** y confirmar que el catálogo de permisos muestra las 4 claves nuevas de Traslados bajo el recurso `inventory`, más `inventory.view` e `inventory.receive`.
- [ ] Confirmar que el rol **Encargado de Logística** aparece ya creado (se siembra solo al reiniciar el backend) con: `inventory.transfer`, las 4 claves granulares, `inventory.view`, `inventory.kardex.view`, `vehicles.view`, `employees.view`.
- [ ] Crear un usuario de prueba con el rol Encargado de Logística. Confirmar que ve el sidebar de Traslados/Lotes pero **no** ve Compras, Flota (CRUD), Roles ni Usuarios.
- [ ] Con ese usuario: autorizar, despachar, recibir y reportar/resolver una discrepancia — las 4 acciones deben funcionar.
- [ ] Editar el rol Encargado de Logística desde la UI y quitarle solo `inventory.transfer.dispatch`. Confirmar que el botón "Despachar" desaparece del listado para ese usuario y que, si se intenta igual por API, responde 403.
- [ ] Confirmar que un usuario con el rol **admin** sigue pudiendo hacer las 4 acciones sin tocarle nada (se resincroniza solo con cada permiso nuevo).
- [ ] En **Compras → Registrar recepción**: confirmar que un usuario con *solo* `inventory.receive` (sin `purchases.create`) puede registrar una recepción contra una orden aprobada.

## 10. Fase 5 — Kardex y mercancía en tránsito

- [ ] Despachar un traslado (queda `En tránsito`/`Recibido parcial`). Abrir el detalle (👁️) del vehículo asignado en **Flota → Vehículos** y confirmar que la sección "Mercancía en tránsito" muestra el lote, producto y cantidad que todavía está en el vehículo.
- [ ] Recibir ese traslado por completo. Confirmar que la sección "Mercancía en tránsito" del vehículo queda vacía.
- [ ] En **Kardex**, usar el nuevo filtro de vehículo (mientras el traslado anterior sigue en tránsito) y confirmar que muestra los 2 movimientos del despacho (origen OUT, vehículo IN) con la columna de ubicación en azul como "En tránsito · <placa>".
- [ ] Confirmar que filtrar el Kardex por el almacén de destino (sin filtro de vehículo) **no** incluye esos movimientos de tránsito — siguen apareciendo solo al filtrar por vehículo, nunca mezclados con la vista por almacén.
- [ ] Un usuario con el rol Encargado de Logística debe poder ver "Mercancía en tránsito" del vehículo (tiene `inventory.transit.view`); un usuario sin ese permiso no debe ver la sección (ni el filtro le sirve de nada, aunque lo use, por diseño el resto del Kardex sigue abierto con `inventory.kardex.view`).
- [ ] Probar `GET /inventory/cost-averages` (todavía sin pantalla propia — es solo API por ahora) con un usuario admin: debe devolver costo promedio, cantidad y valor por producto, más `reconciled`/`actualQuantity` por fila.

> **Hallazgo real durante esta fase, no corregido todavía:** al correr la
> reconciliación contra los datos reales de `qa-distribuciones`, el producto
> "Mackbook" (TEST-2026) salió `reconciled: false` — `inventory_cost_averages`
> dice 12 unidades, pero la suma real de `inventory_location_details` da 16,
> y el propio Kardex de ese lote (sumando sus movimientos) da 15. Los tres
> números no coinciden entre sí. Todos los movimientos involucrados están
> fechados 2026-11-01, el mismo día de la sesión de Fase 2 (unificación de
> ubicaciones) — todo apunta a datos de prueba de esa sesión que quedaron a
> medio limpiar, no a un bug de esta fase. Antes de confiar en la
> reconciliación para datos reales, vale la pena que decidas si limpiar ese
> lote de prueba o investigarlo más a fondo.

## 11. Fase 6 — Detalle con stepper de Traslados

- [ ] Abrir el 👁️ Detalle de un traslado en `Borrador`. Confirmar que el stepper muestra "Crear" en verde (hecho) y "Autorizar" resaltado en azul (paso actual), con "Despachar"/"Recibir" en gris.
- [ ] Autorizarlo y volver a abrir el Detalle: "Autorizar" pasa a verde, "Despachar" queda resaltado.
- [ ] Despacharlo y volver a abrir: "Despachar" pasa a verde, "Recibir" queda resaltado. Confirmar que ya aparecen vehículo y conductor en "Información general", y la fecha de despacho en "Fechas de cada paso".
- [ ] Recibirlo parcialmente: el paso "Recibir" se pinta ámbar en vez de verde/azul (ni hecho ni pendiente, a medias). Recibirlo por completo: pasa a verde.
- [ ] Provocar una discrepancia: el paso "Recibir" se pinta coral y aparece el aviso "tiene una discrepancia sin resolver" arriba del stepper. Resolverla con "dar por perdida": el aviso cambia a "ya resuelta".
- [ ] Cancelar un traslado en `Borrador` y abrir su Detalle: aparece el aviso gris de cancelado, con el stepper mostrando solo "Crear" en verde (nunca llegó a autorizarse).
- [ ] Confirmar que las líneas del traslado (sección inferior) muestran producto, lote, ubicación origen→destino, y las 3 cantidades (solicitado/despachado/recibido) correctas en cualquier estado.
- [ ] El botón 👁️ debe estar visible para cualquiera con acceso a la página (no depende de un permiso granular aparte — es solo lectura de lo que `inventory.transfer` ya permite ver en la lista).

**No verificado en navegador todavía** (ver nota de cabecera de este
archivo) — el build de producción pasó limpio pero nadie lo abrió en Chrome
todavía. Confirmar los 8 puntos de arriba es justo lo que falta.

---

Pendiente explícitamente fuera de esta guía (Fase 7 del plan, todavía sin
hacer): el pase final de QA manual de todo el bloque v1.1.
