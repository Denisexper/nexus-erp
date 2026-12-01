export class VehicleLocation {
  constructor({
    id,
    vehicle,
    warehouse = null,
    isActive = true,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.vehicle = vehicle; // id de Vehicle, o subdocumento poblado
    this.warehouse = warehouse; // base operativa del vehículo (ERS v1.1); no es el origen/destino del traslado en curso
    this.isActive = isActive;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
