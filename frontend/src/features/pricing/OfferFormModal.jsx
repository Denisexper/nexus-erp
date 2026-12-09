import { createSignal, createResource, createEffect, Show, For } from "solid-js";
import { productOffersApi } from "../../services/productOffers.api";
import { branchesApi } from "../../services/branches.api";
import { productsApi } from "../../services/products.api";
import SearchableSelect from "../../components/SearchableSelect";
import { showToast } from "../../utils/toast";

const extractId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value._id || value.id || "";
};

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

function OfferFormModal(props) {
  const isEditing = () => !!props.offer;

  const [branch, setBranch] = createSignal("");
  const [product, setProduct] = createSignal("");
  const [productLabel, setProductLabel] = createSignal("");
  const [discountType, setDiscountType] = createSignal("percentage");
  const [discountValue, setDiscountValue] = createSignal("");
  const [startDate, setStartDate] = createSignal("");
  const [endDate, setEndDate] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");

  const [branches] = createResource(() => branchesApi.getAll({ isActive: true, limit: 1000 }));

  createEffect(() => {
    const offer = props.offer;
    setBranch(extractId(offer?.branch));
    setProduct(extractId(offer?.product));
    setProductLabel(offer?.product?.name || "");
    setDiscountType(offer?.discountType || "percentage");
    setDiscountValue(offer?.discountValue ?? "");
    setStartDate(toDateInput(offer?.startDate));
    setEndDate(toDateInput(offer?.endDate));
    setError("");
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const payload = {
      branch: branch(),
      product: product(),
      discountType: discountType(),
      discountValue: discountValue(),
      startDate: startDate(),
      endDate: endDate(),
    };

    try {
      if (isEditing()) {
        await productOffersApi.update(props.offer._id, payload);
        showToast.success("Oferta actualizada correctamente");
      } else {
        await productOffersApi.create(payload);
        showToast.success("Oferta creada exitosamente");
      }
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
            {isEditing() ? "Editar oferta" : "Nueva oferta"}
          </h2>
          <button onClick={props.onClose} class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} class="p-6 space-y-4 overflow-y-auto">
          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Sucursal *
            </label>
            <Show when={!branches.loading} fallback={<div class="input-field bg-gray-100 dark:bg-gray-800">Cargando...</div>}>
              <select class="input-field w-full" required value={branch()} onChange={(e) => setBranch(e.target.value)}>
                <option value="">Selecciona...</option>
                <For each={branches()?.data}>{(b) => <option value={b._id}>{b.name}</option>}</For>
              </select>
            </Show>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Producto *
            </label>
            <SearchableSelect
              required
              value={product()}
              displayLabel={productLabel()}
              onChange={(id, item) => {
                setProduct(id);
                setProductLabel(item?.name || "");
              }}
              placeholder="Buscar producto..."
              fetchOptions={async (search) => {
                const res = await productsApi.getAll({ search, isActive: true, limit: 20 });
                return res.data || [];
              }}
              getOptionLabel={(p) => p.name}
              getOptionSubLabel={(p) => p.internalCode}
            />
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Tipo de descuento *
              </label>
              <select class="input-field w-full" required value={discountType()} onChange={(e) => setDiscountType(e.target.value)}>
                <option value="percentage">Porcentaje</option>
                <option value="fixed">Monto fijo</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Valor del descuento *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={discountType() === "percentage" ? 100 : undefined}
                required
                class="input-field w-full"
                value={discountValue()}
                onInput={(e) => setDiscountValue(e.target.value)}
              />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fecha de inicio *
              </label>
              <input type="date" required class="input-field w-full" value={startDate()} onInput={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fecha de fin *
              </label>
              <input type="date" required class="input-field w-full" value={endDate()} onInput={(e) => setEndDate(e.target.value)} />
            </div>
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
              {loading() ? "Guardando..." : isEditing() ? "Actualizar" : "Crear"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default OfferFormModal;
