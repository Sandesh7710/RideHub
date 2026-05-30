const crypto = require('crypto');

const ESEWA_CONFIG = {
  merchantCode: process.env.ESEWA_MERCHANT_CODE || 'EPAYTEST',
  secretKey:    process.env.ESEWA_SECRET_KEY    || '8gBm/:&EnhH.1/q',

  paymentUrl:  process.env.ESEWA_PAYMENT_URL  || 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
  verifyUrl:   process.env.ESEWA_VERIFY_URL   || 'https://rc-epay.esewa.com.np/api/epay/transaction/status/',

  successUrl: process.env.ESEWA_SUCCESS_URL || 'http://localhost:5000/api/payments/esewa/success',
  failureUrl: process.env.ESEWA_FAILURE_URL || 'http://localhost:5000/api/payments/esewa/failure',
};


const generateSignature = (totalAmount, transactionUuid) => {
  const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${ESEWA_CONFIG.merchantCode}`;
  const signature = crypto
    .createHmac('sha256', ESEWA_CONFIG.secretKey)
    .update(message)
    .digest('base64');
  return signature;
};

const verifyResponse = (encodedData) => {
  try {
    const decoded = JSON.parse(Buffer.from(encodedData, 'base64').toString('utf-8'));
    const { signed_field_names, signature } = decoded;

    if (!signed_field_names) {
      console.error('[verifyResponse] No signed_field_names in response');
      return { isValid: false, decoded, error: 'No signed_field_names in response' };
    }
    const fields  = signed_field_names.split(',');
    const message = fields.map(f => `${f}=${decoded[f]}`).join(',');

    console.log('[verifyResponse] signed_field_names:', signed_field_names);
    console.log('[verifyResponse] message to verify :', message);

    const expectedSignature = crypto
      .createHmac('sha256', ESEWA_CONFIG.secretKey)
      .update(message)
      .digest('base64');

    console.log('[verifyResponse] expected signature:', expectedSignature);
    console.log('[verifyResponse] received signature:', signature);

    const isValid = signature === expectedSignature;
    console.log('[verifyResponse] isValid:', isValid);

    return { isValid, decoded };
  } catch (err) {
    console.error('[verifyResponse] Error:', err.message);
    return { isValid: false, decoded: null, error: err.message };
  }
};

const verifyWithEsewa = async (productCode, totalAmount, transactionUuid) => {
  try {
    const url = `${ESEWA_CONFIG.verifyUrl}?product_code=${productCode}&total_amount=${totalAmount}&transaction_uuid=${transactionUuid}`;
    console.log('[verifyWithEsewa] Calling:', url);
    const response = await fetch(url, {
      method:  'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await response.json();
    console.log('[verifyWithEsewa] Response:', JSON.stringify(data));
    return { success: data.status === 'COMPLETE', data };
  } catch (err) {
    console.error('[verifyWithEsewa] Error:', err.message);
    return { success: false, error: err.message };
  }
};
const buildPaymentPayload = (amount, transactionUuid, taxAmount = 0, serviceCharge = 0, deliveryCharge = 0) => {
  const totalAmount = Number(amount) + Number(taxAmount) + Number(serviceCharge) + Number(deliveryCharge);
  const signature   = generateSignature(totalAmount, transactionUuid);

  return {
    amount:                  String(amount),
    tax_amount:              String(taxAmount),
    service_charge:          String(serviceCharge),
    delivery_charge:         String(deliveryCharge),
    total_amount:            String(totalAmount),
    transaction_uuid:        transactionUuid,
    product_code:            ESEWA_CONFIG.merchantCode,
    product_service_charge:  '0',
    product_delivery_charge: '0',
    success_url:             ESEWA_CONFIG.successUrl,
    failure_url:             ESEWA_CONFIG.failureUrl,
    signed_field_names:      'total_amount,transaction_uuid,product_code',
    signature,
    paymentUrl:              ESEWA_CONFIG.paymentUrl,
  };
};

module.exports = {
  ESEWA_CONFIG,
  generateSignature,
  verifyResponse,
  verifyWithEsewa,
  buildPaymentPayload,
};