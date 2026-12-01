export const INVENTORY_LOCATION_TYPES = ['storage', 'vehicle'];

// ERS v1.1 6.9: envuelve exactamente un origen — un Location (almacén) o un
// VehicleLocation (vehículo) — para que inventory_location_details e
// inventory_movements referencien un solo tipo de FK sin importar si el
// stock está en un almacén o en tránsito en un vehículo.
export class InventoryLocation {
  constructor({
    id,
    locationType,
    location = null,
    vehicleLocation = null,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.locationType = locationType;
    this.location = location;
    this.vehicleLocation = vehicleLocation;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
