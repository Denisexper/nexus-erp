import {
  EmptySaleError,
  ProductNotFoundForSaleError,
  ProductWithoutPriceError,
  InvalidSaleQuantityError,
  DiscountNotAllowedOnOfferedProductError,
  InvalidLineDiscountValueError,
} from '../../domain/errors.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const IVA_RATE = 0.13; // El Salvador

const isValidDiscount = (discountType, discountValue, baseAmount) => {
  const value = Number(discountValue);
  if (!value || value <= 0) return false;
  if (discountType === 'percentage') return value <= 100;
  return value <= baseAmount; // 'fixed': no puede descontar más de lo que vale la línea
};

/**
 * Construye y valida las líneas de una venta (compartido por crear y editar
 * mientras sigue siendo cotización): resuelve precio vigente y oferta activa
 * por línea, aplica RN-PRE-001 (oferta y descuento manual son excluyentes),
 * y calcula los totales de la venta. Todos los montos ya incluyen IVA
 * (precios con IVA incluido, como se muestran al público en El Salvador);
 * el IVA se separa después solo para mostrarlo en el documento.
 */
export const buildSaleLines = async (rawLines, { company, branch }, { productRepository, productPriceRepository, productOfferRepository }) => {
  if (!rawLines || rawLines.length === 0) throw new EmptySaleError();

  let subtotalWithTax = 0;
  let discountTotal = 0;
  const lines = [];

  for (const rawLine of rawLines) {
    const quantity = Number(rawLine.quantity);
    if (!quantity || quantity <= 0) throw new InvalidSaleQuantityError();

    const product = await productRepository.findById(rawLine.product, company);
    if (!product) throw new ProductNotFoundForSaleError();

    const currentPrice = await productPriceRepository.findCurrentByProduct(rawLine.product, company);
    if (!currentPrice) throw new ProductWithoutPriceError();

    const baseAmount = round2(currentPrice.price * quantity);
    const activeOffer = await productOfferRepository.findActiveForProduct(rawLine.product, branch, company, new Date());

    let offer = null;
    let discountType = null;
    let discountValue = null;
    let lineDiscount = 0;

    if (activeOffer) {
      if (rawLine.discountType) throw new DiscountNotAllowedOnOfferedProductError();
      offer = activeOffer.id;
      lineDiscount = activeOffer.discountType === 'percentage'
        ? round2(baseAmount * (activeOffer.discountValue / 100))
        : Math.min(activeOffer.discountValue, baseAmount);
    } else if (rawLine.discountType) {
      if (!isValidDiscount(rawLine.discountType, rawLine.discountValue, baseAmount)) throw new InvalidLineDiscountValueError();
      discountType = rawLine.discountType;
      discountValue = Number(rawLine.discountValue);
      lineDiscount = discountType === 'percentage'
        ? round2(baseAmount * (discountValue / 100))
        : discountValue;
    }

    const lineTotal = round2(baseAmount - lineDiscount);

    subtotalWithTax += lineTotal;
    discountTotal += lineDiscount;

    lines.push({
      product: rawLine.product,
      saleUnit: product.saleUnit?._id || product.saleUnit || null,
      quantity,
      unitPrice: currentPrice.price,
      offer,
      discountType,
      discountValue,
      lineTotal,
    });
  }

  subtotalWithTax = round2(subtotalWithTax);
  const taxTotal = round2(subtotalWithTax - subtotalWithTax / (1 + IVA_RATE));
  const subtotal = round2(subtotalWithTax - taxTotal);

  return {
    lines,
    totals: {
      subtotal,
      discountTotal: round2(discountTotal),
      taxTotal,
      total: subtotalWithTax,
    },
  };
};
