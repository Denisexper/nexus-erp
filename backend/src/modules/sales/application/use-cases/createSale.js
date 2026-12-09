import { Sale } from '../../domain/Sale.js';
import { BranchNotFoundForSaleError, ClientNotFoundForSaleError, InactiveClientForSaleError } from '../../domain/errors.js';
import { buildSaleLines } from './buildSaleLines.js';

export class CreateSaleUseCase {
  constructor(saleRepository, branchRepository, clientRepository, productRepository, productPriceRepository, productOfferRepository) {
    this.saleRepository = saleRepository;
    this.branchRepository = branchRepository;
    this.clientRepository = clientRepository;
    this.productRepository = productRepository;
    this.productPriceRepository = productPriceRepository;
    this.productOfferRepository = productOfferRepository;
  }

  async execute({ company, branch, client, paymentMethod, lines, createdBy }) {
    const branchDoc = await this.branchRepository.findById(branch, company);
    if (!branchDoc) throw new BranchNotFoundForSaleError();

    // Sin cliente: venta rápida de mostrador, siempre Factura (consumidor
    // final). Con cliente: el tipo de documento lo determina su clientType
    // (CU-CLI), no algo que el cajero elija a mano.
    let documentType = 'factura';
    if (client) {
      const clientDoc = await this.clientRepository.findById(client, company);
      if (!clientDoc) throw new ClientNotFoundForSaleError();
      if (!clientDoc.isActive) throw new InactiveClientForSaleError();
      documentType = clientDoc.clientType === 'credito_fiscal' ? 'ccf' : 'factura';
    }

    const { lines: builtLines, totals } = await buildSaleLines(lines, { company, branch }, {
      productRepository: this.productRepository,
      productPriceRepository: this.productPriceRepository,
      productOfferRepository: this.productOfferRepository,
    });

    const sale = new Sale({
      company,
      branch,
      client: client || null,
      documentType,
      paymentMethod,
      createdBy,
      ...totals,
    });

    return this.saleRepository.create(sale, builtLines);
  }
}
