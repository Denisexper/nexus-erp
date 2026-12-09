export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class ClientNotFoundError extends DomainError {
  constructor() {
    super('Cliente no encontrado');
  }
}

export class InvalidClientIdError extends DomainError {
  constructor() {
    super('Id no válido');
  }
}

export class DuplicateClientDocumentError extends DomainError {
  constructor() {
    super('Ya existe un cliente con ese número de documento en esta empresa');
  }
}

export class InvalidLocationError extends DomainError {
  constructor() {
    super('Departamento, municipio o distrito no válidos');
  }
}

// RN-CLI-001: crédito fiscal exige datos fiscales completos (razón social,
// NIT, NRC, giro y dirección fiscal estructurada) porque el CCF los requiere
// para generar crédito fiscal al comprador.
export class MissingFiscalDataError extends DomainError {
  constructor() {
    super('Para crédito fiscal son obligatorios razón social, NIT, NRC, giro y la dirección fiscal completa');
  }
}
