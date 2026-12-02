import { NO_MATCH_ID, resolveLocationIdsForCompany, resolveVehicleIdsForCompany } from '#shared/lib/tenantScope.js';

// ERS 6.9.16: Kardex por producto, lote, almacén, ubicación o rango de
// fechas — reemplaza al kardex.listMovements viejo, mismo criterio de
// tenant scoping (todo movimiento tiene `location`, se escopa por ahí).
//
// Fase 5 de ERS v1.1: filtrar por `vehicle` consulta mercancía EN TRÁNSITO
// en vez de una ubicación física — son mutuamente excluyentes (ERS 6.9.7:
// "el historial de tránsito se consulta separadamente"), por eso cuando
// viene `vehicle` se ignora `location` por completo, en vez de combinarlos.
export class ListMovementsUseCase {
  constructor(inventoryRepository, branchRepository, warehouseRepository, locationRepository, employeeRepository, vehicleRepository) {
    this.inventoryRepository = inventoryRepository;
    this.branchRepository = branchRepository;
    this.warehouseRepository = warehouseRepository;
    this.locationRepository = locationRepository;
    this.employeeRepository = employeeRepository;
    this.vehicleRepository = vehicleRepository;
  }

  async execute({ companyId, location, vehicle, ...criteria } = {}) {
    if (vehicle) {
      let vehicleFilter = vehicle;
      if (companyId) {
        const companyVehicleIds = await resolveVehicleIdsForCompany(
          companyId, this.branchRepository, this.employeeRepository, this.vehicleRepository,
        );
        vehicleFilter = companyVehicleIds.includes(vehicle) ? vehicle : NO_MATCH_ID;
      }
      return this.inventoryRepository.findMovements({ ...criteria, vehicle: vehicleFilter });
    }

    let locationFilter = location;
    if (companyId) {
      const companyLocationIds = await resolveLocationIdsForCompany(
        companyId, this.branchRepository, this.warehouseRepository, this.locationRepository,
      );
      locationFilter = location
        ? (companyLocationIds.includes(location) ? location : NO_MATCH_ID)
        : { $in: companyLocationIds };
    }

    return this.inventoryRepository.findMovements({ ...criteria, location: locationFilter });
  }
}
