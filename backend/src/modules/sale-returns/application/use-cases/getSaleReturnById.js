import { SaleReturnNotFoundError } from '../../domain/errors.js';

export class GetSaleReturnByIdUseCase {
  constructor(saleReturnRepository) {
    this.saleReturnRepository = saleReturnRepository;
  }

  async execute(id, companyId) {
    const saleReturn = await this.saleReturnRepository.findById(id, companyId);
    if (!saleReturn) throw new SaleReturnNotFoundError();
    return saleReturn;
  }
}
