export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class SaleNotFoundError extends DomainError {
  constructor() {
    super('Venta no encontrada');
  }
}

export class InvalidSaleIdError extends DomainError {
  constructor() {
    super('Id no válido');
  }
}

export class BranchNotFoundForSaleError extends DomainError {
  constructor() {
    super('La sucursal indicada no existe');
  }
}

export class ClientNotFoundForSaleError extends DomainError {
  constructor() {
    super('El cliente indicado no existe');
  }
}

export class InactiveClientForSaleError extends DomainError {
  constructor() {
    super('El cliente indicado está inactivo');
  }
}

export class EmptySaleError extends DomainError {
  constructor() {
    super('La venta debe tener al menos una línea');
  }
}

export class ProductNotFoundForSaleError extends DomainError {
  constructor() {
    super('Uno de los productos de la venta no existe');
  }
}

export class ProductWithoutPriceError extends DomainError {
  constructor() {
    super('Uno de los productos de la venta todavía no tiene un precio de venta fijado');
  }
}

export class InvalidSaleQuantityError extends DomainError {
  constructor() {
    super('La cantidad de una línea debe ser mayor que cero');
  }
}

// RN-PRE-001: un producto con oferta activa en esa sucursal no admite
// descuento manual adicional en la línea.
export class DiscountNotAllowedOnOfferedProductError extends DomainError {
  constructor() {
    super('Este producto ya tiene una oferta activa en esta sucursal; no se le puede aplicar otro descuento')
  }
}

export class InvalidLineDiscountValueError extends DomainError {
  constructor() {
    super('El valor del descuento de la línea no es válido');
  }
}

export class SaleNotEditableError extends DomainError {
  constructor() {
    super('Esta venta ya no es una cotización; no se puede editar');
  }
}

export class InvalidSaleStatusTransitionError extends DomainError {
  constructor(message) {
    super(message || 'Esta venta no puede pasar a ese estado desde su estado actual');
  }
}

export class InsufficientStockForSaleError extends DomainError {
  constructor(productName) {
    super(`No hay suficiente existencia de "${productName}" en esta sucursal para entregar la venta`);
  }
}
