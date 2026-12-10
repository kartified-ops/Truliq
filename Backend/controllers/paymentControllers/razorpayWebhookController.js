/**
 * Razorpay Webhook
 * POST /api/payments/webhook
 *
 * Razorpay calls this server-to-server when money moves. It is the safety net for payments
 * whose client-side verify call never arrived (app closed, network lost, worker never pressed
 * "verify"). The actual settlement reuses the same handlers as the in-app verify routes, so
 * both paths are idempotent against each other: whichever arrives first settles the payment,
 * the other becomes a no-op.
 *
 * Handled events:
 *   payment.captured / order.paid  → booking payment (Booking.razorpayOrderId), otherwise by order notes.type:
 *                                    plan, worker_subscription, wallet_topup (user), worker_dues
 *   qr_code.credited               → worker/vendor QR bill payment (Booking.razorpayQrId)
 *   payment_link.paid              → same as QR, for bills that used a payment link (plink_ ids)
 *   refund.created / refund.processed / refund.failed → refund ledger + booking refund state (see settleRefund)
 *
 * Must be mounted with express.raw() BEFORE express.json(): the signature is computed over
 * the exact raw bytes Razorpay sent.
 */
const crypto = require('crypto');
const Booking = require('../../models/Booking');
const Settings = require('../../models/Settings');
const { getCredentials, getOrderDetails } = require('../../services/razorpayService');
const { verifyPaymentWebhook, verifyPlanPayment } = require('./paymentController');
const { verifyOnlinePayment } = require('../bookingControllers/cashCollectionController');

const getWebhookSecret = async () => {
  const creds = await getCredentials();
  if (creds.webhookSecret) return creds.webhookSecret;
  const settings = await Settings.findOne({ type: 'global' }).select('razorpayWebhookSecret').lean();
  return settings?.razorpayWebhookSecret || '';
};

const isValidSignature = (rawBody, signature, secret) => {
  if (!signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * Runs an existing (req, res) controller internally and captures its response.
 * webhookVerified tells the controller the request is already authenticated by the
 * webhook signature (it is a server-side property — clients cannot set it).
 */
const runController = async (controller, { app, body = {}, params = {} }) => {
  const result = { status: 200, body: null };
  const res = {
    status(code) { result.status = code; return this; },
    json(payload) { result.body = payload; return this; }
  };
  await controller({ app, body, params, webhookVerified: true, user: null, headers: {} }, res);
  return result;
};

const settleOrderPayment = async (app, payment, orderEntity) => {
  const orderId = payment.order_id;
  if (!orderId) return { skipped: 'payment has no order' };

  const booking = await Booking.findOne({ razorpayOrderId: orderId }).select('_id').lean();
  if (booking) {
    return runController(verifyPaymentWebhook, {
      app,
      body: { razorpay_order_id: orderId, razorpay_payment_id: payment.id }
    });
  }

  let notes = (orderEntity && orderEntity.notes) || null;
  if (!notes || !notes.type) {
    const orderRes = await getOrderDetails(orderId);
    notes = (orderRes.success && orderRes.order && orderRes.order.notes) || {};
  }
  // Every order type stamps `type` into its notes at creation; that decides the settler.
  // Required lazily so loading this module doesn't pull every controller in at boot.
  const settlers = {
    plan: () => verifyPlanPayment,
    worker_subscription: () => require('./subscriptionPaymentController').verifySubscriptionPayment,
    wallet_topup: () => require('../userControllers/userWalletController').verifyWalletTopup,
    worker_dues: () => require('../workerControllers/workerWalletController').verifyDuesPayment
  };
  const getSettler = settlers[notes.type];
  if (getSettler) {
    return runController(getSettler(), {
      app,
      body: { razorpay_order_id: orderId, razorpay_payment_id: payment.id }
    });
  }

  return { skipped: `order ${orderId} has unknown type "${notes.type || ''}"` };
};

const settleQrPayment = async (app, qrOrLinkId) => {
  if (!qrOrLinkId) return { skipped: 'no qr / payment link id' };
  const booking = await Booking.findOne({ razorpayQrId: qrOrLinkId }).select('_id').lean();
  if (!booking) return { skipped: `no booking for ${qrOrLinkId}` };
  return runController(verifyOnlinePayment, { app, params: { id: String(booking._id) } });
};

/**
 * Refund events.
 *
 * Two kinds of refunds reach here:
 *  - Started from the admin panel (processRefund, notes.source === 'admin_panel'): that handler
 *    already marked the booking REFUNDED and wrote the ledger row, so the webhook only records
 *    Razorpay's final state on that row. If the row isn't there yet (webhook raced the API
 *    response), answer 500 so Razorpay retries once it exists.
 *  - Started outside the app (Razorpay dashboard): nothing in our DB knows about it, so the
 *    webhook writes the ledger row and marks the booking refunded.
 *
 * The ledger row's referenceId (= Razorpay refund id) makes every event idempotent.
 */
const settleRefund = async (eventType, refund) => {
  if (!refund || !refund.id) return { skipped: 'no refund entity' };

  const Transaction = require('../../models/Transaction');
  const { PAYMENT_STATUS } = require('../../utils/constants');
  const { withTransaction, abort } = require('../../utils/withTransaction');

  const amount = Number(refund.amount) / 100; // paise → rupees
  const gatewayStatus = eventType === 'refund.failed' ? 'failed' : (refund.status || 'pending');
  const fromAdminPanel = refund.notes && refund.notes.source === 'admin_panel';

  const existing = await Transaction.findOne({ type: 'refund', referenceId: refund.id });

  if (eventType === 'refund.failed') {
    if (!existing) {
      if (fromAdminPanel) return { status: 500, body: { message: 'refund row not written yet' } };
      return { skipped: `failed refund ${refund.id} was never recorded` };
    }
    if (existing.status === 'failed') return { status: 200, body: { message: 'already marked failed' } };

    // Undo the refund on our side: the customer never got the money back
    const outcome = await withTransaction(async (session) => {
      const txn = await Transaction.findOneAndUpdate(
        { _id: existing._id, status: { $ne: 'failed' } },
        { $set: { status: 'failed', 'metadata.gatewayStatus': 'failed', 'metadata.failedAt': new Date() } },
        { new: true, session }
      );
      if (!txn) abort({ alreadyFailed: true });

      if (txn.bookingId) {
        const booking = await Booking.findOneAndUpdate(
          { _id: txn.bookingId },
          { $inc: { refundedAmount: -Number(txn.amount || 0) } },
          { new: true, session }
        );
        if (booking && Number(booking.refundedAmount || 0) <= 0.01
          && booking.paymentStatus === PAYMENT_STATUS.REFUNDED) {
          booking.refundedAmount = 0;
          booking.paymentStatus = PAYMENT_STATUS.SUCCESS;
          await booking.save({ session });
        }
      }
      return { txn };
    });
    if (outcome.alreadyFailed) return { status: 200, body: { message: 'already marked failed' } };

    const { txn } = outcome;
    console.error(`[Razorpay Webhook] Refund ${refund.id} FAILED (₹${amount}) — booking ${txn.bookingId || '-'} needs manual follow-up`);
    if (txn.userId) {
      const { createNotification } = require('../notificationControllers/notificationController');
      createNotification({
        userId: txn.userId,
        type: 'refund_failed',
        title: 'Refund Failed',
        message: `Your refund of ₹${txn.amount} could not be processed by the bank. Our team will contact you, or please reach out to support.`,
        relatedId: txn.bookingId || undefined,
        relatedType: txn.bookingId ? 'booking' : undefined,
        priority: 'high'
      }).catch((err) => console.error('[Razorpay Webhook] Refund-failed notification error:', err.message));
    }
    return { status: 200, body: { message: 'refund marked failed' } };
  }

  // refund.created / refund.processed
  if (existing) {
    if (existing.status !== 'failed') {
      await Transaction.updateOne(
        { _id: existing._id },
        { $set: { 'metadata.gatewayStatus': gatewayStatus, ...(gatewayStatus === 'processed' ? { 'metadata.processedAt': new Date() } : {}) } }
      );
    }
    return { status: 200, body: { message: `refund ${gatewayStatus}` } };
  }

  if (fromAdminPanel) {
    // processRefund writes this row right after Razorpay answers — retry until it's there
    return { status: 500, body: { message: 'refund row not written yet' } };
  }

  // Refund made outside the app (e.g. Razorpay dashboard): record it against the booking
  const booking = await Booking.findOne({ razorpayPaymentId: refund.payment_id }).select('_id userId bookingNumber').lean();
  if (!booking) {
    return { skipped: `refund ${refund.id} is for payment ${refund.payment_id}, which is not a booking payment — record it manually` };
  }

  const outcome = await withTransaction(async (session) => {
    const dup = await Transaction.findOne({ type: 'refund', referenceId: refund.id }).session(session);
    if (dup) abort({ duplicate: true });

    await Transaction.create([{
      userId: booking.userId,
      bookingId: booking._id,
      type: 'refund',
      amount,
      status: 'completed',
      paymentMethod: 'razorpay',
      description: `Refund to original payment method for booking #${booking.bookingNumber} (issued from Razorpay dashboard)`,
      referenceId: refund.id,
      metadata: { gatewayStatus, paymentId: refund.payment_id, source: 'razorpay_webhook' }
    }], { session });

    await Booking.updateOne(
      { _id: booking._id },
      { $set: { paymentStatus: PAYMENT_STATUS.REFUNDED }, $inc: { refundedAmount: amount } },
      { session }
    );
    return { ok: true };
  });
  if (outcome.duplicate) return { status: 200, body: { message: 'already recorded' } };

  const { createNotification } = require('../notificationControllers/notificationController');
  createNotification({
    userId: booking.userId,
    type: 'payment_refunded',
    title: 'Refund Processed',
    message: `₹${amount} has been refunded for booking ${booking.bookingNumber} to your original payment method.`,
    relatedId: booking._id,
    relatedType: 'payment',
    priority: 'high'
  }).catch((err) => console.error('[Razorpay Webhook] Refund notification error:', err.message));

  return { status: 200, body: { message: 'external refund recorded' } };
};

const handleRazorpayWebhook = async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');

  let secret;
  try {
    secret = await getWebhookSecret();
  } catch (err) {
    console.error('[Razorpay Webhook] Could not load webhook secret:', err.message);
    return res.status(500).json({ success: false });
  }
  if (!secret) {
    // Fail closed: without a secret anyone could post a fake "payment.captured"
    console.error('[Razorpay Webhook] Webhook secret is not configured — rejecting event');
    return res.status(503).json({ success: false, message: 'Webhook not configured' });
  }

  if (!isValidSignature(rawBody, req.headers['x-razorpay-signature'], secret)) {
    console.warn('[Razorpay Webhook] Invalid signature — rejected');
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch (err) {
    return res.status(400).json({ success: false, message: 'Invalid JSON' });
  }

  const type = event.event;
  const payload = event.payload || {};
  const payment = payload.payment?.entity;

  try {
    let result;
    switch (type) {
      case 'payment.captured':
      case 'order.paid':
        result = payment
          ? await settleOrderPayment(req.app, payment, payload.order?.entity)
          : { skipped: 'no payment entity' };
        break;
      case 'qr_code.credited':
        result = await settleQrPayment(req.app, payload.qr_code?.entity?.id);
        break;
      case 'payment_link.paid':
        result = await settleQrPayment(req.app, payload.payment_link?.entity?.id);
        break;
      case 'refund.created':
      case 'refund.processed':
      case 'refund.failed':
        result = await settleRefund(type, payload.refund?.entity);
        break;
      default:
        result = { skipped: `event ${type} not handled` };
    }

    if (result.skipped) {
      console.log(`[Razorpay Webhook] ${type}: skipped (${result.skipped})`);
      return res.status(200).json({ success: true, skipped: true });
    }

    console.log(`[Razorpay Webhook] ${type}: ${result.status} ${result.body?.message || ''}`);

    // 5xx = something transient (gateway/DB) — let Razorpay retry.
    // 4xx = the payment can't be applied as-is (amount mismatch, unknown plan…); retrying won't
    // change that, so acknowledge it and leave it in the logs for manual follow-up.
    // QR verify answers 200 + paymentStatus 'pending' when Razorpay's API hasn't listed the
    // payment yet — the webhook says it's there, so retry later instead of dropping it.
    if (result.status >= 500 || result.body?.paymentStatus === 'pending') {
      return res.status(500).json({ success: false });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error(`[Razorpay Webhook] ${type} failed:`, err);
    return res.status(500).json({ success: false });
  }
};

module.exports = { handleRazorpayWebhook };
