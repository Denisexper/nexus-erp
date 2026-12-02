import { createResource, Show, For } from "solid-js";
import { vehiclesApi } from "../../services/vehicles.api";
import { inventoryApi } from "../../services/inventory.api";
import { useAuth } from "../../context/AuthContext";
import {
  DetailModal,
  DetailSection,
  DetailField,
  DetailAvatar,
} from "../../components/DetailModal";

function VehicleDetailModal(props) {
  const auth = useAuth();

  const [detail] = createResource(
    () => props.vehicle?._id,
    (id) => vehiclesApi.getById(id),
  );

  const vehicle = () => detail()?.data;

  const canViewTransit = () => auth.hasPermission("inventory.transit.view");

  const [transitStock] = createResource(
    () => (canViewTransit() ? props.vehicle?._id : null),
    (id) => inventoryApi.getVehicleStock(id),
  );

  return (
    <DetailModal
      onClose={props.onClose}
      loading={detail.loading}
      error={detail.error}
      title={vehicle() && `${vehicle().brand} ${vehicle().model}`}
      subtitle={vehicle()?.plate}
      isActive={vehicle()?.isActive}
      avatar={
        vehicle() && (
          <DetailAvatar fallback={vehicle().brand?.charAt(0).toUpperCase()} />
        )
      }
    >
      <DetailSection title="Información general" cols={2}>
        <DetailField label="Placa" value={vehicle()?.plate} />
        <DetailField label="Año" value={vehicle()?.year} />
        <DetailField label="Marca" value={vehicle()?.brand} />
        <DetailField label="Modelo" value={vehicle()?.model} />
        <DetailField
          label="Conductor responsable"
          value={
            vehicle()?.employee &&
            `${vehicle().employee.firstName} ${vehicle().employee.lastName}`
          }
        />
        <DetailField label="DUI del conductor" value={vehicle()?.employee?.dui} />
      </DetailSection>

      <Show when={canViewTransit()}>
        <DetailSection title="Mercancía en tránsito" divider>
          <Show when={transitStock.loading}>
            <p class="text-sm text-gray-500 dark:text-gray-400">Cargando...</p>
          </Show>
          <Show when={transitStock() && transitStock().data.length === 0}>
            <p class="text-sm text-gray-500 dark:text-gray-400">Este vehículo no tiene mercancía en tránsito.</p>
          </Show>
          <div class="space-y-2">
            <For each={transitStock()?.data}>
              {(item) => (
                <div class="flex justify-between items-center border border-gray-200 dark:border-gray-800 rounded-md px-3 py-2 text-sm">
                  <div>
                    <p class="text-gray-900 dark:text-white font-medium">{item.product?.name || "-"}</p>
                    <p class="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
                      Lote {item.inventoryLot?.lotCode || "-"}
                      <Show when={item.product?.internalCode}> · {item.product.internalCode}</Show>
                    </p>
                  </div>
                  <span class="text-gray-900 dark:text-white font-medium">{item.quantity}</span>
                </div>
              )}
            </For>
          </div>
        </DetailSection>
      </Show>

      <DetailSection title="Auditoría" cols={2} divider>
        <DetailField
          label="Creado"
          value={
            vehicle()?.createdAt &&
            new Date(vehicle().createdAt).toLocaleString("es-ES")
          }
        />
        <DetailField
          label="Última actualización"
          value={
            vehicle()?.updatedAt &&
            new Date(vehicle().updatedAt).toLocaleString("es-ES")
          }
        />
      </DetailSection>
    </DetailModal>
  );
}

export default VehicleDetailModal;
