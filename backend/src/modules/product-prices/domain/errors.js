export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class ProductNotFoundForPriceError extends DomainError {
  constructor() {
    super('El producto indicado no existe');
  }
}

export class InvalidPriceError extends DomainError {
  constructor() {
    super('El precio debe ser mayor a 0');
  }
}

// RN-PRE-002: fijar precio por margen necesita un costo promedio ya
// calculado (al menos una recepción de compra para ese producto); si no
// hay costo todavía, solo se puede fijar un precio directo.
export class MissingCostAverageForMarginError extends DomainError {
  constructor() {
    super('No hay costo promedio calculado para este producto todavía; fija un precio directo en vez de un margen');
  }
}
