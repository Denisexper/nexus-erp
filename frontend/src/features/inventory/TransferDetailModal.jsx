import { createResource, Show, For } from "solid-js";
import { inventoryTransfersApi } from "../../services/inventoryTransfers.api";
import {
  DetailModal,
  DetailSection,
  DetailField,
  DetailAvatar,
} from "../../components/DetailModal";

// Fase 6 de ERS v1.1 (Traslados/Flota): el plan pide "rediseñar el flujo de
// Traslados en pasos (crear → autorizar → despachar → recibir/discrepancia)".
// Hasta ahora el único rastro visual del estado era el badge de la fila de
// la tabla — este modal, igual al Detalle del resto de módulos (ver
// DetailModal.jsx), agrega un stepper que muestra en qué paso real está el
// traslado, más sus líneas y fechas de cada transición.
const STEPS = [
  { key: "draft", label: "Crear" },
  { key: "authorized", label: "Autorizar" },
  { key: "dispatched", label: "Despachar" },
  { key: "received", label: "Recibir" },
];

// "with_discrepancy" y "cancelled" son ramas del plan (ERS 6.9.19), no un
// quinto paso secuencial — se muestran como una incidencia sobre el paso
// donde realmente ocurrieron, no como un nodo más del stepper.
function stepState(transfer, stepKey) {
  const status = transfer.status;
  if (stepKey === "draft") return "done";
  if (stepKey === "authorized") {
    if (transfer.authorizedAt) return "done";
    return status === "draft" ? "current" : "pending";
  }
  if (stepKey === "dispatched") {
    if (transfer.dispatchedAt) return "done";
    return status === "authorized" ? "current" : "pending";
  }
  // "received"
  if (status === "received") return "done";
  if (status === "partially_received") return "partial";
  if (status === "with_discrepancy") return "discrepancy";
  return status === "in_transit" ? "current" : "pending";
}

const STEP_CIRCLE_CLASS = {
  done: "bg-mint-600 dark:bg-mint text-white",
  current: "bg-blue-500 text-white ring-4 ring-blue-500/20",
  partial: "bg-amber-500 text-white ring-4 ring-amber-500/20",
  discrepancy: "bg-coral-500 text-white ring-4 ring-coral-500/20",
  pending: "bg-gray-200 dark:bg-white/10 text-gray-400 dark:text-gray-500",
};

const STEP_LINE_CLASS = {
  done: "bg-mint-600 dark:bg-mint",
  partial: "bg-amber-500",
  discrepancy: "bg-coral-500",
};

function TransferStepper(props) {
  return (
    <div class="flex items-center">
      <For each={STEPS}>
        {(step, i) => {
          const state = () => stepState(props.transfer, step.key);
          return (
            <>
              <div class="flex flex-col items-center gap-1.5">
                <div
                  class={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${STEP_CIRCLE_CLASS[state()]}`}
                >
                  {state() === "done" ? "✓" : i() + 1}
                </div>
                <span class="text-[11px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {step.label}
                </span>
              </div>
              <Show when={i() < STEPS.length - 1}>
                <div
                  class={`flex-1 h-0.5 mx-1 mb-5 ${STEP_LINE_CLASS[state()] || "bg-gray-200 dark:bg-white/10"}`}
                />
              </Show>
            </>
          );
        }}
      </For>
    </div>
  );
}

function TransferDetailModal(props) {
  const [detail] = createResource(
    () => props.transfer?._id,
    (id) => inventoryTransfersApi.getById(id),
  );

  const transfer = () => detail()?.data;

  const fmt = (date) => (date ? new Date(date).toLocaleString("es-ES") : "-");

  return (
    <DetailModal
      onClose={props.onClose}
      loading={detail.loading}
      error={detail.error}
      title={transfer()?.transferCode}
      subtitle={`${transfer()?.sourceWarehouse?.name || "-"} → ${transfer()?.destinationWarehouse?.name || "-"}`}
      avatar={
        transfer() && <DetailAvatar fallback={transfer().transferCode?.charAt(4) || "T"} />
      }
    >
      <DetailSection title="Progreso del traslado">
        <div class="md:col-span-full">
          <TransferStepper transfer={transfer()} />
        </div>
      </DetailSection>

      <Show when={transfer()?.status === "with_discrepancy"}>
        <div class="px-3 py-2 bg-coral-50 dark:bg-coral/10 text-coral-700 dark:text-coral text-sm">
          Este traslado tiene una discrepancia{transfer()?.discrepancyResolvedAt ? " ya resuelta (mercancía dada por perdida)" : " sin resolver"}.
        </div>
      </Show>
      <Show when={transfer()?.status === "cancelled"}>
        <div class="px-3 py-2 bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 text-sm">
          Este traslado fue cancelado antes de despachar.
        </div>
      </Show>

      <DetailSection title="Información general" cols={2} divider>
        <DetailField label="Almacén origen" value={transfer()?.sourceWarehouse?.name} />
        <DetailField label="Almacén destino" value={transfer()?.destinationWarehouse?.name} />
        <DetailField
          label="Vehículo"
          value={transfer()?.vehicle && `${transfer().vehicle.plate} (${transfer().vehicle.brand} ${transfer().vehicle.model})`}
        />
        <DetailField
          label="Conductor"
          value={transfer()?.driverEmployee && `${transfer().driverEmployee.firstName} ${transfer().driverEmployee.lastName}`}
        />
        <DetailField label="Notas" value={transfer()?.notes} full />
      </DetailSection>

      <DetailSection title="Fechas de cada paso" cols={2} divider>
        <DetailField label="Creado" value={fmt(transfer()?.createdAt)} />
        <DetailField label="Autorizado" value={fmt(transfer()?.authorizedAt)} />
        <DetailField label="Despachado" value={fmt(transfer()?.dispatchedAt)} />
        <DetailField label="Recibido" value={fmt(transfer()?.receivedAt)} />
      </DetailSection>

      <DetailSection title="Líneas del traslado" divider>
        <div class="md:col-span-full space-y-2">
          <For each={transfer()?.details}>
            {(line) => (
              <div class="border border-gray-200 dark:border-gray-800 rounded-md px-3 py-2 text-sm">
                <div class="flex justify-between items-start">
                  <div>
                    <p class="text-gray-900 dark:text-white font-medium">{line.product?.name || "-"}</p>
                    <p class="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
                      {line.product?.internalCode}
                      <Show when={line.sourceLocation || line.destinationLocation}>
                        {" "}· {line.sourceLocation?.code || "-"} → {line.destinationLocation?.code || "-"}
                      </Show>
                    </p>
                  </div>
                  <div class="text-right text-xs text-gray-600 dark:text-gray-300 flex-shrink-0 ml-4">
                    <p>Solicitado: <span class="font-medium text-gray-900 dark:text-white">{line.quantityRequested ?? "-"}</span></p>
                    <p>Despachado: <span class="font-medium text-gray-900 dark:text-white">{line.quantityDispatched ?? "-"}</span></p>
                    <p>Recibido: <span class="font-medium text-gray-900 dark:text-white">{line.quantityReceived ?? "-"}</span></p>
                  </div>
                </div>
              </div>
            )}
          </For>
        </div>
      </DetailSection>
    </DetailModal>
  );
}

export default TransferDetailModal;
