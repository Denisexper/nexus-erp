export class ListProductOffersUseCase {
  constructor(productOfferRepository) {
    this.productOfferRepository = productOfferRepository;
  }

  async execute({ companyId, branch, product, isActive, page = 1, limit = 10 } = {}) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;

    const { items, total } = await this.productOfferRepository.findAll({
      company: companyId,
      branch,
      product,
      isActive,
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
