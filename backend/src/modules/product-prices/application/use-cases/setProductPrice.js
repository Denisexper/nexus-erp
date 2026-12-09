import { ProductNotFoundForPriceError, InvalidPriceError, MissingCostAverageForMarginError } from '../../domain/errors.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export class SetProductPriceUseCase {
  constructor(productPriceRepository, productRepository, inventoryRepository) {
    this.productPriceRepository = productPriceRepository;
    this.productRepository = productRepository;
    this.inventoryRepository = inventoryRepository;
  }

  async execute({ company, product, price, marginPercent }) {
    const productDoc = await this.productRepository.findById(product, company);
    if (!productDoc) throw new ProductNotFoundForPriceError();

    let finalPrice = price !== undefined && price !== null && price !== '' ? Number(price) : undefined;

    // Si no viene un precio directo, se calcula desde el margen sobre el
    // costo promedio actual (RN-PRE-002). El margen es informativo: no se
    // vuelve a recalcular solo si el costo promedio cambia después (ERS
    // v1.1 §6.9.15 — "el precio de venta es independiente del costo promedio").
    if (finalPrice === undefined) {
      if (marginPercent === undefined || marginPercent === null || marginPercent === '') {
        throw new InvalidPriceError();
      }

      const averages = await this.inventoryRepository.findCostAveragesWithReconciliation(company);
      const average = averages.find((a) => String(a.product?._id || a.product) === String(product));
      if (!average || !average.averageUnitCost) throw new MissingCostAverageForMarginError();

      finalPrice = round2(average.averageUnitCost * (1 + Number(marginPercent) / 100));
    }

    if (!finalPrice || finalPrice <= 0) throw new InvalidPriceError();

    return this.productPriceRepository.setPrice({
      company,
      product,
      price: finalPrice,
      marginPercent: marginPercent !== undefined && marginPercent !== '' ? Number(marginPercent) : undefined,
    });
  }
}
