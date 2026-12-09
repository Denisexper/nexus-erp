import { SaleNotFoundError, InvalidSaleStatusTransitionError } from '../../domain/errors.js';

// Cancelada antes de la entrega (ERS v1.1 §6.9.14): no genera salida física
// porque todavía no salió nada. Anular una venta YA entregada es otra
// operación (implica un movimiento compensatorio) — queda para el módulo
// de Devoluciones, no acá.
export class CancelSaleUseCase {
  constructor(saleRepository) {
    this.saleRepository = saleRepository;
  }

  async execute(id, companyId) {
    const sale = await this.saleRepository.findById(id, companyId);
    if (!sale) throw new SaleNotFoundError();
    if (!['quote', 'confirmed'].includes(sale.status)) {
      throw new InvalidSaleStatusTransitionError('Solo una cotización o una venta confirmada (sin entregar) puede cancelarse');
    }

    return this.saleRepository.updateStatus(id, { status: 'cancelled' });
  }
}
