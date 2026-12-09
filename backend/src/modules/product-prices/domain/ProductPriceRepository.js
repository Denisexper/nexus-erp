/**
 * Puerto que el dominio/aplicación usan para persistir ProductPrice. No sabe
 * nada de Mongo/Mongoose: cualquier adaptador de infraestructura que
 * implemente estos métodos sirve.
 */
export class ProductPriceRepository {
  async findCurrentByProduct(_productId, _companyId) {
    throw new Error('ProductPriceRepository.findCurrentByProduct no implementado');
  }

  // Usado por el listado "Fijar precio": trae el precio vigente de varios
  // productos de una sola consulta, para no hacer N+1 contra cada producto.
  async findCurrentByProducts(_productIds, _companyId) {
    throw new Error('ProductPriceRepository.findCurrentByProducts no implementado');
  }

  async findHistoryByProduct(_criteria) {
    throw new Error('ProductPriceRepository.findHistoryByProduct no implementado');
  }

  // Cierra el precio vigente (si existe) y abre uno nuevo, de forma
  // transaccional. Es la única forma de "escribir" un precio: no hay
  // update/delete sobre una fila de precio ya cerrada.
  async setPrice(_data) {
    throw new Error('ProductPriceRepository.setPrice no implementado');
  }
}
