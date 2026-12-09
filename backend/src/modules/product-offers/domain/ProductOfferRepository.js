/**
 * Puerto que el dominio/aplicación usan para persistir ProductOffer. No sabe
 * nada de Mongo/Mongoose: cualquier adaptador de infraestructura que
 * implemente estos métodos sirve.
 */
export class ProductOfferRepository {
  async findAll(_criteria) {
    throw new Error('ProductOfferRepository.findAll no implementado');
  }

  async findById(_id, _companyId) {
    throw new Error('ProductOfferRepository.findById no implementado');
  }

  // RN-PRE-001 (validada en Ventas, fase 3): si hay una oferta activa para
  // ese producto en esa sucursal ahora mismo, no se permite descuento
  // adicional en la venta.
  async findActiveForProduct(_productId, _branchId, _companyId, _atDate) {
    throw new Error('ProductOfferRepository.findActiveForProduct no implementado');
  }

  async create(_offer) {
    throw new Error('ProductOfferRepository.create no implementado');
  }

  async update(_id, _changes) {
    throw new Error('ProductOfferRepository.update no implementado');
  }
}
