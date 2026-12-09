import { isValidGeoLocation, extractGeoId } from '#shared/lib/geoValidation.js';
import { ClientNotFoundError, DuplicateClientDocumentError, MissingFiscalDataError, InvalidLocationError } from '../../domain/errors.js';

export class UpdateClientUseCase {
  constructor(clientRepository, geoRepository) {
    this.clientRepository = clientRepository;
    this.geoRepository = geoRepository;
  }

  async execute(id, changes, companyId) {
    const client = await this.clientRepository.findById(id, companyId);
    if (!client) throw new ClientNotFoundError();

    const merged = {
      clientType: changes.clientType ?? client.clientType,
      businessName: changes.businessName ?? client.businessName,
      documentNumber: changes.documentNumber ?? client.documentNumber,
      nrc: changes.nrc ?? client.nrc,
      economicActivity: changes.economicActivity ?? client.economicActivity,
      department: changes.department ?? extractGeoId(client.department),
      municipality: changes.municipality ?? extractGeoId(client.municipality),
      district: changes.district ?? extractGeoId(client.district),
    };

    // RN-CLI-001: igual que al crear, pero revalidando sobre el estado
    // resultante (ej. si ahora se cambia a crédito fiscal, o si ya lo era y
    // solo se edita un campo de contacto).
    if (merged.clientType === 'credito_fiscal') {
      const hasFiscalData =
        merged.businessName && merged.documentNumber && merged.nrc && merged.economicActivity &&
        merged.department && merged.municipality && merged.district;
      if (!hasFiscalData) throw new MissingFiscalDataError();

      const validLocation = await isValidGeoLocation(this.geoRepository, {
        departmentId: merged.department,
        municipalityId: merged.municipality,
        districtId: merged.district,
      });
      if (!validLocation) throw new InvalidLocationError();
    }

    if (changes.documentNumber && changes.documentNumber !== client.documentNumber) {
      const documentTaken = await this.clientRepository.findByDocumentNumberAndCompany(changes.documentNumber, companyId);
      if (documentTaken) throw new DuplicateClientDocumentError();
    }

    return this.clientRepository.update(id, changes);
  }
}
