export class ListSaleReturnsUseCase {
  constructor(saleReturnRepository) {
    this.saleReturnRepository = saleReturnRepository;
  }

  async execute({ companyId, sale, status, page = 1, limit = 10 } = {}) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;

    const { items, total } = await this.saleReturnRepository.findAll({
      company: companyId,
      sale,
      status,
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
