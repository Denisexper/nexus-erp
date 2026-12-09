import { ProductOfferNotFoundError, InvalidDiscountValueError, InvalidDateRangeError } from '../../domain/errors.js';

const isValidDiscount = (discountType, discountValue) => {
  const value = Number(discountValue);
  if (!value || value <= 0) return false;
  if (discountType === 'percentage') return value <= 100;
  return true;
};

export class UpdateProductOfferUseCase {
  constructor(productOfferRepository) {
    this.productOfferRepository = productOfferRepository;
  }

  async execute(id, changes, companyId) {
    const offer = await this.productOfferRepository.findById(id, companyId);
    if (!offer) throw new ProductOfferNotFoundError();

    const discountType = changes.discountType ?? offer.discountType;
    const discountValue = changes.discountValue ?? offer.discountValue;
    if (!isValidDiscount(discountType, discountValue)) throw new InvalidDiscountValueError();

    const startDate = changes.startDate ?? offer.startDate;
    const endDate = changes.endDate ?? offer.endDate;
    if (new Date(startDate) > new Date(endDate)) throw new InvalidDateRangeError();

    return this.productOfferRepository.update(id, changes);
  }
}
