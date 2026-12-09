import { ProductOfferNotFoundError } from '../../domain/errors.js';

export class GetProductOfferByIdUseCase {
  constructor(productOfferRepository) {
    this.productOfferRepository = productOfferRepository;
  }

  async execute(id, companyId) {
    const offer = await this.productOfferRepository.findById(id, companyId);
    if (!offer) throw new ProductOfferNotFoundError();
    return offer;
  }
}
