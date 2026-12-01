import { InventoryTransferNotFoundError, InvalidTransferStatusTransitionError } from '../../domain/errors.js';

// ERS v1.1: DRAFT -> AUTHORIZED. Paso nuevo, previo a asignar vehículo y
// conductor (eso pasa al despachar) — separa "la planificación está
// aprobada" de "ya se decidió quién la transporta".
export class AuthorizeTransferUseCase {
  constructor(inventoryTransferRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
  }

  async execute(transferId, company, user) {
    const transfer = await this.inventoryTransferRepository.findById(transferId, company);
    if (!transfer) throw new InventoryTransferNotFoundError();
    if (transfer.status !== 'draft') throw new InvalidTransferStatusTransitionError(transfer.status, 'authorized');

    return this.inventoryTransferRepository.updateStatus(transfer.id, { status: 'authorized', authorizedAt: new Date() });
  }
}
