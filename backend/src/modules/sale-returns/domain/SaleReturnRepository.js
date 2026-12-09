/**
 * Puerto que el dominio/aplicación usan para persistir SaleReturn. No sabe
 * nada de Mongo/Mongoose: cualquier adaptador de infraestructura que
 * implemente estos métodos sirve.
 */
export class SaleReturnRepository {
  async findAll(_criteria) {
    throw new Error('SaleReturnRepository.findAll no implementado');
  }

  async findById(_id, _companyId) {
    throw new Error('SaleReturnRepository.findById no implementado');
  }

  async create(_saleReturn) {
    throw new Error('SaleReturnRepository.create no implementado');
  }

  async updateStatus(_id, _changes) {
    throw new Error('SaleReturnRepository.updateStatus no implementado');
  }

  // Suma de lo ya reclamado (pendiente o aprobado, nunca rechazado) para una
  // línea de venta — para no dejar pedir ni aprobar más de lo que esa línea
  // vendió entre varias solicitudes de devolución.
  async sumClaimedQuantityForDetail(_saleDetailId) {
    throw new Error('SaleReturnRepository.sumClaimedQuantityForDetail no implementado');
  }
}
