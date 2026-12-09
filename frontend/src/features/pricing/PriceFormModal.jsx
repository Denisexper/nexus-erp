import { createSignal, createEffect, Show } from "solid-js";
import { productPricesApi } from "../../services/productPrices.api";
import { showToast } from "../../utils/toast";

function PriceFormModal(props) {
  const [mode, setMode] = createSignal("price"); // 'price' | 'margin'
  const [price, setPrice] = createSignal("");
  const [marginPercent, setMarginPercent] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");

  createEffect(() => {
    setMode("price");
    setPrice(props.row?.currentPrice?.price ?? "");
    setMarginPercent("");
    setError("");
  });

  const hasCost = () => props.row?.averageUnitCost != null;
  const estimatedPrice = () => {
    if (mode() !== "margin" || !hasCost() || marginPercent() === "") return null;
    return (props.row.averageUnitCost * (1 + Number(marginPercent()) / 100)).toFixed(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const payload = mode() === "margin" ? { marginPercent: marginPercent() } : { price: price() };

    try {
      await productPricesApi.setPrice(props.row.product._id, payload);
      showToast.success("Precio actualizado correctamente");
      props.onSaved();
    } catch (err) {
      setError(err.message);
      showToast.error(err.message);
    }

    setLoading(false);
  };

  return (
    <div class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div class="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl w-full max-w-md shadow-xl">
        <div class="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
            Fijar precio
          </h2>
          <button onClick={props.onClose} class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} class="p-6 space-y-4">
          <div>
            <p class="text-sm font-medium text-gray-900 dark:text-white">{props.row?.product?.name}</p>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              Costo promedio actual: {hasCost() ? `$${props.row.averageUnitCost.toFixed(2)}` : "sin costo todavía"}
            </p>
          </div>

          <div class="flex gap-4">
            <label class="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input type="radio" name="mode" checked={mode() === "price"} onChange={() => setMode("price")} />
              Precio directo
            </label>
            <label class="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="radio"
                name="mode"
                checked={mode() === "margin"}
                disabled={!hasCost()}
                onChange={() => setMode("margin")}
              />
              Por margen sobre costo
            </label>
          </div>

          <Show
            when={mode() === "price"}
            fallback={
              <div>
                <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Margen de ganancia (%) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  class="input-field w-full"
                  value={marginPercent()}
                  onInput={(e) => setMarginPercent(e.target.value)}
                />
                <Show when={estimatedPrice()}>
                  <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Precio resultante: ${estimatedPrice()}
                  </p>
                </Show>
              </div>
            }
          >
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Precio de venta *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                class="input-field w-full"
                value={price()}
                onInput={(e) => setPrice(e.target.value)}
              />
            </div>
          </Show>

          <Show when={error()}>
            <div class="bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 px-4 py-3 rounded-md text-sm">
              {error()}
            </div>
          </Show>

          <div class="flex gap-3 pt-2">
            <button type="button" onClick={props.onClose} class="btn-secondary flex-1">
              Cancelar
            </button>
            <button type="submit" disabled={loading()} class="btn-primary flex-1 disabled:opacity-50">
              {loading() ? "Guardando..." : "Guardar precio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PriceFormModal;
