import { SaleReturnNotFoundError, SaleReturnNotPendingError } from '../../domain/errors.js';

// Aprobar es el momento en que la devolución se vuelve real: reingresa la
// cantidad al lote/ubicación ya elegidos en la solicitud, reusando
// recordValuedAdjustment (direction: 'increase') — mismo mecanismo que
// cualquier ajuste manual por incremento, con movementType/referenceType
// 'return' (ya existían en el dominio de Inventario antes de este módulo).
export class ApproveSaleReturnUseCase {
  constructor(saleReturnRepository, inventoryRepository, locationRepository) {
    this.saleReturnRepository = saleReturnRepository;
    this.inventoryRepository = inventoryRepository;
    this.locationRepository = locationRepository;
  }

  async execute(id, companyId, userId) {
    const saleReturn = await this.saleReturnRepository.findById(id, companyId);
    if (!saleReturn) throw new SaleReturnNotFoundError();
    if (saleReturn.status !== 'pending') throw new SaleReturnNotPendingError();

    const lotId = saleReturn.lot?._id || saleReturn.lot;
    const locationId = saleReturn.location?._id || saleReturn.location;

    const lot = await this.inventoryRepository.findLotById(lotId, companyId);
    const locationDoc = await this.locationRepository.findById(locationId);

    await this.inventoryRepository.recordValuedAdjustment({
      lot,
      warehouse: locationDoc.warehouse?._id || locationDoc.warehouse,
      location: locationId,
      quantity: saleReturn.quantity,
      direction: 'increase',
      movementType: 'return',
      referenceType: 'return',
      referenceId: saleReturn.id,
      company: companyId,
      user: userId,
    });

    return this.saleReturnRepository.updateStatus(id, { status: 'approved', approvedBy: userId });
  }
}
