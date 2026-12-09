import { createSignal, createResource, createEffect, Show, For } from "solid-js";
import { saleReturnsApi } from "../../services/saleReturns.api";
import { inventoryApi } from "../../services/inventory.api";
import { warehousesApi } from "../../services/warehouses.api";
import { locationsApi } from "../../services/locations.api";
import { showToast } from "../../utils/toast";

const extractId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value._id || value.id || "";
};

// La venta ya se entregó (único estado desde el que se puede devolver) — la
// sucursal queda fija, el usuario solo elige qué línea, cuánto, a qué lote y
// a qué ubicación de ESA sucursal reingresa.
function SaleReturnFormModal(props) {
  const details = () => props.sale?.details || [];

  const [saleDetail, setSaleDetail] = createSignal("");
  const [quantity, setQuantity] = createSignal("");
  const [lot, setLot] = createSignal("");
  const [warehouse, setWarehouse] = createSignal("");
  const [location, setLocation] = createSignal("");
  const [reason, setReason] = createSignal("");

  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");

  createEffect(() => {
    setSaleDetail(details()[0]?._id || "");
  });

  const selectedDetail = () => details().find((d) => d._id === saleDetail());
  const selectedProductId = () => extractId(selectedDetail()?.product);

  const [warehouses] = createResource(() => extractId(props.sale?.branch), (branchId) =>
    branchId ? warehousesApi.getAll({ branch: branchId, isActive: true, limit: 1000 }) : null,
  );
  const [locations] = createResource(warehouse, (w) =>
    w ? locationsApi.getAll({ warehouse: w, type: "storage", isActive: true, limit: 1000 }) : null,
  );
  const [lots] = createResource(selectedProductId, (productId) =>
    productId ? inventoryApi.getLots({ product: productId, limit: 100 }) : null,
  );

  // Si cambia la línea elegida, el lote ya no necesariamente corresponde al
  // nuevo producto.
  createEffect(() => {
    selectedProductId();
    setLot("");
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await saleReturnsApi.create({
        sale: props.sale._id,
        saleDetail: saleDetail(),
        quantity: Number(quantity()),
        lot: lot(),
        location: location(),
        reason: reason(),
      });
      showToast.success("Devolución solicitada correctamente");
      props.onSaved();
    } catch (err) {
      setError(err.message);
      showToast.error(err.message);
    }

    setLoading(false);
  };

  return (
    <div class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div class="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl w-full max-w-lg shadow-xl max-h-[90vh] flex flex-col">
        <div class="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
            Solicitar devolución
          </h2>
          <button onClick={props.onClose} class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} class="p-6 space-y-4 overflow-y-auto">
          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Producto vendido *
            </label>
            <select class="input-field w-full" required value={saleDetail()} onChange={(e) => setSaleDetail(e.target.value)}>
              <For each={details()}>
                {(d) => (
                  <option value={d._id}>
                    {d.product?.name} — vendidos: {d.quantity}
                  </option>
                )}
              </For>
            </select>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Cantidad a devolver *
            </label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              max={selectedDetail()?.quantity}
              required
              class="input-field w-full"
              value={quantity()}
              onInput={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Lote al que reingresa *
            </label>
            <Show when={!lots.loading} fallback={<div class="input-field bg-gray-100 dark:bg-gray-800">Cargando...</div>}>
              <select class="input-field w-full" required disabled={!selectedProductId()} value={lot()} onChange={(e) => setLot(e.target.value)}>
                <option value="">Selecciona...</option>
                <For each={(lots()?.data || []).filter((l) => ["placed", "partially_placed"].includes(l.status))}>
                  {(l) => <option value={l._id}>{l.lotCode}</option>}
                </For>
              </select>
            </Show>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Almacén *
              </label>
              <select
                class="input-field w-full"
                required
                value={warehouse()}
                onChange={(e) => { setWarehouse(e.target.value); setLocation(""); }}
              >
                <option value="">Selecciona...</option>
                <For each={warehouses()?.data}>{(w) => <option value={w._id}>{w.name}</option>}</For>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Ubicación *
              </label>
              <select class="input-field w-full" required disabled={!warehouse()} value={location()} onChange={(e) => setLocation(e.target.value)}>
                <option value="">Selecciona...</option>
                <For each={locations()?.data}>{(l) => <option value={l._id}>{l.code}</option>}</For>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Motivo *
            </label>
            <textarea
              required
              rows="2"
              class="input-field w-full"
              value={reason()}
              onInput={(e) => setReason(e.target.value)}
            />
          </div>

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
              {loading() ? "Guardando..." : "Solicitar devolución"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SaleReturnFormModal;
