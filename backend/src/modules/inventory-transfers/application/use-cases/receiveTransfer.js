import { InventoryTransferNotFoundError, InvalidTransferStatusTransitionError, InvalidReceivedQuantityError } from '../../domain/errors.js';

// IN_TRANSIT/PARTIALLY_RECEIVED -> PARTIALLY_RECEIVED|RECEIVED (ERS v1.1
// 6.9.19, RN-INV-008). Por cada línea escribe vehículo OUT + destino IN por
// la cantidad confirmada en ESTA llamada (no todo lo pendiente): puede
// llamarse varias veces — lo no recibido queda realmente como saldo en la
// ubicación del vehículo, consultable como mercancía en tránsito, hasta la
// siguiente recepción parcial.
export class ReceiveTransferUseCase {
  constructor(inventoryTransferRepository, inventoryRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
    this.inventoryRepository = inventoryRepository;
  }

  async execute(transferId, { receipts = [] } = {}, company, user) {
    const transfer = await this.inventoryTransferRepository.findById(transferId, company);
    if (!transfer) throw new InventoryTransferNotFoundError();
    if (!['in_transit', 'partially_received'].includes(transfer.status)) {
      throw new InvalidTransferStatusTransitionError(transfer.status, 'received');
    }

    const receiptByDetailId = new Map(receipts.map((r) => [String(r.detailId), r.quantityReceived]));
    const destinationWarehouseId = transfer.destinationWarehouse?._id || transfer.destinationWarehouse;
    const vehicleId = transfer.vehicle?._id || transfer.vehicle;
    const vehicleInventoryLocation = await this.inventoryRepository.resolveInventoryLocationId({ vehicle: vehicleId });

    let allFullyReceived = true;

    for (const detail of transfer.details) {
      const pending = Math.max(0, detail.quantityDispatched - (detail.quantityReceived || 0));
      const quantityThisReceipt = receiptByDetailId.has(detail.id) ? Number(receiptByDetailId.get(detail.id)) : pending;

      if (!(quantityThisReceipt >= 0) || quantityThisReceipt > pending + 0.0001) {
        throw new InvalidReceivedQuantityError();
      }

      if (quantityThisReceipt > 0) {
        const lotId = detail.inventoryLot?._id || detail.inventoryLot;
        const fullLot = await this.inventoryRepository.findLotById(lotId, company);
        const destinationLocationId = detail.destinationLocation?._id || detail.destinationLocation;
        const destinationInventoryLocation = await this.inventoryRepository.resolveInventoryLocationId({ location: destinationLocationId });

        await this.inventoryRepository.recordTransferLeg({
          lot: fullLot,
          warehouse: destinationWarehouseId,
          fromInventoryLocation: vehicleInventoryLocation,
          toInventoryLocation: destinationInventoryLocation,
          quantity: quantityThisReceipt,
          company,
          user,
          referenceId: transfer.id,
        });

        await this.inventoryTransferRepository.incrementDetailReceived(detail.id, quantityThisReceipt);
      }

      const newReceivedTotal = (detail.quantityReceived || 0) + quantityThisReceipt;
      if (newReceivedTotal < detail.quantityDispatched - 0.0001) allFullyReceived = false;
    }

    return this.inventoryTransferRepository.updateStatus(transfer.id, {
      status: allFullyReceived ? 'received' : 'partially_received',
      receivedAt: allFullyReceived ? new Date() : transfer.receivedAt,
    });
  }
}
