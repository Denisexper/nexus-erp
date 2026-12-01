import { InventoryTransferNotFoundError, InvalidTransferStatusTransitionError } from '../../domain/errors.js';

// ERS v1.1: CANCELLED solo permitido antes de despachar (DRAFT/AUTHORIZED) —
// en esos estados no se movió inventario todavía, así que no hay nada que
// revertir.
export class CancelTransferUseCase {
  constructor(inventoryTransferRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
  }

  async execute(transferId, { notes } = {}, company) {
    const transfer = await this.inventoryTransferRepository.findById(transferId, company);
    if (!transfer) throw new InventoryTransferNotFoundError();
    if (!['draft', 'authorized'].includes(transfer.status)) {
      throw new InvalidTransferStatusTransitionError(transfer.status, 'cancelled');
    }

    return this.inventoryTransferRepository.updateStatus(transfer.id, { status: 'cancelled', notes });
  }
}
