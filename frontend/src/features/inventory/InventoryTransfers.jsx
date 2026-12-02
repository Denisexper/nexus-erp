import { createSignal, createResource, Show, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { inventoryTransfersApi } from "../../services/inventoryTransfers.api";
import { useAuth } from "../../context/AuthContext";
import ProtectedRoute from "../../components/ProtectedRoute";
import Layout from "../../components/layout/Layout";
import Pagination from "../../components/Pagination";
import { showToast } from "../../utils/toast";
import TransferFormModal from "./TransferFormModal";
import TransferDispatchModal from "./TransferDispatchModal";
import TransferReceiveModal from "./TransferReceiveModal";
import ReportIncidentModal from "./ReportIncidentModal";
import TransferDetailModal from "./TransferDetailModal";

// ERS v1.1 6.9.19: DRAFT -> AUTHORIZED -> IN_TRANSIT -> PARTIALLY_RECEIVED
// -> RECEIVED, con las ramas WITH_DISCREPANCY y CANCELLED.
const STATUS_LABELS = {
  draft: "Borrador",
  authorized: "Autorizado",
  in_transit: "En tránsito",
  partially_received: "Recibido parcial",
  received: "Recibido",
  with_discrepancy: "Discrepancia",
  cancelled: "Cancelado",
};

const STATUS_BADGE_CLASS = {
  draft: "bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400",
  authorized: "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400",
  in_transit: "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400",
  partially_received: "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400",
  received: "bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400",
  with_discrepancy: "bg-coral-50 dark:bg-coral/10 text-coral-600 dark:text-coral",
  cancelled: "bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400",
};

function InventoryTransfers() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.hasPermission("inventory.transfer")) {
    navigate("/dashboard");
    return null;
  }

  const [currentPage, setCurrentPage] = createSignal(1);
  const [limit] = createSignal(15);
  const [statusFilter, setStatusFilter] = createSignal("");

  const [transfers, { refetch }] = createResource(
    () => ({ status: statusFilter(), page: currentPage(), limit: limit() }),
    (params) => inventoryTransfersApi.getAll(params),
  );

  const [showFormModal, setShowFormModal] = createSignal(false);
  const [showDispatchModal, setShowDispatchModal] = createSignal(false);
  const [showReceiveModal, setShowReceiveModal] = createSignal(false);
  const [showIncidentModal, setShowIncidentModal] = createSignal(false);
  const [showDetailModal, setShowDetailModal] = createSignal(false);
  const [activeTransfer, setActiveTransfer] = createSignal(null);
  const [actionLoading, setActionLoading] = createSignal(false);

  const handlePageChange = (page) => setCurrentPage(page);

  const handleCreated = () => {
    setShowFormModal(false);
    refetch();
  };

  const authorize = (transfer) => {
    showToast.confirm(`¿Autorizar el traslado ${transfer.transferCode}?`, async () => {
      setActionLoading(true);
      try {
        await inventoryTransfersApi.authorize(transfer.id);
        showToast.success("Traslado autorizado correctamente");
        refetch();
      } catch (error) {
        showToast.error(error.message);
      }
      setActionLoading(false);
    });
  };

  const cancel = (transfer) => {
    showToast.confirm(`¿Cancelar el traslado ${transfer.transferCode}? No se puede deshacer.`, async () => {
      setActionLoading(true);
      try {
        await inventoryTransfersApi.cancel(transfer.id, {});
        showToast.success("Traslado cancelado correctamente");
        refetch();
      } catch (error) {
        showToast.error(error.message);
      }
      setActionLoading(false);
    });
  };

  const openDispatch = (transfer) => {
    setActiveTransfer(transfer);
    setShowDispatchModal(true);
  };

  const handleDispatched = () => {
    setShowDispatchModal(false);
    refetch();
  };

  const openReceive = (transfer) => {
    setActiveTransfer(transfer);
    setShowReceiveModal(true);
  };

  const openIncident = (transfer) => {
    setActiveTransfer(transfer);
    setShowIncidentModal(true);
  };

  const openDetail = (transfer) => {
    setActiveTransfer(transfer);
    setShowDetailModal(true);
  };

  const handleReceived = () => {
    setShowReceiveModal(false);
    refetch();
  };

  const handleIncidentReported = () => {
    setShowIncidentModal(false);
    refetch();
  };

  const resumeFromIncident = (transfer) => {
    showToast.confirm(`¿Reanudar el traslado ${transfer.transferCode}? Vuelve a tránsito tal cual estaba, sin tocar el inventario.`, async () => {
      setActionLoading(true);
      try {
        await inventoryTransfersApi.resolveIncident(transfer.id, { action: "resume" });
        showToast.success("Traslado reanudado correctamente");
        refetch();
      } catch (error) {
        showToast.error(error.message);
      }
      setActionLoading(false);
    });
  };

  const writeOffFromIncident = (transfer) => {
    showToast.confirm(
      `¿Dar por perdida la mercancía pendiente del traslado ${transfer.transferCode}? Se registra un ajuste y el traslado se cierra. No se puede deshacer.`,
      async () => {
        setActionLoading(true);
        try {
          await inventoryTransfersApi.resolveIncident(transfer.id, { action: "write_off" });
          showToast.success("Mercancía dada de baja correctamente");
          refetch();
        } catch (error) {
          showToast.error(error.message);
        }
        setActionLoading(false);
      },
    );
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div class="p-8 max-w-6xl mx-auto">
          <div class="flex justify-between items-center mb-8">
            <div>
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
                Traslados entre almacenes
              </h1>
              <p class="text-gray-500 dark:text-gray-400 mt-1">
                Movimiento de mercancía del almacén de distribución hacia las sucursales
              </p>
            </div>
            <button onClick={() => setShowFormModal(true)} class="btn-primary">
              + Nuevo traslado
            </button>
          </div>

          <div class="card mb-6">
            <p class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Filtros</p>
            <select class="input-field" value={statusFilter()} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Todos los estados</option>
              <For each={Object.entries(STATUS_LABELS)}>
                {([value, label]) => <option value={value}>{label}</option>}
              </For>
            </select>
          </div>

          <div class="card overflow-hidden p-0">
            <Show when={transfers.loading}>
              <div class="p-8 text-center text-gray-500 dark:text-gray-400">Cargando traslados...</div>
            </Show>
            <Show when={transfers.error}>
              <div class="p-8 text-center text-red-500">Error al cargar traslados</div>
            </Show>
            <Show when={transfers()}>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-gray-200 dark:border-gray-800">
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Código
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Origen → Destino
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Vehículo / Conductor
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Fecha
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Estado
                    </th>
                    <th class="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  <For each={transfers()?.data}>
                    {(transfer) => (
                      <tr class="border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <td class="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                          {transfer.transferCode}
                        </td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {transfer.sourceWarehouse?.name} → {transfer.destinationWarehouse?.name}
                        </td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          <Show when={transfer.vehicle} fallback="—">
                            {transfer.vehicle?.plate} · {transfer.driverEmployee?.firstName} {transfer.driverEmployee?.lastName}
                          </Show>
                        </td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {new Date(transfer.transferDate).toLocaleDateString("es-ES")}
                        </td>
                        <td class="px-6 py-4">
                          <span class={`text-xs px-2 py-1 rounded-md ${STATUS_BADGE_CLASS[transfer.status]}`}>
                            {STATUS_LABELS[transfer.status] || transfer.status}
                          </span>
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openDetail(transfer)}
                              title="Ver detalle"
                              class="text-xs px-2.5 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                            >
                              👁️
                            </button>
                            <Show when={transfer.status === "draft"}>
                              <Show when={auth.hasPermission("inventory.transfer.authorize")}>
                                <button
                                  disabled={actionLoading()}
                                  onClick={() => authorize(transfer)}
                                  class="text-xs px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50"
                                >
                                  Autorizar
                                </button>
                              </Show>
                              <Show when={auth.hasPermission("inventory.transfer")}>
                                <button
                                  disabled={actionLoading()}
                                  onClick={() => cancel(transfer)}
                                  class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
                                >
                                  Cancelar
                                </button>
                              </Show>
                            </Show>
                            <Show when={transfer.status === "authorized"}>
                              <Show when={auth.hasPermission("inventory.transfer.dispatch")}>
                                <button
                                  onClick={() => openDispatch(transfer)}
                                  class="text-xs px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                >
                                  Despachar
                                </button>
                              </Show>
                              <Show when={auth.hasPermission("inventory.transfer")}>
                                <button
                                  disabled={actionLoading()}
                                  onClick={() => cancel(transfer)}
                                  class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
                                >
                                  Cancelar
                                </button>
                              </Show>
                            </Show>
                            <Show when={["in_transit", "partially_received"].includes(transfer.status)}>
                              <Show when={auth.hasPermission("inventory.transfer.receive")}>
                                <button
                                  onClick={() => openReceive(transfer)}
                                  class="text-xs px-3 py-1.5 rounded-md border border-green-200 dark:border-green-500/30 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-500/10 transition-colors"
                                >
                                  Recibir
                                </button>
                              </Show>
                              <Show when={auth.hasPermission("inventory.transfer.discrepancy")}>
                                <button
                                  onClick={() => openIncident(transfer)}
                                  class="text-xs px-3 py-1.5 rounded-md border border-coral-200 dark:border-coral/30 text-coral-600 dark:text-coral hover:bg-coral-50 dark:hover:bg-coral/10 transition-colors"
                                >
                                  Discrepancia
                                </button>
                              </Show>
                            </Show>
                            <Show when={transfer.status === "with_discrepancy" && !transfer.discrepancyResolvedAt && auth.hasPermission("inventory.transfer.discrepancy")}>
                              <button
                                disabled={actionLoading()}
                                onClick={() => resumeFromIncident(transfer)}
                                class="text-xs px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50"
                              >
                                Reanudar
                              </button>
                              <button
                                disabled={actionLoading()}
                                onClick={() => writeOffFromIncident(transfer)}
                                class="text-xs px-3 py-1.5 rounded-md border border-coral-200 dark:border-coral/30 text-coral-600 dark:text-coral hover:bg-coral-50 dark:hover:bg-coral/10 transition-colors disabled:opacity-50"
                              >
                                Dar por perdida
                              </button>
                            </Show>
                          </div>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              <Show when={transfers()?.pagination}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={transfers().pagination.totalPages}
                  onPageChange={handlePageChange}
                />
              </Show>
            </Show>
          </div>
        </div>

        <Show when={showFormModal()}>
          <TransferFormModal onClose={() => setShowFormModal(false)} onSaved={handleCreated} />
        </Show>

        <Show when={showDispatchModal()}>
          <TransferDispatchModal
            transfer={activeTransfer()}
            onClose={() => setShowDispatchModal(false)}
            onSaved={handleDispatched}
          />
        </Show>

        <Show when={showReceiveModal()}>
          <TransferReceiveModal
            transfer={activeTransfer()}
            onClose={() => setShowReceiveModal(false)}
            onSaved={handleReceived}
          />
        </Show>

        <Show when={showIncidentModal()}>
          <ReportIncidentModal
            transfer={activeTransfer()}
            onClose={() => setShowIncidentModal(false)}
            onSaved={handleIncidentReported}
          />
        </Show>

        <Show when={showDetailModal()}>
          <TransferDetailModal
            transfer={activeTransfer()}
            onClose={() => setShowDetailModal(false)}
          />
        </Show>
      </Layout>
    </ProtectedRoute>
  );
}

export default InventoryTransfers;
