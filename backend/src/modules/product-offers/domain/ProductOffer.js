export class ProductOffer {
  constructor({
    id,
    company,
    branch,
    product,
    discountType,
    discountValue,
    startDate,
    endDate,
    isActive = true,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.company = company; // id de Company
    this.branch = branch; // id de Branch, o subdocumento poblado — las ofertas son por sucursal
    this.product = product; // id de Product, o subdocumento poblado
    this.discountType = discountType; // 'percentage' | 'fixed'
    this.discountValue = discountValue;
    this.startDate = startDate;
    this.endDate = endDate;
    this.isActive = isActive;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
