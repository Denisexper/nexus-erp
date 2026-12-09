import { createResource, Show, For } from "solid-js";
import { productPricesApi } from "../../services/productPrices.api";

function PriceHistoryModal(props) {
  const [history] = createResource(
    () => props.row?.product?._id,
    (productId) => productPricesApi.getHistory(productId, { limit: 50 }),
  );

  return (
    <div class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div class="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl w-full max-w-lg shadow-xl max-h-[80vh] flex flex-col">
        <div class="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div>
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
              Historial de precios
            </h2>
            <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{props.row?.product?.name}</p>
          </div>
          <button onClick={props.onClose} class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            ✕
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-6">
          <Show when={history.loading}>
            <div class="text-center py-8 text-gray-500 dark:text-gray-400">Cargando historial...</div>
          </Show>

          <Show when={history() && history().data}>
            <Show
              when={history().data.length > 0}
              fallback={
                <div class="text-center py-8 text-gray-500 dark:text-gray-400">
                  Este producto todavía no tiene precio fijado
                </div>
              }
            >
              <div class="space-y-3">
                <For each={history().data}>
                  {(entry) => (
                    <div class={`card ${entry.validTo === null ? "border-l-4 border-l-green-500" : ""}`}>
                      <div class="flex justify-between items-center">
                        <div>
                          <p class="text-sm font-semibold text-gray-900 dark:text-white">
                            ${entry.price.toFixed(2)}
                            <Show when={entry.marginPercent != null}>
                              <span class="text-xs text-gray-500 dark:text-gray-400 ml-2">
                                (margen {entry.marginPercent}%)
                              </span>
                            </Show>
                          </p>
                          <p class="text-xs text-gray-500 dark:text-gray-400">
                            {new Date(entry.validFrom).toLocaleDateString("es-ES")}
                            {" → "}
                            {entry.validTo ? new Date(entry.validTo).toLocaleDateString("es-ES") : "vigente"}
                          </p>
                        </div>
                        <Show when={entry.validTo === null}>
                          <span class="text-xs px-2 py-1 rounded-full bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400">
                            Vigente
                          </span>
                        </Show>
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>

        <div class="px-6 py-4 border-t border-gray-200 dark:border-gray-800">
          <button onClick={props.onClose} class="btn-secondary w-full">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

export default PriceHistoryModal;
