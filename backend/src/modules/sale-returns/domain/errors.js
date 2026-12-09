export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class SaleReturnNotFoundError extends DomainError {
  constructor() {
    super('Devolución no encontrada');
  }
}

export class InvalidSaleReturnIdError extends DomainError {
  constructor() {
    super('Id no válido');
  }
}

export class SaleNotFoundForReturnError extends DomainError {
  constructor() {
    super('La venta indicada no existe');
  }
}

// RN-INV (ERS v1.1 §6.9.14): solo una venta entregada generó una salida
// real de inventario; solo eso admite devolución.
export class SaleNotDeliveredForReturnError extends DomainError {
  constructor() {
    super('Solo una venta entregada admite devolución');
  }
}

export class SaleDetailNotFoundForReturnError extends DomainError {
  constructor() {
    super('Esa línea no pertenece a la venta indicada');
  }
}

export class InvalidReturnQuantityError extends DomainError {
  constructor() {
    super('La cantidad a devolver debe ser mayor que cero');
  }
}

export class ReturnQuantityExceedsSoldError extends DomainError {
  constructor() {
    super('La cantidad a devolver supera lo que queda disponible de esa línea (ya se devolvió o solicitó devolver el resto)');
  }
}

export class ReturnReasonRequiredError extends DomainError {
  constructor() {
    super('Debes indicar el motivo de la devolución');
  }
}

export class LotNotFoundForReturnError extends DomainError {
  constructor() {
    super('El lote indicado no existe');
  }
}

export class ProductMismatchForReturnError extends DomainError {
  constructor() {
    super('El lote elegido no corresponde al producto de esa línea');
  }
}

export class LocationNotFoundForReturnError extends DomainError {
  constructor() {
    super('La ubicación indicada no existe');
  }
}

export class InactiveLocationForReturnError extends DomainError {
  constructor() {
    super('La ubicación indicada está inactiva');
  }
}

// El producto salió del stock de la sucursal de la venta; tiene que
// reingresar en esa misma sucursal, no en cualquier otra de la empresa.
export class LocationNotInSaleBranchError extends DomainError {
  constructor() {
    super('La ubicación elegida no pertenece a la sucursal de la venta');
  }
}

export class SaleReturnNotPendingError extends DomainError {
  constructor() {
    super('Esta devolución ya fue resuelta (aprobada o rechazada)');
  }
}
