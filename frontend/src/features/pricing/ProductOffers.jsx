import { createSignal, createResource, Show, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { productOffersApi } from "../../services/productOffers.api";
import { branchesApi } from "../../services/branches.api";
import { useAuth } from "../../context/AuthContext";
import ProtectedRoute from "../../components/ProtectedRoute";
import Layout from "../../components/layout/Layout";
import Pagination from "../../components/Pagination";
import { showToast } from "../../utils/toast";
import OfferFormModal from "./OfferFormModal";

function ProductOffers() {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.hasPermission("offers.view")) {
    navigate("/dashboard");
    return null;
  }

  const [currentPage, setCurrentPage] = createSignal(1);
  const [limit] = createSignal(10);
  const [branchInput, setBranchInput] = createSignal("");
  const [statusInput, setStatusInput] = createSignal("");
  const [appliedFilters, setAppliedFilters] = createSignal({ branch: "", isActive: "" });

  const [branches] = createResource(() => branchesApi.getAll({ isActive: true, limit: 1000 }));

  const [offers, { refetch }] = createResource(
    () => ({ ...appliedFilters(), page: currentPage(), limit: limit() }),
    (params) => {
      const filters = { page: params.page, limit: params.limit };
      if (params.branch) filters.branch = params.branch;
      if (params.isActive !== "" && params.isActive !== undefined) filters.isActive = params.isActive;
      return productOffersApi.getAll(filters);
    },
  );

  const [showFormModal, setShowFormModal] = createSignal(false);
  const [editingOffer, setEditingOffer] = createSignal(null);

  const applyFilters = () => {
    setAppliedFilters({ branch: branchInput(), isActive: statusInput() });
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setBranchInput("");
    setStatusInput("");
    setAppliedFilters({ branch: "", isActive: "" });
    setCurrentPage(1);
  };

  const openCreate = () => {
    setEditingOffer(null);
    setShowFormModal(true);
  };

  const openEdit = (offer) => {
    setEditingOffer(offer);
    setShowFormModal(true);
  };

  const handleSaved = () => {
    setShowFormModal(false);
    refetch();
  };

  const isOfferLive = (offer) => {
    const now = new Date();
    return offer.isActive && new Date(offer.startDate) <= now && now <= new Date(offer.endDate);
  };

  const deactivate = async (offer) => {
    showToast.confirm(`¿Estás seguro de desactivar esta oferta?`, async () => {
      try {
        await productOffersApi.deactivate(offer._id);
        refetch();
        showToast.success("Oferta desactivada correctamente");
      } catch (error) {
        showToast.error(error.message);
      }
    });
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div class="p-8 max-w-6xl mx-auto">
          <div class="flex justify-between items-center mb-8">
            <div>
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
                Ofertas
              </h1>
              <p class="text-gray-500 dark:text-gray-400 mt-1">
                Descuentos por sucursal, con vigencia por fecha
              </p>
            </div>
            <Show when={auth.hasPermission("offers.create")}>
              <button onClick={openCreate} class="btn-primary">
                + Nueva oferta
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
                <option value="true">Activas</option>
                <option value="false">Inactivas</option>
              </select>
            </div>

            <div class="flex gap-3 mt-4">
              <button onClick={applyFilters} class="btn-primary">🔍 Buscar</button>
              <button onClick={clearFilters} class="btn-secondary">✕ Limpiar filtros</button>
            </div>
          </div>

          <div class="card overflow-hidden p-0">
            <Show when={offers.loading}>
              <div class="p-8 text-center text-gray-500 dark:text-gray-400">Cargando ofertas...</div>
            </Show>

            <Show when={offers.error}>
              <div class="p-8 text-center text-red-500">Error al cargar ofertas</div>
            </Show>

            <Show when={offers()}>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-gray-200 dark:border-gray-800">
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Producto</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Sucursal</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Descuento</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Vigencia</th>
                    <th class="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Estado</th>
                    <th class="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  <For each={offers()?.data}>
                    {(offer) => (
                      <tr class="border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <td class="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">{offer.product?.name}</td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">{offer.branch?.name}</td>
                        <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                          {offer.discountType === "percentage" ? `${offer.discountValue}%` : `$${offer.discountValue}`}
                        </td>
                        <td class="px-6 py-4 text-xs text-gray-500 dark:text-gray-400">
                          {new Date(offer.startDate).toLocaleDateString("es-ES")} - {new Date(offer.endDate).toLocaleDateString("es-ES")}
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-1.5">
                            <span class={`w-1.5 h-1.5 rounded-full ${isOfferLive(offer) ? "bg-green-500" : "bg-gray-400"}`}></span>
                            <span class="text-xs text-gray-600 dark:text-gray-400">
                              {!offer.isActive ? "Desactivada" : isOfferLive(offer) ? "Vigente" : "Fuera de rango"}
                            </span>
                          </div>
                        </td>
                        <td class="px-6 py-4">
                          <div class="flex items-center gap-2 justify-end">
                            <Show when={auth.hasPermission("offers.update")}>
                              <button
                                onClick={() => openEdit(offer)}
                                class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                              >
                                Editar
                              </button>
                            </Show>
                            <Show when={offer.isActive && auth.hasPermission("offers.deactivate")}>
                              <button
                                onClick={() => deactivate(offer)}
                                class="text-xs px-3 py-1.5 rounded-md border border-orange-200 dark:border-orange-500/30 text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 transition-colors"
                              >
                                🔒 Desactivar
                              </button>
                            </Show>
                          </div>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              <Show when={offers()?.pagination}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={offers().pagination.totalPages}
                  onPageChange={setCurrentPage}
                />
              </Show>
            </Show>
          </div>
        </div>

        <Show when={showFormModal()}>
          <OfferFormModal offer={editingOffer()} onClose={() => setShowFormModal(false)} onSaved={handleSaved} />
        </Show>
      </Layout>
    </ProtectedRoute>
  );
}

export default ProductOffers;
