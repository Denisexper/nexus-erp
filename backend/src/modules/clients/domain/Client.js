export class Client {
  constructor({
    id,
    company,
    clientType,
    name,
    businessName,
    documentType,
    documentNumber,
    nrc,
    economicActivity,
    email,
    phone,
    address,
    department,
    municipality,
    district,
    isActive = true,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.company = company; // id de Company, o subdocumento poblado
    this.clientType = clientType; // 'consumidor_final' | 'credito_fiscal'
    this.name = name;
    this.businessName = businessName; // razón social, solo crédito fiscal
    this.documentType = documentType; // 'dui' | 'nit'
    this.documentNumber = documentNumber;
    this.nrc = nrc; // solo crédito fiscal
    this.economicActivity = economicActivity; // giro, solo crédito fiscal
    this.email = email;
    this.phone = phone;
    this.address = address;
    this.department = department; // id de Department, o subdocumento poblado
    this.municipality = municipality;
    this.district = district;
    this.isActive = isActive;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
