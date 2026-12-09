import { ProductOffer } from '../../domain/ProductOffer.js';
import { BranchNotFoundForOfferError, ProductNotFoundForOfferError, InvalidDiscountValueError, InvalidDateRangeError } from '../../domain/errors.js';

const isValidDiscount = (discountType, discountValue) => {
  const value = Number(discountValue);
  if (!value || value <= 0) return false;
  if (discountType === 'percentage') return value <= 100;
  return true; // 'fixed': cualquier valor positivo
};

export class CreateProductOfferUseCase {
  constructor(productOfferRepository, branchRepository, productRepository) {
    this.productOfferRepository = productOfferRepository;
    this.branchRepository = branchRepository;
    this.productRepository = productRepository;
  }

  async execute(data) {
    const branch = await this.branchRepository.findById(data.branch, data.company);
    if (!branch) throw new BranchNotFoundForOfferError();

    const product = await this.productRepository.findById(data.product, data.company);
    if (!product) throw new ProductNotFoundForOfferError();

    if (!isValidDiscount(data.discountType, data.discountValue)) throw new InvalidDiscountValueError();

    if (new Date(data.startDate) > new Date(data.endDate)) throw new InvalidDateRangeError();

    const offer = new ProductOffer(data);
    return this.productOfferRepository.create(offer);
  }
}
