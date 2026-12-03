import { createSignal, createResource, createEffect, Show, For } from "solid-js";
import { inventoryTransfersApi } from "../../services/inventoryTransfers.api";
import { vehiclesApi } from "../../services/vehicles.api";
import { employeesApi } from "../../services/employees.api";
import { showToast } from "../../utils/toast";

// AUTHORIZED -> IN_TRANSIT (ERS v1.1 6.9.19, RN-INV-008/009): acá se asigna
// el vehículo y el conductor de ESTE traslado — no tienen por qué ser el
// mismo conductor habitual del vehículo. Por defecto se despacha toda la
// cantidad solicitada; si no hay suficiente stock en ese momento, se puede
// reducir por línea (quantityDispatched queda registrado como lo real).
function TransferDispatchModal(props) {
  const [vehicle, setVehicle] = createSignal("");
  const [driverEmployee, setDriverEmployee] = createSignal("");
  const [quantities, setQuantities] = createSignal({});
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");

  const [vehicles] = createResource(() => vehiclesApi.getAll({ isActive: true, limit: 1000 }));
  const [employees] = createResource(() => employeesApi.getAll({ isActive: true, limit: 1000 }));

  // La fila que llega desde la lista (props.transfer) no trae `details` (se
  // omite ahí para no cargar las líneas de cada traslado en cada página de
  // la lista) — hay que pedir el traslado completo, igual que TransferDetailModal.
  const [fullTransfer] = createResource(() => props.transfer?.id, (id) => inventoryTransfersApi.getById(id));
  const details = () => fullTransfer()?.data?.details || [];

  createEffect(() => {
    const initial = {};
    for (const detail of details()) {
      initial[detail.id] = detail.quantityRequested;
    }
    setQuantities(initial);
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await inventoryTransfersApi.dispatch(props.transfer.id, {
        vehicle: vehicle(),
        driverEmployee: driverEmployee(),
        dispatches: Object.entries(quantities()).map(([detailId, quantityDispatched]) => ({
          detailId,
          quantityDispatched: Number(quantityDispatched),
        })),
      });
      showToast.success("Traslado despachado correctamente");
      props.onSaved();
    } catch (err) {
      setError(err.message);
      showToast.error(err.message);
    }

    setLoading(false);
  };

  return (
    <div class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div class="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl w-full max-w-2xl shadow-xl max-h-[90vh] flex flex-col">
        <div class="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
            Despachar traslado {props.transfer?.transferCode}
          </h2>
          <button onClick={props.onClose} class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} class="p-6 space-y-4 overflow-y-auto">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Vehículo *</label>
              <select class="input-field w-full" required value={vehicle()} onChange={(e) => setVehicle(e.target.value)}>
                <option value="">Selecciona...</option>
                <For each={vehicles()?.data}>{(v) => <option value={v._id}>{v.plate} — {v.brand} {v.model}</option>}</For>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Conductor *</label>
              <select class="input-field w-full" required value={driverEmployee()} onChange={(e) => setDriverEmployee(e.target.value)}>
                <option value="">Selecciona...</option>
                <For each={employees()?.data}>{(emp) => <option value={emp._id}>{emp.firstName} {emp.lastName}</option>}</For>
              </select>
            </div>
          </div>

          <p class="text-sm text-gray-500 dark:text-gray-400">
            Confirma la cantidad a despachar de cada producto. Por defecto es la cantidad solicitada; redúcela si no hay suficiente stock en este momento.
          </p>

          <div class="space-y-2">
            <For each={details()}>
              {(detail) => (
                <div class="border border-gray-200 dark:border-gray-800 rounded-lg p-3 flex items-center justify-between gap-3">
                  <div>
                    <p class="text-sm font-medium text-gray-900 dark:text-white">{detail.product?.name}</p>
                    <p class="text-xs text-gray-500 dark:text-gray-400">
                      Solicitado: {detail.quantityRequested} · {detail.sourceLocation?.code} → {detail.destinationLocation?.code}
                    </p>
                  </div>
                  <input
                    type="number"
                    min="0.01"
                    max={detail.quantityRequested}
                    step="0.01"
                    required
                    class="input-field w-28 text-sm"
                    value={quantities()[detail.id] ?? ""}
                    onInput={(e) => setQuantities((prev) => ({ ...prev, [detail.id]: e.target.value }))}
                  />
                </div>
              )}
            </For>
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
              {loading() ? "Despachando..." : "Confirmar despacho"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default TransferDispatchModal;
