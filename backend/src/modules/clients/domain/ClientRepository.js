/**
 * Puerto que el dominio/aplicación usan para persistir Client. No sabe nada de
 * Mongo/Mongoose: cualquier adaptador de infraestructura que implemente estos
 * métodos sirve.
 */
export class ClientRepository {
  async findAll(_criteria) {
    throw new Error('ClientRepository.findAll no implementado');
  }

  async findById(_id, _companyId) {
    throw new Error('ClientRepository.findById no implementado');
  }

  async findByDocumentNumberAndCompany(_documentNumber, _companyId) {
    throw new Error('ClientRepository.findByDocumentNumberAndCompany no implementado');
  }

  async create(_client) {
    throw new Error('ClientRepository.create no implementado');
  }

  async update(_id, _changes) {
    throw new Error('ClientRepository.update no implementado');
  }
}
