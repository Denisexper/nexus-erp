import { SaleNotFoundError } from '../../domain/errors.js';

export class GetSaleByIdUseCase {
  constructor(saleRepository) {
    this.saleRepository = saleRepository;
  }

  async execute(id, companyId) {
    const sale = await this.saleRepository.findById(id, companyId);
    if (!sale) throw new SaleNotFoundError();
    return sale;
  }
}
