import { createSignal, createResource, Show, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { salesApi } from "../../services/sales.api";
import { branchesApi } from "../../services/branches.api";
import { useAuth } from "../../context/AuthContext";
import ProtectedRoute from "../../components/ProtectedRoute";
import Layout from "../../components/layout/Layout";
import Pagination from "../../components/Pagination";
import SaleFormModal from "./SaleFormModal";
import SaleDetailModal from "./SaleDetailModal";

const STATUS_LABEL = {
  quote: "Cotización",
  confirmed: "Confirmada",
  delivered: "Entregada",
  cancelled: "Cancelada",
};

const STATUS_DOT = {
  quote: "bg-gray-400",
  confirmed: "bg-blue-500",
  delivered: "bg-green-500",
  cancelled: "bg-red-500",
};

function Sales() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.hasPermission("sales.view")) {
    navigate("/dashboard");
    return null;
  }

  const [currentPage, setCurrentPage] = createSignal(1);
  const [limit] = createSignal(10);
  const [branchInput, setBranchInput] = createSignal("");
  const [statusInput, setStatusInput] = createSignal("");
  const [appliedFilters, setAppliedFilters] = createSignal({ branch: "", status: "" });

  const [branches] = createResource(() => branchesApi.getAll({ isActive: true, limit: 1000 }));

  const [sales, { refetch }] = createResource(
    () => ({ ...appliedFilters(), page: currentPage(), limit: limit() }),
    (params) => {
      const filters = { page: params.page, limit: params.limit };
      if (params.branch) filters.branch = params.branch;
      if (params.status) filters.status = params.status;
      return salesApi.getAll(filters);
    },
  );

  const [showFormModal, setShowFormModal] = createSignal(false);
  const [editingSale, setEditingSale] = createSignal(null);

  const [showDetailModal, setShowDetailModal] = createSignal(false);
  const [detailSale, setDetailSale] = createSignal(null);

  const applyFilters = () => {
    setAppliedFilters({ branch: branchInput(), status: statusInput() });
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setBranchInput("");
    setStatusInput("");
    setAppliedFilters({ branch: "", status: "" });
    setCurrentPage(1);
  };

  const openCreate = () => {
    setEditingSale(null);
    setShowFormModal(true);
  };

  const openEdit = (sale) => {
    setEditingSale(sale);
    setShowFormModal(true);
  };

  const openDetail = (sale) => {
    setDetailSale(sale);
    setShowDetailModal(true);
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
                Ventas
              </h1>
              <p class="text-gray-500 dark:text-gray-400 mt-1">
                Cotizaciones, ventas confirmadas y entregadas
              </p>
            </div>
            <Show when={auth.hasPermission("sales.create")}>
              <button onClick={openCreate} class="btn-primary">
                + Nueva venta
              </button>
            </Show>
          </div>

          <div class="card mb-6">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select class="input-field" value={branchInput()} onChange={(e) => setBranchInput(e.target.value)}>
                <option value="">Todas las sucursales</option>
                <For each={branches()?.data}>{(b) => <option value={b._id}>{b.name}</option>}</For>
              </select>

              <select class="input-field" value={statusInput()} onChange={(e) => setStatusInput(e.target.value)}>
                <option value="">Todos los estados</option>
                <option value="quote">Cotización</option>
                <option value="confirmed">Confirmada</option>
                <option value="delivered">Entregada</option>
                <option value="cancelled">Cancelada</option>
              </select>
            </div>

            <div class="flex gap-3 mt-4">
              <button onClick={applyFilters} class="btn-primary">🔍 Buscar</button>
              <button onClick={clearFilters} class="btn-secondary">✕ Limpiar filtros</button>
            </div>
          </div>

          <div class="card overflow-hidden p-0">
            <Show when={sales.loading}>
              <div class="p-8 text-center text-gray-500 dark:text-gray-400">Cargando ventas...</div>
            </Show>

            <Show when={sales.error}>
              <div class="p-8 text-center text-red-500">Error al cargar ventas</div>
            </Show>

            <Show when={sales()}>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-gray-200 dark:border-gray-800">
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">No.</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Cliente</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Sucursal</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Estado</th>
                    <th class="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  <For each={sales()?.data}>
                    {(sale) => (
                      <tr class="border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {sale.controlNumber ? `#${sale.controlNumber}` : "-"}
                        </td>
                        <td class="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                          {sale.client?.businessName || sale.client?.name || "Consumidor final"}
                        </td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">{sale.branch?.name}</td>
                        <td class="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">${sale.total.toFixed(2)}</td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-1.5">
                            <span class={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[sale.status]}`}></span>
                            <span class="text-xs text-gray-600 dark:text-gray-400">{STATUS_LABEL[sale.status]}</span>
                          </div>
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-2 justify-end">
                            <button
                              onClick={() => openDetail(sale)}
                              title="Ver detalle"
                              class="text-xs px-2.5 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                            >
                              👁️
                            </button>
                            <Show when={sale.status === "quote" && auth.hasPermission("sales.update")}>
                              <button
                                onClick={() => openEdit(sale)}
                                class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                              >
                                Editar
                              </button>
                            </Show>
                          </div>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              <Show when={sales()?.pagination}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={sales().pagination.totalPages}
                  onPageChange={setCurrentPage}
                />
              </Show>
            </Show>
          </div>
        </div>

        <Show when={showFormModal()}>
          <SaleFormModal sale={editingSale()} onClose={() => setShowFormModal(false)} onSaved={handleSaved} />
        </Show>

        <Show when={showDetailModal()}>
          <SaleDetailModal
            sale={detailSale()}
            onClose={() => setShowDetailModal(false)}
            onChanged={refetch}
          />
        </Show>
      </Layout>
    </ProtectedRoute>
  );
}

export default Sales;
