import { InventoryTransferNotFoundError, InvalidTransferStatusTransitionError } from '../../domain/errors.js';

// IN_TRANSIT/PARTIALLY_RECEIVED -> WITH_DISCREPANCY (ERS v1.1 6.9.19): solo
// cambia de estado y deja la nota del problema. Se permite también desde
// PARTIALLY_RECEIVED porque, a diferencia de v1.0, ahora SÍ puede haber
// recibido algo y quedar un faltante real en el vehículo con el resto.
export class ReportTransferIncidentUseCase {
  constructor(inventoryTransferRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
  }

  async execute(transferId, { notes }, company) {
    const transfer = await this.inventoryTransferRepository.findById(transferId, company);
    if (!transfer) throw new InventoryTransferNotFoundError();
    if (!['in_transit', 'partially_received'].includes(transfer.status)) {
      throw new InvalidTransferStatusTransitionError(transfer.status, 'with_discrepancy');
    }

    return this.inventoryTransferRepository.updateStatus(transfer.id, { status: 'with_discrepancy', notes });
  }
}
