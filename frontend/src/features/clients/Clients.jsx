import { createSignal, createResource, Show, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { clientsApi } from "../../services/clients.api";
import { useAuth } from "../../context/AuthContext";
import ProtectedRoute from "../../components/ProtectedRoute";
import Layout from "../../components/layout/Layout";
import Pagination from "../../components/Pagination";
import { showToast } from "../../utils/toast";
import ClientFormModal from "./ClientFormModal";
import ClientHistoryModal from "./ClientHistoryModal";
import ClientDetailModal from "./ClientDetailModal";

function Clients() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.hasPermission("clients.view")) {
    navigate("/dashboard");
    return null;
  }

  const [currentPage, setCurrentPage] = createSignal(1);
  const [limit] = createSignal(10);

  const [searchInput, setSearchInput] = createSignal("");
  const [typeInput, setTypeInput] = createSignal("");
  const [statusInput, setStatusInput] = createSignal("");

  const [appliedFilters, setAppliedFilters] = createSignal({
    search: "",
    clientType: "",
    isActive: "",
  });

  const [clients, { refetch }] = createResource(
    () => ({
      ...appliedFilters(),
      page: currentPage(),
      limit: limit(),
    }),
    (params) => {
      const filters = {};
      if (params.search) filters.search = params.search;
      if (params.clientType) filters.clientType = params.clientType;
      if (params.isActive !== "" && params.isActive !== undefined) {
        filters.isActive = params.isActive;
      }
      filters.page = params.page;
      filters.limit = params.limit;
      return clientsApi.getAll(filters);
    },
  );

  const [showFormModal, setShowFormModal] = createSignal(false);
  const [editingClient, setEditingClient] = createSignal(null);

  const [showHistoryModal, setShowHistoryModal] = createSignal(false);
  const [selectedClient, setSelectedClient] = createSignal(null);

  const [showDetailModal, setShowDetailModal] = createSignal(false);
  const [detailClient, setDetailClient] = createSignal(null);

  const applyFilters = () => {
    setAppliedFilters({
      search: searchInput(),
      clientType: typeInput(),
      isActive: statusInput(),
    });
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setSearchInput("");
    setTypeInput("");
    setStatusInput("");
    setAppliedFilters({ search: "", clientType: "", isActive: "" });
    setCurrentPage(1);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const openCreate = () => {
    setEditingClient(null);
    setShowFormModal(true);
  };

  const openEdit = (client) => {
    setEditingClient(client);
    setShowFormModal(true);
  };

  const openHistory = (client) => {
    setSelectedClient(client);
    setShowHistoryModal(true);
  };

  const openDetail = (client) => {
    setDetailClient(client);
    setShowDetailModal(true);
  };

  const handleSaved = () => {
    setShowFormModal(false);
    refetch();
  };

  const toggleStatus = async (client) => {
    const action = client.isActive ? "desactivar" : "activar";
    const displayName = client.businessName || client.name || "Consumidor final";
    showToast.confirm(
      `¿Estás seguro de ${action} ${displayName}?`,
      async () => {
        try {
          if (client.isActive) {
            await clientsApi.deactivate(client._id);
          } else {
            await clientsApi.activate(client._id);
          }
          refetch();
          showToast.success(
            `Cliente ${action === "desactivar" ? "desactivado" : "activado"} correctamente`,
          );
        } catch (error) {
          showToast.error(error.message);
        }
      },
    );
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div class="p-8 max-w-6xl mx-auto">
          {/* Header */}
          <div class="flex justify-between items-center mb-8">
            <div>
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
                Clientes
              </h1>
              <p class="text-gray-500 dark:text-gray-400 mt-1">
                Catálogo de clientes para facturar (Factura o Crédito Fiscal)
              </p>
            </div>
            <Show when={auth.hasPermission("clients.create")}>
              <button onClick={openCreate} class="btn-primary">
                + Nuevo cliente
              </button>
            </Show>
          </div>

          {/* Filtros */}
          <div class="card mb-6">
            <p class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">
              Filtros
            </p>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                class="input-field"
                placeholder="Buscar por nombre o documento..."
                value={searchInput()}
                onInput={(e) => setSearchInput(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && applyFilters()}
              />

              <select
                class="input-field"
                value={typeInput()}
                onChange={(e) => setTypeInput(e.target.value)}
              >
                <option value="">Todos los tipos</option>
                <option value="consumidor_final">Consumidor final</option>
                <option value="credito_fiscal">Crédito fiscal</option>
              </select>

              <select
                class="input-field"
                value={statusInput()}
                onChange={(e) => setStatusInput(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="true">Activos</option>
                <option value="false">Inactivos</option>
              </select>
            </div>

            <div class="flex gap-3 mt-4">
              <button onClick={applyFilters} class="btn-primary">
                🔍 Buscar
              </button>
              <button onClick={clearFilters} class="btn-secondary">
                ✕ Limpiar filtros
              </button>
            </div>
          </div>

          {/* Tabla */}
          <div class="card overflow-hidden p-0">
            <Show when={clients.loading}>
              <div class="p-8 text-center text-gray-500 dark:text-gray-400">
                Cargando clientes...
              </div>
            </Show>

            <Show when={clients.error}>
              <div class="p-8 text-center text-red-500">
                Error al cargar clientes
              </div>
            </Show>

            <Show when={clients()}>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-gray-200 dark:border-gray-800">
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Cliente
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Tipo
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Documento
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Contacto
                    </th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Estado
                    </th>
                    <th class="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  <For each={clients()?.data}>
                    {(client) => (
                      <tr class="border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <td class="px-6 py-4">
                          <p class="text-sm font-medium text-gray-900 dark:text-white">
                            {client.businessName || client.name || "Consumidor final"}
                          </p>
                        </td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {client.clientType === "credito_fiscal" ? "Crédito fiscal" : "Consumidor final"}
                        </td>
                        <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400">
                          {client.documentNumber
                            ? `${client.documentType ? client.documentType.toUpperCase() + " " : ""}${client.documentNumber}`
                            : "-"}
                        </td>
                        <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400">
                          <p>{client.phone || "-"}</p>
                          <p>{client.email || "-"}</p>
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-1.5">
                            <span
                              class={`w-1.5 h-1.5 rounded-full ${client.isActive ? "bg-green-500" : "bg-red-500"}`}
                            ></span>
                            <span class="text-xs text-gray-600 dark:text-gray-400">
                              {client.isActive ? "Activo" : "Inactivo"}
                            </span>
                          </div>
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-2 justify-end">
                            <button
                              onClick={() => openDetail(client)}
                              title="Ver detalle"
                              class="text-xs px-2.5 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                            >
                              👁️
                            </button>
                            <Show when={auth.hasPermission("logs.read")}>
                              <button
                                onClick={() => openHistory(client)}
                                class="text-xs px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                              >
                                Historial
                              </button>
                            </Show>
                            <Show when={auth.hasPermission("clients.update")}>
                              <button
                                onClick={() => openEdit(client)}
                                class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                              >
                                Editar
                              </button>
                            </Show>
                            <Show
                              when={
                                (client.isActive && auth.hasPermission("clients.deactivate")) ||
                                (!client.isActive && auth.hasPermission("clients.activate"))
                              }
                            >
                              <button
                                onClick={() => toggleStatus(client)}
                                class={`text-xs px-3 py-1.5 rounded-md border transition-colors ${
                                  client.isActive
                                    ? "border-orange-200 dark:border-orange-500/30 text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/10"
                                    : "border-green-200 dark:border-green-500/30 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-500/10"
                                }`}
                              >
                                {client.isActive ? "🔒 Desactivar" : "✅ Activar"}
                              </button>
                            </Show>
                          </div>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              <Show when={clients()?.pagination}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={clients().pagination.totalPages}
                  onPageChange={handlePageChange}
                />
              </Show>
            </Show>
          </div>
        </div>

        <Show when={showFormModal()}>
          <ClientFormModal
            client={editingClient()}
            onClose={() => setShowFormModal(false)}
            onSaved={handleSaved}
          />
        </Show>

        <Show when={showHistoryModal()}>
          <ClientHistoryModal
            client={selectedClient()}
            onClose={() => setShowHistoryModal(false)}
          />
        </Show>

        <Show when={showDetailModal()}>
          <ClientDetailModal
            client={detailClient()}
            onClose={() => setShowDetailModal(false)}
          />
        </Show>
      </Layout>
    </ProtectedRoute>
  );
}

export default Clients;
