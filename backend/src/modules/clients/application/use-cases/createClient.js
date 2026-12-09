import { isValidGeoLocation } from '#shared/lib/geoValidation.js';
import { Client } from '../../domain/Client.js';
import { DuplicateClientDocumentError, MissingFiscalDataError, InvalidLocationError } from '../../domain/errors.js';

export class CreateClientUseCase {
  constructor(clientRepository, geoRepository) {
    this.clientRepository = clientRepository;
    this.geoRepository = geoRepository;
  }

  async execute(data) {
    // RN-CLI-001: crédito fiscal (CCF) exige datos fiscales completos; el
    // DTE no permite emitir un CCF sin ellos.
    if (data.clientType === 'credito_fiscal') {
      const hasFiscalData =
        data.businessName && data.documentNumber && data.nrc && data.economicActivity &&
        data.department && data.municipality && data.district;
      if (!hasFiscalData) throw new MissingFiscalDataError();

      const validLocation = await isValidGeoLocation(this.geoRepository, {
        departmentId: data.department,
        municipalityId: data.municipality,
        districtId: data.district,
      });
      if (!validLocation) throw new InvalidLocationError();
    }

    // RN-CLI-003: documentNumber único por empresa cuando viene informado
    // (consumidor final puede no tenerlo).
    if (data.documentNumber) {
      const documentTaken = await this.clientRepository.findByDocumentNumberAndCompany(data.documentNumber, data.company);
      if (documentTaken) throw new DuplicateClientDocumentError();
    }

    const client = new Client(data);
    return this.clientRepository.create(client);
  }
}
