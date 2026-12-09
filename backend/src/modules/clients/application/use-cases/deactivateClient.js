import { ClientNotFoundError } from '../../domain/errors.js';

// A diferencia de branches/warehouses, un cliente no tiene entidades hijas
// que desactivar en cascada — solo deja de estar disponible para nuevas
// ventas (se valida en el módulo de Ventas, no acá).
export class DeactivateClientUseCase {
  constructor(clientRepository) {
    this.clientRepository = clientRepository;
  }

  async execute(id, companyId) {
    const client = await this.clientRepository.findById(id, companyId);
    if (!client) throw new ClientNotFoundError();
    return this.clientRepository.update(id, { isActive: false });
  }
}
