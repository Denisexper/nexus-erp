import { SaleNotFoundError, SaleNotEditableError, ClientNotFoundForSaleError, InactiveClientForSaleError } from '../../domain/errors.js';
import { buildSaleLines } from './buildSaleLines.js';

export class UpdateSaleUseCase {
  constructor(saleRepository, clientRepository, productRepository, productPriceRepository, productOfferRepository) {
    this.saleRepository = saleRepository;
    this.clientRepository = clientRepository;
    this.productRepository = productRepository;
    this.productPriceRepository = productPriceRepository;
    this.productOfferRepository = productOfferRepository;
  }

  async execute(id, { client, paymentMethod, lines }, companyId) {
    const sale = await this.saleRepository.findById(id, companyId);
    if (!sale) throw new SaleNotFoundError();
    if (sale.status !== 'quote') throw new SaleNotEditableError();

    let documentType = 'factura';
    if (client) {
      const clientDoc = await this.clientRepository.findById(client, companyId);
      if (!clientDoc) throw new ClientNotFoundForSaleError();
      if (!clientDoc.isActive) throw new InactiveClientForSaleError();
      documentType = clientDoc.clientType === 'credito_fiscal' ? 'ccf' : 'factura';
    }

    const branchId = sale.branch?.id || sale.branch?._id || sale.branch;
    const { lines: builtLines, totals } = await buildSaleLines(lines, { company: companyId, branch: branchId }, {
      productRepository: this.productRepository,
      productPriceRepository: this.productPriceRepository,
      productOfferRepository: this.productOfferRepository,
    });

    return this.saleRepository.updateQuote(
      id,
      { client: client || null, documentType, paymentMethod, ...totals },
      builtLines,
    );
  }
}
