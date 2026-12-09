import { ProductNotFoundForPriceError } from '../../domain/errors.js';

export class ListProductPriceHistoryUseCase {
  constructor(productPriceRepository, productRepository) {
    this.productPriceRepository = productPriceRepository;
    this.productRepository = productRepository;
  }

  async execute({ product, companyId, page = 1, limit = 10 } = {}) {
    const productDoc = await this.productRepository.findById(product, companyId);
    if (!productDoc) throw new ProductNotFoundForPriceError();

    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;

    const { items, total } = await this.productPriceRepository.findHistoryByProduct({
      product,
      company: companyId,
      page: pageNum,
      limit: limitNum,
    });

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  }
}
