export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class InvalidInventoryTransferIdError extends DomainError {
  constructor() {
    super('Id de traslado no válido');
  }
}

export class InventoryTransferNotFoundError extends DomainError {
  constructor() {
    super('El traslado no existe');
  }
}

export class SourceWarehouseNotFoundError extends DomainError {
  constructor() {
    super('El almacén de origen indicado no existe');
  }
}

export class DestinationWarehouseNotFoundError extends DomainError {
  constructor() {
    super('El almacén de destino indicado no existe');
  }
}

export class EmptyTransferError extends DomainError {
  constructor() {
    super('El traslado necesita al menos una línea de producto');
  }
}

export class InventoryLotNotFoundForTransferError extends DomainError {
  constructor() {
    super('Uno de los lotes indicados no existe');
  }
}

export class SourceLocationNotFoundError extends DomainError {
  constructor() {
    super('Una de las ubicaciones de origen no existe o no pertenece al almacén de origen');
  }
}

export class DestinationLocationNotFoundError extends DomainError {
  constructor() {
    super('Una de las ubicaciones de destino no existe o no pertenece al almacén de destino');
  }
}

export class InvalidTransferQuantityError extends DomainError {
  constructor() {
    super('La cantidad a trasladar debe ser mayor que cero');
  }
}

export class InsufficientQuantityAtSourceError extends DomainError {
  constructor() {
    super('No hay suficiente existencia de ese lote en la ubicación de origen');
  }
}

export class InvalidTransferStatusTransitionError extends DomainError {
  constructor(from, to) {
    super(`No se puede pasar el traslado de "${from}" a "${to}"`);
  }
}

export class InvalidReceivedQuantityError extends DomainError {
  constructor() {
    super('La cantidad recibida no puede ser mayor que lo pendiente en el vehículo ni menor que cero');
  }
}

// ERS v1.1 — Fase 3: el vehículo y el conductor se asignan al despachar, no
// al crear el traslado (ver nota en AUTHORIZED del plan).
export class VehicleRequiredForDispatchError extends DomainError {
  constructor() {
    super('Debes indicar el vehículo que hará el traslado');
  }
}

export class DriverRequiredForDispatchError extends DomainError {
  constructor() {
    super('Debes indicar el conductor responsable del traslado');
  }
}

export class VehicleNotFoundForTransferError extends DomainError {
  constructor() {
    super('El vehículo indicado no existe');
  }
}

export class InactiveVehicleForTransferError extends DomainError {
  constructor() {
    super('El vehículo indicado está inactivo');
  }
}

export class DriverNotFoundForTransferError extends DomainError {
  constructor() {
    super('El conductor indicado no existe');
  }
}

export class InactiveDriverForTransferError extends DomainError {
  constructor() {
    super('El conductor indicado está inactivo');
  }
}

// RN-INV-009: un vehículo no puede estar en dos traslados activos superpuestos.
export class VehicleAlreadyInActiveTransferError extends DomainError {
  constructor() {
    super('El vehículo ya está asignado a otro traslado activo');
  }
}

export class InvalidDispatchedQuantityError extends DomainError {
  constructor() {
    super('La cantidad despachada debe ser mayor que cero y no puede superar lo solicitado');
  }
}
