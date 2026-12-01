import { InventoryTransfer } from '../../domain/InventoryTransfer.js';
import { InventoryTransferDetail } from '../../domain/InventoryTransferDetail.js';
import {
  SourceWarehouseNotFoundError,
  DestinationWarehouseNotFoundError,
  EmptyTransferError,
  InventoryLotNotFoundForTransferError,
  SourceLocationNotFoundError,
  DestinationLocationNotFoundError,
  InvalidTransferQuantityError,
  InsufficientQuantityAtSourceError,
} from '../../domain/errors.js';
import { resolveBranchIdsForCompany } from '#shared/lib/tenantScope.js';

// ERS v1.1 6.9.13/6.9.19 — Fase 3: solo planifica (cabecera + líneas, estado
// DRAFT), todavía no mueve stock ni exige vehículo/conductor — eso se asigna
// al despachar (ver dispatchTransfer.js). Cada línea pide `quantityRequested`;
// `quantityDispatched` se decide recién al despachar.
export class CreateTransferUseCase {
  constructor(inventoryTransferRepository, inventoryRepository, warehouseRepository, locationRepository, branchRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
    this.inventoryRepository = inventoryRepository;
    this.warehouseRepository = warehouseRepository;
    this.locationRepository = locationRepository;
    this.branchRepository = branchRepository;
  }

  async execute({ sourceWarehouse, destinationWarehouse, transferDate, notes, lines = [] }, company, user) {
    const branchIds = await resolveBranchIdsForCompany(company, this.branchRepository);

    const sourceWarehouseDoc = await this.warehouseRepository.findById(sourceWarehouse, branchIds);
    if (!sourceWarehouseDoc) throw new SourceWarehouseNotFoundError();

    const destinationWarehouseDoc = await this.warehouseRepository.findById(destinationWarehouse, branchIds);
    if (!destinationWarehouseDoc) throw new DestinationWarehouseNotFoundError();

    if (!lines.length) throw new EmptyTransferError();

    const details = [];
    for (const line of lines) {
      const lot = await this.inventoryRepository.findLotById(line.inventoryLot, company);
      if (!lot) throw new InventoryLotNotFoundForTransferError();

      const sourceLocationDoc = await this.locationRepository.findById(line.sourceLocation, [sourceWarehouse]);
      if (!sourceLocationDoc) throw new SourceLocationNotFoundError();

      const destinationLocationDoc = await this.locationRepository.findById(line.destinationLocation, [destinationWarehouse]);
      if (!destinationLocationDoc) throw new DestinationLocationNotFoundError();

      const quantity = Number(line.quantityRequested);
      if (!(quantity > 0)) throw new InvalidTransferQuantityError();

      const available = await this.inventoryRepository.getLotQuantityAtLocation(line.inventoryLot, line.sourceLocation);
      if (quantity > available + 0.0001) throw new InsufficientQuantityAtSourceError();

      details.push(
        new InventoryTransferDetail({
          inventoryLot: lot.id,
          product: lot.product?._id || lot.product,
          sourceLocation: line.sourceLocation,
          destinationLocation: line.destinationLocation,
          quantityRequested: quantity,
          unitCost: lot.unitCost,
          notes: line.notes,
        }),
      );
    }

    const transferCode = await this.inventoryTransferRepository.getNextCode(company);

    const transfer = new InventoryTransfer({
      company,
      transferCode,
      sourceWarehouse,
      destinationWarehouse,
      transferDate: transferDate || new Date(),
      status: 'draft',
      user,
      notes,
    });

    return this.inventoryTransferRepository.create({ transfer, lines: details });
  }
}
