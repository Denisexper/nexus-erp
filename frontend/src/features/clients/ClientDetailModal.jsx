import { createResource, Show } from "solid-js";
import { clientsApi } from "../../services/clients.api";
import {
  DetailModal,
  DetailSection,
  DetailField,
  DetailAvatar,
} from "../../components/DetailModal";

function ClientDetailModal(props) {
  const [detail] = createResource(
    () => props.client?._id,
    (id) => clientsApi.getById(id),
  );

  const client = () => detail()?.data;
  const displayName = () => client()?.businessName || client()?.name || "Consumidor final";

  return (
    <DetailModal
      onClose={props.onClose}
      loading={detail.loading}
      error={detail.error}
      title={displayName()}
      subtitle={client() && (client().clientType === "credito_fiscal" ? "Crédito fiscal (CCF)" : "Consumidor final (Factura)")}
      isActive={client()?.isActive}
      avatar={
        client() && <DetailAvatar fallback={displayName().charAt(0).toUpperCase()} />
      }
    >
      <DetailSection title="Información general" cols={2}>
        <DetailField label="Tipo de cliente" value={client()?.clientType === "credito_fiscal" ? "Crédito fiscal" : "Consumidor final"} />
        <DetailField label={client()?.clientType === "credito_fiscal" ? "Razón social" : "Nombre"} value={displayName()} />
      </DetailSection>

      <DetailSection title="Documento" cols={2}>
        <DetailField label="Tipo de documento" value={client()?.documentType?.toUpperCase()} />
        <DetailField label="Número de documento" value={client()?.documentNumber} />
        <Show when={client()?.clientType === "credito_fiscal"}>
          <DetailField label="NRC" value={client()?.nrc} />
          <DetailField label="Giro / actividad económica" value={client()?.economicActivity} />
        </Show>
      </DetailSection>

      <Show when={client()?.clientType === "credito_fiscal"}>
        <DetailSection title="Dirección fiscal" cols={3}>
          <DetailField label="Complemento" value={client()?.address} full />
          <DetailField label="Departamento" value={client()?.department?.name} />
          <DetailField label="Municipio" value={client()?.municipality?.name} />
          <DetailField label="Distrito" value={client()?.district?.name} />
        </DetailSection>
      </Show>

      <DetailSection title="Contacto" cols={2}>
        <DetailField label="Teléfono" value={client()?.phone} />
        <DetailField label="Correo electrónico" value={client()?.email} />
      </DetailSection>

      <DetailSection title="Auditoría" cols={2} divider>
        <DetailField
          label="Creado"
          value={client()?.createdAt && new Date(client().createdAt).toLocaleString("es-ES")}
        />
        <DetailField
          label="Última actualización"
          value={client()?.updatedAt && new Date(client().updatedAt).toLocaleString("es-ES")}
        />
      </DetailSection>
    </DetailModal>
  );
}

export default ClientDetailModal;
