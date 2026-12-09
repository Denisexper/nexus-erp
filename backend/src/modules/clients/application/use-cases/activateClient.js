import { ClientNotFoundError } from '../../domain/errors.js';

export class ActivateClientUseCase {
  constructor(clientRepository) {
    this.clientRepository = clientRepository;
  }

  async execute(id, companyId) {
    const client = await this.clientRepository.findById(id, companyId);
    if (!client) throw new ClientNotFoundError();
    return this.clientRepository.update(id, { isActive: true });
  }
}
