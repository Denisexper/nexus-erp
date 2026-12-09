import { createSignal, createResource, Show, For } from "solid-js";
import { salesApi } from "../../services/sales.api";
import { useAuth } from "../../context/AuthContext";
import { showToast } from "../../utils/toast";
import {
  DetailModal,
  DetailSection,
  DetailField,
  DetailAvatar,
} from "../../components/DetailModal";
import SaleReturnFormModal from "./SaleReturnFormModal";

const STATUS_LABEL = {
  quote: "Cotización",
  confirmed: "Confirmada",
  delivered: "Entregada",
  cancelled: "Cancelada",
};

const PAYMENT_LABEL = {
  cash: "Efectivo",
  credit_card: "Tarjeta de crédito",
  debit_card: "Tarjeta de débito",
  transfer: "Transferencia",
};

function SaleDetailModal(props) {
  const auth = useAuth();
  const [actionLoading, setActionLoading] = createSignal(false);
  const [showReturnModal, setShowReturnModal] = createSignal(false);

  const [detail, { refetch }] = createResource(
    () => props.sale?._id,
    (id) => salesApi.getById(id),
  );

  const sale = () => detail()?.data;
  const displayName = () => sale()?.client?.businessName || sale()?.client?.name || "Consumidor final";

  const runAction = async (action, successMsg) => {
    setActionLoading(true);
    try {
      await action();
      showToast.success(successMsg);
      refetch();
      props.onChanged?.();
    } catch (error) {
      showToast.error(error.message);
    }
    setActionLoading(false);
  };

  const confirmSale = () => runAction(() => salesApi.confirm(sale()._id), "Venta confirmada correctamente");
  const deliverSale = () =>
    showToast.confirm(
      "¿Confirmar y entregar esta venta? Esto descuenta el inventario de la sucursal.",
      () => runAction(() => salesApi.deliver(sale()._id), "Venta entregada correctamente"),
    );
  const cancelSale = () =>
    showToast.confirm("¿Cancelar esta venta?", () => runAction(() => salesApi.cancel(sale()._id), "Venta cancelada correctamente"));

  const downloadInvoice = async () => {
    try {
      const blob = await salesApi.getInvoicePdf(sale()._id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `venta_${sale().controlNumber ?? sale()._id}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      showToast.error(error.message || "Error al generar la factura");
    }
  };

  return (
    <DetailModal
      onClose={props.onClose}
      loading={detail.loading}
      error={detail.error}
      title={sale() ? `Venta ${sale().controlNumber ? `#${sale().controlNumber}` : "(cotización)"}` : ""}
      subtitle={sale() && displayName()}
      avatar={sale() && <DetailAvatar fallback="$" />}
    >
      <DetailSection title="Información general" cols={2}>
        <DetailField label="Estado" value={STATUS_LABEL[sale()?.status] || sale()?.status} />
        <DetailField label="Tipo de documento" value={sale()?.documentType === "ccf" ? "Crédito fiscal (CCF)" : "Factura"} />
        <DetailField label="Sucursal" value={sale()?.branch?.name} />
        <DetailField label="Forma de pago" value={PAYMENT_LABEL[sale()?.paymentMethod] || sale()?.paymentMethod} />
        <DetailField label="Cliente" value={displayName()} />
        <DetailField
          label="Fecha"
          value={sale()?.createdAt && new Date(sale().createdAt).toLocaleString("es-ES")}
        />
      </DetailSection>

      <DetailSection title="Productos">
        <div class="overflow-x-auto -mx-1">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs text-gray-500 dark:text-night-400 uppercase">
                <th class="px-1 py-1">Producto</th>
                <th class="px-1 py-1">Cant.</th>
                <th class="px-1 py-1">Precio</th>
                <th class="px-1 py-1">Descuento</th>
                <th class="px-1 py-1">Total</th>
              </tr>
            </thead>
            <tbody>
              <For each={sale()?.details}>
                {(line) => (
                  <tr class="border-t border-gray-100 dark:border-white/5">
                    <td class="px-1 py-1.5">
                      {line.product?.name}
                      <Show when={line.offer}>
                        <span class="ml-1 text-xs text-mint-700 dark:text-mint">(oferta)</span>
                      </Show>
                    </td>
                    <td class="px-1 py-1.5">{line.quantity}</td>
                    <td class="px-1 py-1.5">${line.unitPrice.toFixed(2)}</td>
                    <td class="px-1 py-1.5">
                      {line.discountType ? `${line.discountType === "percentage" ? `${line.discountValue}%` : `$${line.discountValue}`}` : line.offer ? "oferta" : "-"}
                    </td>
                    <td class="px-1 py-1.5 font-medium">${line.lineTotal.toFixed(2)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </DetailSection>

      <DetailSection title="Totales" cols={2} divider>
        <DetailField label="Venta gravada" value={sale() && `$${sale().subtotal.toFixed(2)}`} />
        <DetailField label="IVA (13%)" value={sale() && `$${sale().taxTotal.toFixed(2)}`} />
        <Show when={sale()?.discountTotal > 0}>
          <DetailField label="Descuentos aplicados" value={sale() && `$${sale().discountTotal.toFixed(2)}`} />
        </Show>
        <DetailField label="Total a pagar" value={sale() && `$${sale().total.toFixed(2)}`} />
      </DetailSection>

      <Show when={sale()}>
        <DetailSection title="Acciones" divider>
          <div class="flex flex-wrap gap-2">
            <button onClick={downloadInvoice} class="text-xs px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400 transition-colors">
              📄 Descargar factura
            </button>
            <Show when={sale().status === "quote" && auth.hasPermission("sales.confirm")}>
              <button disabled={actionLoading()} onClick={confirmSale} class="text-xs px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors disabled:opacity-50">
                Confirmar
              </button>
            </Show>
            <Show when={["quote", "confirmed"].includes(sale().status) && auth.hasPermission("sales.deliver")}>
              <button disabled={actionLoading()} onClick={deliverSale} class="text-xs px-3 py-1.5 rounded-md border border-mint-600/30 text-mint-700 dark:text-mint hover:bg-mint-600/10 transition-colors disabled:opacity-50">
                Confirmar y entregar
              </button>
            </Show>
            <Show when={["quote", "confirmed"].includes(sale().status) && auth.hasPermission("sales.cancel")}>
              <button disabled={actionLoading()} onClick={cancelSale} class="text-xs px-3 py-1.5 rounded-md border border-coral-600/30 text-coral-600 dark:text-coral hover:bg-coral-50 dark:hover:bg-coral/10 transition-colors disabled:opacity-50">
                Cancelar venta
              </button>
            </Show>
            <Show when={sale().status === "delivered" && auth.hasPermission("sales.return.create")}>
              <button onClick={() => setShowReturnModal(true)} class="text-xs px-3 py-1.5 rounded-md border border-amber-600/30 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors">
                ↩️ Devolver
              </button>
            </Show>
          </div>
        </DetailSection>
      </Show>

      <Show when={showReturnModal()}>
        <SaleReturnFormModal
          sale={sale()}
          onClose={() => setShowReturnModal(false)}
          onSaved={() => {
            setShowReturnModal(false);
            props.onChanged?.();
          }}
        />
      </Show>
    </DetailModal>
  );
}

export default SaleDetailModal;
