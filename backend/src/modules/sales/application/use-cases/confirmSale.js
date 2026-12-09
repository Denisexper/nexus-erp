import { SaleNotFoundError, InvalidSaleStatusTransitionError } from '../../domain/errors.js';

// Confirmar sin entrega (ERS v1.1 §6.9.14): no reduce stock físico, pero ya
// es la venta real (deja de ser una cotización) — por eso recibe su número
// de control acá si todavía no tenía uno.
export class ConfirmSaleUseCase {
  constructor(saleRepository) {
    this.saleRepository = saleRepository;
  }

  async execute(id, companyId) {
    const sale = await this.saleRepository.findById(id, companyId);
    if (!sale) throw new SaleNotFoundError();
    if (sale.status !== 'quote') {
      throw new InvalidSaleStatusTransitionError('Solo una cotización puede confirmarse');
    }

    const branchId = sale.branch?.id || sale.branch?._id || sale.branch;
    const controlNumber = sale.controlNumber ?? (await this.saleRepository.getNextControlNumber(branchId));

    return this.saleRepository.updateStatus(id, { status: 'confirmed', controlNumber });
  }
}
