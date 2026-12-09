export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class ProductOfferNotFoundError extends DomainError {
  constructor() {
    super('Oferta no encontrada');
  }
}

export class InvalidProductOfferIdError extends DomainError {
  constructor() {
    super('Id no válido');
  }
}

export class BranchNotFoundForOfferError extends DomainError {
  constructor() {
    super('La sucursal indicada no existe');
  }
}

export class ProductNotFoundForOfferError extends DomainError {
  constructor() {
    super('El producto indicado no existe');
  }
}

export class InvalidDiscountValueError extends DomainError {
  constructor() {
    super('El valor del descuento no es válido para el tipo de oferta elegido');
  }
}

export class InvalidDateRangeError extends DomainError {
  constructor() {
    super('La fecha de inicio debe ser anterior o igual a la fecha de fin');
  }
}
