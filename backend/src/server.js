import express from "express";
import morgan from "morgan";
import cors from "cors";
import path from "node:path";

import { port } from "#shared/lib/env.js";
import { mongoConnect } from "#shared/lib/db.js";
import { globalRateLimiter } from "#shared/middleware/globalRateLimit.middleware.js";

// rutas con metadata (para auto-discovery de permisos)
import authRoutes from "#modules/auth/infrastructure/http/auth.routes.js";
import userRoutes, { userRoutes as userRoutesMetadata } from "#modules/users/infrastructure/http/user.routes.js";
import rolesRoutes, { roleRoutes as roleRoutesMetadata } from "#modules/roles/infrastructure/http/role.routes.js";
import logsRoutes, { logRoutes as logRoutesMetadata } from "#modules/logs/infrastructure/http/log.routes.js";
import companiesRoutes, { companyRoutes as companyRoutesMetadata } from "#modules/companies/infrastructure/http/company.routes.js";
import publicCompaniesRoutes from "#modules/companies/infrastructure/http/publicCompany.routes.js";
import geoRoutes, { geoRoutes as geoRoutesMetadata } from "#modules/geo/infrastructure/http/geo.routes.js";
import branchesRoutes, { branchRoutes as branchRoutesMetadata } from "#modules/branches/infrastructure/http/branch.routes.js";
import employeesRoutes, { employeeRoutes as employeeRoutesMetadata } from "#modules/employees/infrastructure/http/employee.routes.js";
import vehiclesRoutes, { vehicleRoutes as vehicleRoutesMetadata } from "#modules/vehicles/infrastructure/http/vehicle.routes.js";
import warehouseCategoriesRoutes, { warehouseCategoryRoutes as warehouseCategoryRoutesMetadata } from "#modules/warehouse-categories/infrastructure/http/warehouseCategory.routes.js";
import warehousesRoutes, { warehouseRoutes as warehouseRoutesMetadata } from "#modules/warehouses/infrastructure/http/warehouse.routes.js";
import locationsRoutes, { locationRoutes as locationRoutesMetadata } from "#modules/locations/infrastructure/http/location.routes.js";
import countriesRoutes, { countryRoutes as countryRoutesMetadata } from "#modules/countries/infrastructure/http/country.routes.js";
import categoriesRoutes, { categoryRoutes as categoryRoutesMetadata } from "#modules/categories/infrastructure/http/category.routes.js";
import unitsRoutes, { unitRoutes as unitRoutesMetadata } from "#modules/units/infrastructure/http/unit.routes.js";
import subCategoriesRoutes, { subCategoryRoutes as subCategoryRoutesMetadata } from "#modules/sub-categories/infrastructure/http/subCategory.routes.js";
import suppliersRoutes, { supplierRoutes as supplierRoutesMetadata } from "#modules/suppliers/infrastructure/http/supplier.routes.js";
import supplierContactsRoutes, { supplierContactRoutes as supplierContactRoutesMetadata } from "#modules/supplier-contacts/infrastructure/http/supplierContact.routes.js";
import productsRoutes, { productRoutes as productRoutesMetadata } from "#modules/products/infrastructure/http/product.routes.js";
import productImagesRoutes, { productImageRoutes as productImageRoutesMetadata } from "#modules/product-images/infrastructure/http/productImage.routes.js";
import expenseTypesRoutes, { expenseTypeRoutes as expenseTypeRoutesMetadata } from "#modules/expense-types/infrastructure/http/expenseType.routes.js";
import purchaseRequestsRoutes, { purchaseRequestRoutes as purchaseRequestRoutesMetadata } from "#modules/purchase-requests/infrastructure/http/purchaseRequest.routes.js";
import purchaseRequestDetailsRoutes, { purchaseRequestDetailRoutes as purchaseRequestDetailRoutesMetadata } from "#modules/purchase-request-details/infrastructure/http/purchaseRequestDetail.routes.js";
import purchaseQuotationsRoutes, { purchaseQuotationRoutes as purchaseQuotationRoutesMetadata } from "#modules/purchase-quotations/infrastructure/http/purchaseQuotation.routes.js";
import purchaseOrdersRoutes, { purchaseOrderRoutes as purchaseOrderRoutesMetadata } from "#modules/purchase-orders/infrastructure/http/purchaseOrder.routes.js";
import retaceosRoutes, { retaceoRoutes as retaceoRoutesMetadata } from "#modules/retaceos/infrastructure/http/retaceo.routes.js";
import purchasesRoutes, { purchaseRoutes as purchaseRoutesMetadata } from "#modules/purchases/infrastructure/http/purchase.routes.js";
import purchaseOrderExpenseDocumentsRoutes, { purchaseOrderExpenseDocumentRoutes as purchaseOrderExpenseDocumentRoutesMetadata } from "#modules/purchase-order-expense-documents/infrastructure/http/purchaseOrderExpenseDocument.routes.js";
import purchaseQuotationDocumentsRoutes, { purchaseQuotationDocumentRoutes as purchaseQuotationDocumentRoutesMetadata } from "#modules/purchase-quotation-documents/infrastructure/http/purchaseQuotationDocument.routes.js";
import inventoryRoutes, { inventoryRoutes as inventoryRoutesMetadata } from "#modules/inventory/infrastructure/http/inventory.routes.js";
import inventoryLabelPrintsRoutes, { inventoryLabelPrintRoutes as inventoryLabelPrintRoutesMetadata } from "#modules/inventory-label-prints/infrastructure/http/inventoryLabelPrint.routes.js";
import inventoryTransfersRoutes, { inventoryTransferRoutes as inventoryTransferRoutesMetadata } from "#modules/inventory-transfers/infrastructure/http/inventoryTransfer.routes.js";
import clientsRoutes, { clientRoutes as clientRoutesMetadata } from "#modules/clients/infrastructure/http/client.routes.js";
import productPricesRoutes, { productPriceRoutes as productPriceRoutesMetadata } from "#modules/product-prices/infrastructure/http/productPrice.routes.js";
import productOffersRoutes, { productOfferRoutes as productOfferRoutesMetadata } from "#modules/product-offers/infrastructure/http/productOffer.routes.js";
import salesRoutes, { saleRoutes as saleRoutesMetadata } from "#modules/sales/infrastructure/http/sale.routes.js";
import saleReturnsRoutes, { saleReturnRoutes as saleReturnRoutesMetadata } from "#modules/sale-returns/infrastructure/http/saleReturn.routes.js";

// bootstrap: sincronizar el catálogo de permisos y los roles del sistema
import { MongoPermissionRepository } from "#modules/permissions/infrastructure/persistence/MongoPermissionRepository.js";
import { SyncDiscoveredPermissionsUseCase } from "#modules/permissions/application/use-cases/syncDiscoveredPermissions.js";
import { seedRolesForAllCompanies } from "#modules/roles/infrastructure/seed/seedRoles.js";
import { seedGeo } from "#modules/geo/infrastructure/persistence/seed/seedGeo.js";

// Configurar servidor
const server = express();

// Configuración server con json
server.use(express.json());

// Configuración de cors
server.use(
  cors({
    origin: "http://localhost:3001",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Configuramos morgan (ver las peticiones http en la terminal)
server.use(morgan("dev"));

// Archivos subidos (ej. imágenes de producto), servidos como estáticos
server.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Rate limit global: 100 req / 15 min por IP sobre toda la API
server.use("/api", globalRateLimiter);

// Levantar servidor
server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

// Configuración base de datos
mongoConnect().then(async () => {
  console.log("MongoDB conectado");

  await seedGeo();

  const routeModules = [userRoutesMetadata, roleRoutesMetadata, logRoutesMetadata, companyRoutesMetadata, geoRoutesMetadata, branchRoutesMetadata, employeeRoutesMetadata, vehicleRoutesMetadata, warehouseCategoryRoutesMetadata, warehouseRoutesMetadata, locationRoutesMetadata, countryRoutesMetadata, categoryRoutesMetadata, unitRoutesMetadata, subCategoryRoutesMetadata, supplierRoutesMetadata, supplierContactRoutesMetadata, productRoutesMetadata, productImageRoutesMetadata, expenseTypeRoutesMetadata, purchaseRequestRoutesMetadata, purchaseRequestDetailRoutesMetadata, purchaseQuotationRoutesMetadata, purchaseOrderRoutesMetadata, retaceoRoutesMetadata, purchaseRoutesMetadata, purchaseOrderExpenseDocumentRoutesMetadata, purchaseQuotationDocumentRoutesMetadata, inventoryRoutesMetadata, inventoryLabelPrintRoutesMetadata, inventoryTransferRoutesMetadata, clientRoutesMetadata, productPriceRoutesMetadata, productOfferRoutesMetadata, saleRoutesMetadata, saleReturnRoutesMetadata];

  // Auto-descubrir y sincronizar permisos desde la metadata de las rutas
  const syncDiscoveredPermissions = new SyncDiscoveredPermissionsUseCase(new MongoPermissionRepository());
  await syncDiscoveredPermissions.execute(routeModules);

  // Sincronizar roles del sistema de cada empresa (admin siempre recibe
  // todos los permisos descubiertos, leídos del catálogo ya sincronizado arriba)
  await seedRolesForAllCompanies();
});

// Inicializar rutas
// Rutas de autenticación (públicas)
server.use("/api", authRoutes);

// Resolución pública de tenant (búsqueda de empresa por nombre/slug, sin auth)
server.use("/api/public/companies", publicCompaniesRoutes);

// Rutas de recursos (protegidas)
server.use("/api", userRoutes);
server.use("/api/roles", rolesRoutes);
server.use("/api", logsRoutes);
server.use("/api/companies", companiesRoutes);
server.use("/api/geo", geoRoutes);
server.use("/api/branches", branchesRoutes);
server.use("/api/employees", employeesRoutes);
server.use("/api/vehicles", vehiclesRoutes);
server.use("/api/warehouse-categories", warehouseCategoriesRoutes);
server.use("/api/warehouses", warehousesRoutes);
server.use("/api/locations", locationsRoutes);
server.use("/api/countries", countriesRoutes);
server.use("/api/categories", categoriesRoutes);
server.use("/api/units", unitsRoutes);
server.use("/api/sub-categories", subCategoriesRoutes);
server.use("/api/suppliers", suppliersRoutes);
server.use("/api/supplier-contacts", supplierContactsRoutes);
server.use("/api/products", productsRoutes);
server.use("/api/product-images", productImagesRoutes);
server.use("/api/expense-types", expenseTypesRoutes);
server.use("/api/purchase-requests", purchaseRequestsRoutes);
server.use("/api/purchase-request-details", purchaseRequestDetailsRoutes);
server.use("/api/purchase-quotations", purchaseQuotationsRoutes);
server.use("/api/purchase-orders", purchaseOrdersRoutes);
server.use("/api/retaceos", retaceosRoutes);
server.use("/api/purchases", purchasesRoutes);
server.use("/api/purchase-order-expense-documents", purchaseOrderExpenseDocumentsRoutes);
server.use("/api/purchase-quotation-documents", purchaseQuotationDocumentsRoutes);
server.use("/api/inventory", inventoryRoutes);
server.use("/api/inventory-label-prints", inventoryLabelPrintsRoutes);
server.use("/api/inventory-transfers", inventoryTransfersRoutes);
server.use("/api/clients", clientsRoutes);
server.use("/api/product-prices", productPricesRoutes);
server.use("/api/product-offers", productOffersRoutes);
server.use("/api/sales", salesRoutes);
server.use("/api/sale-returns", saleReturnsRoutes);
