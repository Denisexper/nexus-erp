import { SaleNotFoundError, InvalidSaleStatusTransitionError, InsufficientStockForSaleError } from '../../domain/errors.js';

// Confirmar y entregar (ERS v1.1 §6.9.14): valida existencia y registra la
// salida FIFO de cada línea. Se valida la disponibilidad de TODAS las
// líneas antes de descontar ninguna, para no dejar una venta a medio
// entregar si una línea posterior no alcanza (cada descuento en sí es
// atómico vía recordSaleExit, pero no hay una sola transacción cruzando
// varias líneas).
export class DeliverSaleUseCase {
  constructor(saleRepository, inventoryRepository) {
    this.saleRepository = saleRepository;
    this.inventoryRepository = inventoryRepository;
  }

  async execute(id, companyId, userId) {
    const sale = await this.saleRepository.findById(id, companyId);
    if (!sale) throw new SaleNotFoundError();
    if (!['quote', 'confirmed'].includes(sale.status)) {
      throw new InvalidSaleStatusTransitionError('Solo una cotización o una venta confirmada puede entregarse');
    }

    const branchId = sale.branch?.id || sale.branch?._id || sale.branch;

    const neededByProduct = new Map();
    for (const detail of sale.details) {
      const productId = String(detail.product?._id || detail.product);
      neededByProduct.set(productId, (neededByProduct.get(productId) || 0) + detail.quantity);
    }

    for (const [productId, quantity] of neededByProduct) {
      const available = await this.inventoryRepository.getAvailableStockForProductAtBranch(productId, branchId, companyId);
      if (available < quantity) {
        const detail = sale.details.find((d) => String(d.product?._id || d.product) === productId);
        throw new InsufficientStockForSaleError(detail.product?.name || 'producto');
      }
    }

    for (const detail of sale.details) {
      await this.inventoryRepository.recordSaleExit({
        company: companyId,
        product: detail.product?._id || detail.product,
        branch: branchId,
        quantity: detail.quantity,
        user: userId,
        referenceId: sale.id,
      });
    }

    const controlNumber = sale.controlNumber ?? (await this.saleRepository.getNextControlNumber(branchId));
    return this.saleRepository.updateStatus(id, { status: 'delivered', controlNumber });
  }
}
