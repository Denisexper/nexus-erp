// ERS v1.1 6.9.19/RN-INV-008: DRAFT -> AUTHORIZED -> IN_TRANSIT ->
// PARTIALLY_RECEIVED -> RECEIVED, con las ramas WITH_DISCREPANCY (incidencia,
// reemplaza al 'incident' de v1.0) y CANCELLED (nuevo, solo antes de
// despachar). En inglés para seguir la convención del resto del codebase.
export const INVENTORY_TRANSFER_STATUSES = [
  'draft',
  'authorized',
  'in_transit',
  'partially_received',
  'received',
  'with_discrepancy',
  'cancelled',
];

// Estados donde el vehículo asignado sigue "ocupado" — RN-INV-009: un
// vehículo no puede estar en dos traslados activos superpuestos.
// WITH_DISCREPANCY se trata aparte (ver discrepancyResolvedAt más abajo):
// mientras no se resuelve, también bloquea el vehículo.
export const ACTIVE_VEHICLE_TRANSFER_STATUSES = ['in_transit', 'partially_received'];

export class InventoryTransfer {
  constructor({
    id,
    company,
    transferCode,
    sourceWarehouse,
    destinationWarehouse,
    vehicle,
    driverEmployee,
    transferDate,
    authorizedAt,
    dispatchedAt,
    receivedAt,
    discrepancyResolvedAt,
    status = 'draft',
    user,
    notes,
    details = [],
    createdAt,
  }) {
    this.id = id;
    this.company = company;
    this.transferCode = transferCode; // ej: TRF-00001, único por company
    this.sourceWarehouse = sourceWarehouse;
    this.destinationWarehouse = destinationWarehouse;
    this.vehicle = vehicle; // id de Vehicle, asignado al despachar (null en DRAFT/AUTHORIZED)
    this.driverEmployee = driverEmployee; // id de Employee (conductor de ESTE traslado, no necesariamente el responsable del vehículo)
    this.transferDate = transferDate;
    this.authorizedAt = authorizedAt;
    this.dispatchedAt = dispatchedAt;
    this.receivedAt = receivedAt;
    // Se fija solo al resolver una discrepancia con 'write_off' — el ERS
    // v1.1 no define un estado terminal distinto a WITH_DISCREPANCY para
    // "pérdida ya resuelta", así que este campo es lo único que distingue
    // una discrepancia todavía bloqueando el vehículo (RN-INV-009) de una
    // ya cerrada.
    this.discrepancyResolvedAt = discrepancyResolvedAt;
    this.status = status;
    this.user = user; // id de User que creó el traslado
    this.notes = notes;
    this.details = details; // InventoryTransferDetail[]
    this.createdAt = createdAt;
  }
}
