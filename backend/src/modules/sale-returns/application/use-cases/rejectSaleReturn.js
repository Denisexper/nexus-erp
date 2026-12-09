import { SaleReturnNotFoundError, SaleReturnNotPendingError } from '../../domain/errors.js';

// Rechazar no toca inventario: la solicitud simplemente queda resuelta sin
// que nada haya salido/entrado físicamente.
export class RejectSaleReturnUseCase {
  constructor(saleReturnRepository) {
    this.saleReturnRepository = saleReturnRepository;
  }

  async execute(id, companyId, userId) {
    const saleReturn = await this.saleReturnRepository.findById(id, companyId);
    if (!saleReturn) throw new SaleReturnNotFoundError();
    if (saleReturn.status !== 'pending') throw new SaleReturnNotPendingError();

    return this.saleReturnRepository.updateStatus(id, { status: 'rejected', approvedBy: userId });
  }
}
