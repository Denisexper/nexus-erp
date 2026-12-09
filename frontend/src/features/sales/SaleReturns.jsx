import { createSignal, createResource, Show, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { saleReturnsApi } from "../../services/saleReturns.api";
import { useAuth } from "../../context/AuthContext";
import ProtectedRoute from "../../components/ProtectedRoute";
import Layout from "../../components/layout/Layout";
import Pagination from "../../components/Pagination";
import { showToast } from "../../utils/toast";

const STATUS_LABEL = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
};

const STATUS_DOT = {
  pending: "bg-amber-500",
  approved: "bg-green-500",
  rejected: "bg-red-500",
};

function SaleReturns() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.hasPermission("sales.return.view")) {
    navigate("/dashboard");
    return null;
  }

  const [currentPage, setCurrentPage] = createSignal(1);
  const [limit] = createSignal(10);
  const [statusInput, setStatusInput] = createSignal("");
  const [appliedStatus, setAppliedStatus] = createSignal("");
  const [actionLoading, setActionLoading] = createSignal(null);

  const [returns, { refetch }] = createResource(
    () => ({ status: appliedStatus(), page: currentPage(), limit: limit() }),
    (params) => {
      const filters = { page: params.page, limit: params.limit };
      if (params.status) filters.status = params.status;
      return saleReturnsApi.getAll(filters);
    },
  );

  const applyFilters = () => {
    setAppliedStatus(statusInput());
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setStatusInput("");
    setAppliedStatus("");
    setCurrentPage(1);
  };

  const approve = async (saleReturn) => {
    setActionLoading(saleReturn._id);
    try {
      await saleReturnsApi.approve(saleReturn._id);
      showToast.success("Devolución aprobada: inventario reingresado");
      refetch();
    } catch (error) {
      showToast.error(error.message);
    }
    setActionLoading(null);
  };

  const reject = (saleReturn) => {
    showToast.confirm("¿Rechazar esta devolución?", async () => {
      setActionLoading(saleReturn._id);
      try {
        await saleReturnsApi.reject(saleReturn._id);
        showToast.success("Devolución rechazada");
        refetch();
      } catch (error) {
        showToast.error(error.message);
      }
      setActionLoading(null);
    });
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div class="p-8 max-w-6xl mx-auto">
          <div class="flex justify-between items-center mb-8">
            <div>
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
                Devoluciones
              </h1>
              <p class="text-gray-500 dark:text-gray-400 mt-1">
                Solicitudes de devolución sobre ventas entregadas
              </p>
            </div>
          </div>

          <div class="card mb-6">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select class="input-field" value={statusInput()} onChange={(e) => setStatusInput(e.target.value)}>
                <option value="">Todos los estados</option>
                <option value="pending">Pendiente</option>
                <option value="approved">Aprobada</option>
                <option value="rejected">Rechazada</option>
              </select>
            </div>

            <div class="flex gap-3 mt-4">
              <button onClick={applyFilters} class="btn-primary">🔍 Buscar</button>
              <button onClick={clearFilters} class="btn-secondary">✕ Limpiar filtros</button>
            </div>
          </div>

          <div class="card overflow-hidden p-0">
            <Show when={returns.loading}>
              <div class="p-8 text-center text-gray-500 dark:text-gray-400">Cargando devoluciones...</div>
            </Show>

            <Show when={returns.error}>
              <div class="p-8 text-center text-red-500">Error al cargar devoluciones</div>
            </Show>

            <Show when={returns()}>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-gray-200 dark:border-gray-800">
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Venta</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Producto</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Cant.</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Reembolso</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Motivo</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Estado</th>
                    <th class="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  <For each={returns()?.data}>
                    {(saleReturn) => (
                      <tr class="border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {saleReturn.sale?.controlNumber ? `#${saleReturn.sale.controlNumber}` : "-"}
                        </td>
                        <td class="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">{saleReturn.product?.name}</td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">{saleReturn.quantity}</td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">${saleReturn.refundAmount.toFixed(2)}</td>
                        <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400 max-w-[200px] truncate" title={saleReturn.reason}>
                          {saleReturn.reason}
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-1.5">
                            <span class={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[saleReturn.status]}`}></span>
                            <span class="text-xs text-gray-600 dark:text-gray-400">{STATUS_LABEL[saleReturn.status]}</span>
                          </div>
                        </td>
                        <td class="px-6 py-4">
                          <Show when={saleReturn.status === "pending" && auth.hasPermission("sales.return.approve")}>
                            <div class="flex items-center gap-2 justify-end">
                              <button
                                disabled={actionLoading() === saleReturn._id}
                                onClick={() => approve(saleReturn)}
                                class="text-xs px-3 py-1.5 rounded-md border border-mint-600/30 text-mint-700 dark:text-mint hover:bg-mint-600/10 transition-colors disabled:opacity-50"
                              >
                                Aprobar
                              </button>
                              <button
                                disabled={actionLoading() === saleReturn._id}
                                onClick={() => reject(saleReturn)}
                                class="text-xs px-3 py-1.5 rounded-md border border-coral-600/30 text-coral-600 dark:text-coral hover:bg-coral-50 dark:hover:bg-coral/10 transition-colors disabled:opacity-50"
                              >
                                Rechazar
                              </button>
                            </div>
                          </Show>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              <Show when={returns()?.pagination}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={returns().pagination.totalPages}
                  onPageChange={setCurrentPage}
                />
              </Show>
            </Show>
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}

export default SaleReturns;
