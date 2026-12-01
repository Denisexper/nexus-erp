# Guía de Pruebas — ERS v1.1, Traslados/Flota (Fases 1-3)

Complementa a `docs/qa/GUIA_PRUEBAS.md` (que llega hasta ERS v0.8 y todavía
dice que Traslados/Vehículos/Conductores están "fuera de alcance" — ya no es
cierto). Esta guía cubre **solo** lo nuevo de ERS v1.1 cap. 6.9:
Flota (Fase 1), Ubicaciones unificadas (Fase 2) y Traslados con máquina de
estados ampliada y doble movimiento (Fase 3). Fases 4-7 del plan
(`docs/PLAN-v1.1-traslados-vehiculos.md`) — permisos granulares, kardex en
tránsito, QA final — todavía no están construidas.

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

---

Pendiente explícitamente fuera de esta guía (Fases 4-7 del plan, todavía sin
construir): permisos granulares por acción (`inventory.transfer.authorize`,
`.dispatch`, `.receive`, `.discrepancy`), vista de "mercancía en tránsito"
por vehículo/lote, y el rol real "Encargado de Logística".
