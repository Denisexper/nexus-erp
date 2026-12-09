import { createSignal, createResource, Show, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { productPricesApi } from "../../services/productPrices.api";
import { useAuth } from "../../context/AuthContext";
import ProtectedRoute from "../../components/ProtectedRoute";
import Layout from "../../components/layout/Layout";
import Pagination from "../../components/Pagination";
import PriceFormModal from "./PriceFormModal";
import PriceHistoryModal from "./PriceHistoryModal";

function ProductPrices() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.hasPermission("pricing.view")) {
    navigate("/dashboard");
    return null;
  }

  const [currentPage, setCurrentPage] = createSignal(1);
  const [limit] = createSignal(10);
  const [searchInput, setSearchInput] = createSignal("");
  const [appliedSearch, setAppliedSearch] = createSignal("");

  const [rows, { refetch }] = createResource(
    () => ({ search: appliedSearch(), page: currentPage(), limit: limit() }),
    (params) => {
      const filters = { page: params.page, limit: params.limit };
      if (params.search) filters.search = params.search;
      return productPricesApi.getAll(filters);
    },
  );

  const [showFormModal, setShowFormModal] = createSignal(false);
  const [showHistoryModal, setShowHistoryModal] = createSignal(false);
  const [selectedRow, setSelectedRow] = createSignal(null);

  const applyFilters = () => {
    setAppliedSearch(searchInput());
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setCurrentPage(1);
  };

  const openSetPrice = (row) => {
    setSelectedRow(row);
    setShowFormModal(true);
  };

  const openHistory = (row) => {
    setSelectedRow(row);
    setShowHistoryModal(true);
  };

  const handleSaved = () => {
    setShowFormModal(false);
    refetch();
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div class="p-8 max-w-6xl mx-auto">
          <div class="flex justify-between items-center mb-8">
            <div>
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
                Precios
              </h1>
              <p class="text-gray-500 dark:text-gray-400 mt-1">
                Precio de venta general por producto (igual para todas las sucursales)
              </p>
            </div>
          </div>

          <div class="card mb-6">
            <div class="flex gap-3">
              <input
                type="text"
                class="input-field flex-1"
                placeholder="Buscar producto..."
                value={searchInput()}
                onInput={(e) => setSearchInput(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && applyFilters()}
              />
              <button onClick={applyFilters} class="btn-primary">🔍 Buscar</button>
              <button onClick={clearFilters} class="btn-secondary">✕ Limpiar</button>
            </div>
          </div>

          <div class="card overflow-hidden p-0">
            <Show when={rows.loading}>
              <div class="p-8 text-center text-gray-500 dark:text-gray-400">Cargando precios...</div>
            </Show>

            <Show when={rows.error}>
              <div class="p-8 text-center text-red-500">Error al cargar precios</div>
            </Show>

            <Show when={rows()}>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-gray-200 dark:border-gray-800">
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Producto
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Costo promedio
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Precio vigente
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Margen
                    </th>
                    <th class="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  <For each={rows()?.data}>
                    {(row) => (
                      <tr class="border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <td class="px-6 py-4">
                          <p class="text-sm font-medium text-gray-900 dark:text-white">{row.product.name}</p>
                          <p class="text-xs text-gray-500 dark:text-gray-400">{row.product.internalCode}</p>
                        </td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {row.averageUnitCost != null ? `$${row.averageUnitCost.toFixed(2)}` : "-"}
                        </td>
                        <td class="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                          {row.currentPrice ? `$${row.currentPrice.price.toFixed(2)}` : "Sin precio"}
                        </td>
                        <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400">
                          {row.currentPrice?.marginPercent != null ? `${row.currentPrice.marginPercent}%` : "-"}
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-2 justify-end">
                            <button
                              onClick={() => openHistory(row)}
                              class="text-xs px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                            >
                              Historial
                            </button>
                            <Show when={auth.hasPermission("pricing.update")}>
                              <button
                                onClick={() => openSetPrice(row)}
                                class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                              >
                                Fijar precio
                              </button>
                            </Show>
                          </div>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              <Show when={rows()?.pagination}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={rows().pagination.totalPages}
                  onPageChange={setCurrentPage}
                />
              </Show>
            </Show>
          </div>
        </div>

        <Show when={showFormModal()}>
          <PriceFormModal row={selectedRow()} onClose={() => setShowFormModal(false)} onSaved={handleSaved} />
        </Show>

        <Show when={showHistoryModal()}>
          <PriceHistoryModal row={selectedRow()} onClose={() => setShowHistoryModal(false)} />
        </Show>
      </Layout>
    </ProtectedRoute>
  );
}

export default ProductPrices;
