export class ListSalesUseCase {
  constructor(saleRepository) {
    this.saleRepository = saleRepository;
  }

  async execute({ companyId, branch, client, status, page = 1, limit = 10 } = {}) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;

    const { items, total } = await this.saleRepository.findAll({
      company: companyId,
      branch,
      client,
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
