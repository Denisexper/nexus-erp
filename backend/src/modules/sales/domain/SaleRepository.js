/**
 * Puerto que el dominio/aplicación usan para persistir Sale + SaleDetail. No
 * sabe nada de Mongo/Mongoose: cualquier adaptador de infraestructura que
 * implemente estos métodos sirve.
 */
export class SaleRepository {
  async findAll(_criteria) {
    throw new Error('SaleRepository.findAll no implementado');
  }

  async findById(_id, _companyId) {
    throw new Error('SaleRepository.findById no implementado');
  }

  // Crea la venta (cotización) y sus líneas en una sola transacción.
  async create(_sale, _lines) {
    throw new Error('SaleRepository.create no implementado');
  }

  // Reemplaza las líneas de una venta que todavía es cotización, junto con
  // los campos editables de la cabecera, en una sola transacción.
  async updateQuote(_id, _changes, _lines) {
    throw new Error('SaleRepository.updateQuote no implementado');
  }

  // Cambia solo el estado (y, la primera vez que sale de 'quote', el
  // controlNumber) — no toca las líneas.
  async updateStatus(_id, _changes) {
    throw new Error('SaleRepository.updateStatus no implementado');
  }

  // Numeración secuencial propia por sucursal (sin sello de Hacienda, ver
  // docs/features/ventas.txt) — atómica, nunca repite número dentro de la
  // misma sucursal.
  async getNextControlNumber(_branchId) {
    throw new Error('SaleRepository.getNextControlNumber no implementado');
  }
}
