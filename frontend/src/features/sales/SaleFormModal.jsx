import { createSignal, createResource, createEffect, Show, For } from "solid-js";
import { createStore, produce } from "solid-js/store";
import { salesApi } from "../../services/sales.api";
import { branchesApi } from "../../services/branches.api";
import { clientsApi } from "../../services/clients.api";
import { productsApi } from "../../services/products.api";
import SearchableSelect from "../../components/SearchableSelect";
import { showToast } from "../../utils/toast";

const extractId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value._id || value.id || "";
};

const emptyLine = () => ({ product: "", productLabel: "", quantity: "", discountType: "", discountValue: "" });

function SaleFormModal(props) {
  const isEditing = () => !!props.sale;

  const [branch, setBranch] = createSignal("");
  const [client, setClient] = createSignal("");
  const [clientLabel, setClientLabel] = createSignal("");
  const [paymentMethod, setPaymentMethod] = createSignal("cash");
  const [lines, setLines] = createStore([emptyLine()]);

  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");

  const [branches] = createResource(() => branchesApi.getAll({ isActive: true, limit: 1000 }));

  createEffect(() => {
    const sale = props.sale;
    setBranch(extractId(sale?.branch));
    setClient(extractId(sale?.client));
    setClientLabel(sale?.client?.businessName || sale?.client?.name || "");
    setPaymentMethod(sale?.paymentMethod || "cash");
    if (sale?.details?.length) {
      setLines(sale.details.map((d) => ({
        product: extractId(d.product),
        productLabel: d.product?.name || "",
        quantity: d.quantity,
        discountType: d.offer ? "" : d.discountType || "",
        discountValue: d.offer ? "" : d.discountValue ?? "",
      })));
    } else {
      setLines([emptyLine()]);
    }
    setError("");
  });

  const addLine = () => {
    setLines(produce((arr) => arr.push(emptyLine())));
  };

  const removeLine = (index) => {
    setLines(produce((arr) => arr.splice(index, 1)));
  };

  const updateLine = (index, field, value) => {
    setLines(index, field, value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const payload = {
      branch: branch(),
      client: client() || null,
      paymentMethod: paymentMethod(),
      lines: lines.map((l) => {
        const line = { product: l.product, quantity: Number(l.quantity) };
        if (l.discountType) {
          line.discountType = l.discountType;
          line.discountValue = Number(l.discountValue);
        }
        return line;
      }),
    };

    try {
      if (isEditing()) {
        await salesApi.update(props.sale._id, payload);
        showToast.success("Venta actualizada correctamente");
      } else {
        await salesApi.create(payload);
        showToast.success("Cotización creada exitosamente");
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
      <div class="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl w-full max-w-4xl shadow-xl max-h-[92vh] flex flex-col">
        <div class="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
            {isEditing() ? "Editar cotización" : "Nueva venta"}
          </h2>
          <button onClick={props.onClose} class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} class="p-6 space-y-6 overflow-y-auto">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Sucursal *
              </label>
              <select
                class="input-field w-full"
                required
                disabled={isEditing()}
                value={branch()}
                onChange={(e) => setBranch(e.target.value)}
              >
                <option value="">Selecciona...</option>
                <For each={branches()?.data}>{(b) => <option value={b._id}>{b.name}</option>}</For>
              </select>
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Cliente (opcional — consumidor final de mostrador)
              </label>
              <SearchableSelect
                value={client()}
                displayLabel={clientLabel()}
                onChange={(id, item) => {
                  setClient(id);
                  setClientLabel(item?.businessName || item?.name || "");
                }}
                placeholder="Buscar cliente..."
                fetchOptions={async (search) => {
                  const res = await clientsApi.getAll({ search, isActive: true, limit: 20 });
                  return res.data || [];
                }}
                getOptionLabel={(c) => c.businessName || c.name || "Consumidor final"}
                getOptionSubLabel={(c) => c.documentNumber}
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Forma de pago *
              </label>
              <select class="input-field w-full" required value={paymentMethod()} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="cash">Efectivo</option>
                <option value="credit_card">Tarjeta de crédito</option>
                <option value="debit_card">Tarjeta de débito</option>
                <option value="transfer">Transferencia</option>
              </select>
            </div>
          </div>

          <div>
            <div class="flex justify-between items-center mb-2">
              <p class="text-sm font-medium text-gray-700 dark:text-gray-300">Productos</p>
              <button type="button" onClick={addLine} class="btn-secondary text-xs px-3 py-1.5">
                + Agregar línea
              </button>
            </div>

            <div class="space-y-2">
              <For each={lines}>
                {(line, index) => (
                  <div class="border border-gray-200 dark:border-gray-800 rounded-lg p-3 space-y-2">
                    <div class="grid grid-cols-1 md:grid-cols-5 gap-2">
                      <div class="md:col-span-2">
                        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Producto *</label>
                        <SearchableSelect
                          required
                          value={line.product}
                          displayLabel={line.productLabel}
                          onChange={(id, item) => {
                            updateLine(index(), "product", id);
                            updateLine(index(), "productLabel", item?.name || "");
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
                      <div>
                        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Cantidad *</label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          class="input-field w-full text-sm"
                          value={line.quantity}
                          onInput={(e) => updateLine(index(), "quantity", e.target.value)}
                        />
                      </div>
                      <div>
                        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Descuento</label>
                        <select
                          class="input-field w-full text-sm"
                          value={line.discountType}
                          onChange={(e) => updateLine(index(), "discountType", e.target.value)}
                        >
                          <option value="">Sin descuento</option>
                          <option value="percentage">Porcentaje</option>
                          <option value="fixed">Monto fijo</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Valor</label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          disabled={!line.discountType}
                          class="input-field w-full text-sm disabled:opacity-50"
                          value={line.discountValue}
                          onInput={(e) => updateLine(index(), "discountValue", e.target.value)}
                        />
                      </div>
                    </div>
                    <Show when={lines.length > 1}>
                      <button
                        type="button"
                        onClick={() => removeLine(index())}
                        class="text-xs text-coral-600 dark:text-coral hover:underline"
                      >
                        Quitar línea
                      </button>
                    </Show>
                  </div>
                )}
              </For>
            </div>
            <p class="text-xs text-gray-500 dark:text-gray-400 mt-2">
              El precio de cada línea se toma del precio vigente del producto. Si el producto tiene una oferta
              activa en esta sucursal, se aplica sola y no se puede combinar con un descuento manual.
            </p>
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
              {loading() ? "Guardando..." : isEditing() ? "Actualizar" : "Crear cotización"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SaleFormModal;
