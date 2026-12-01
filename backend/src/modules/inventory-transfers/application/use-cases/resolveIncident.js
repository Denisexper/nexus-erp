import { InventoryTransferNotFoundError, InvalidTransferStatusTransitionError } from '../../domain/errors.js';

const VALID_ACTIONS = ['resume', 'write_off'];

// Resolución manual de una discrepancia (ERS v1.1 6.9.19):
//   - 'resume': el problema se resolvió (ej. camión reparado). Vuelve a
//     IN_TRANSIT o PARTIALLY_RECEIVED según lo que ya se haya recibido —
//     nunca se "pierde" el progreso de recepciones previas.
//   - 'write_off': la mercancía pendiente se da por perdida. A diferencia de
//     v1.0 (donde nada había salido del origen todavía), aquí el vehículo
//     SÍ tiene stock real (se escribió al despachar) — hay que sacarlo de
//     los libros con un ajuste de verdad, por línea, por lo que falta de
//     recibir. El traslado se queda en WITH_DISCREPANCY: el ERS v1.1 no
//     define un estado terminal distinto para "pérdida ya resuelta" — las
//     notas y el ajuste generado documentan el cierre.
export class ResolveIncidentUseCase {
  constructor(inventoryTransferRepository, inventoryRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
    this.inventoryRepository = inventoryRepository;
  }

  async execute(transferId, { action, notes }, company, user) {
    const transfer = await this.inventoryTransferRepository.findById(transferId, company);
    if (!transfer) throw new InventoryTransferNotFoundError();
    if (transfer.status !== 'with_discrepancy') throw new InvalidTransferStatusTransitionError(transfer.status, 'resolved');
    // 'write_off' ya ejecutado deja el status en 'with_discrepancy' (el ERS
    // v1.1 no tiene un estado terminal distinto) pero discrepancyResolvedAt
    // marca que ya se resolvió — sin este guard, un segundo 'write_off'
    // volvería a descontar stock que ya no existe en el vehículo, y un
    // 'resume' tardío reviviría un traslado ya cerrado.
    if (transfer.discrepancyResolvedAt) throw new InvalidTransferStatusTransitionError(transfer.status, 'resolved');

    const normalizedAction = VALID_ACTIONS.includes(action) ? action : 'resume';

    if (normalizedAction === 'resume') {
      const anyReceived = transfer.details.some((d) => (d.quantityReceived || 0) > 0);
      return this.inventoryTransferRepository.updateStatus(transfer.id, {
        status: anyReceived ? 'partially_received' : 'in_transit',
        notes,
      });
    }

    const destinationWarehouseId = transfer.destinationWarehouse?._id || transfer.destinationWarehouse;
    const vehicleId = transfer.vehicle?._id || transfer.vehicle;

    for (const detail of transfer.details) {
      const pending = Math.max(0, (detail.quantityDispatched || 0) - (detail.quantityReceived || 0));
      if (pending <= 0) continue;

      const lotId = detail.inventoryLot?._id || detail.inventoryLot;
      const fullLot = await this.inventoryRepository.findLotById(lotId, company);

      await this.inventoryRepository.recordValuedAdjustment({
        lot: fullLot,
        warehouse: destinationWarehouseId,
        vehicle: vehicleId,
        quantity: pending,
        direction: 'decrease',
        movementType: 'adjustment',
        referenceType: 'adjustment',
        referenceId: transfer.id,
        company,
        user,
      });
    }

    return this.inventoryTransferRepository.updateStatus(transfer.id, {
      status: 'with_discrepancy',
      discrepancyResolvedAt: new Date(),
      notes,
    });
  }
}
