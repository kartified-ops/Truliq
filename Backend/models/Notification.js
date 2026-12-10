const mongoose = require('mongoose');

/**
 * Notification Model
 * Stores notifications for users, vendors, workers, and admins
 */
const notificationSchema = new mongoose.Schema({
  // Recipient Information
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    default: null,
    index: true
  },
  workerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Worker',
    default: null,
    index: true
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
    index: true
  },
  // Notification Type
  type: {
    type: String,
    required: true,
    enum: [
      'booking_created',
      'booking_request',      // New booking request to vendor
      'booking_requested',    // New booking created confirmation to user
      'booking_accepted',     // Vendor accepted booking
      'booking_confirmed',
      'booking_cancelled',
      'booking_completed',
      'booking_rejected',
      'booking_rescheduled',
      'job_accepted',
      'job_rejected',
      'job_cancelled',
      'new_job_available',
      'finding_professional',
      'worker_assigned',
      'worker_started',
      'worker_completed',
      'work_done',
      'work_completed',       // Added for vendor self completion
      'vendor_reached',
      'journey_started',
      'visit_verified',
      'payment_received',
      'payment_success',
      'payment_failed',
      'payment_refunded',
      'refund_failed',
      'review_submitted',
      'vendor_approved',
      'vendor_rejected',
      'worker_approved',
      'worker_rejected',
      'worker_suspended',
      'worker_deleted',
      'account_deleted',
      'wallet_topup',
      'payout_requested',
      'payout_processed',
      'scrap_listed',
      'new_scrap_added',
      'scrap_accepted',
      'scrap_completed',
      'vendor_withdrawal_request',
      'general',
      'admin_notification',
      'admin_promotion',
      'admin_reminder',
      'admin_system',
      'promotional_offer'
    ],
    index: true
  },
  // Notification Content
  title: {
    type: String,
    required: true,
    trim: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  // Related Entity (optional)
  relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  relatedType: {
    type: String,
    enum: ['booking', 'payment', 'user', 'vendor', 'worker', 'service', 'scrap', 'withdrawal', 'promotional_offer'],
    default: null
  },
  // Notification Status
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  readAt: {
    type: Date,
    default: null
  },
  // Additional Data
  data: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Admin push campaign / broadcast metadata
  isBroadcast: {
    type: Boolean,
    default: false,
    index: true
  },
  broadcastGroupId: {
    type: String,
    default: null
  },
  audienceType: {
    type: String,
    enum: ['all', 'users', 'workers', 'vendors', 'specific_user', 'specific_worker', 'specific_vendor', null],
    default: null,
    index: true
  },
  recipientIds: {
    type: [String],
    default: []
  },
  action: {
    type: String,
    default: null
  },
  targetId: {
    type: String,
    default: null
  },
  totalRecipients: {
    type: Number,
    default: 0
  },
  successfulCount: {
    type: Number,
    default: 0
  },
  failedCount: {
    type: Number,
    default: 0
  },
  sentAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes for faster queries
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ vendorId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ workerId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ adminId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ adminId: 1, isBroadcast: 1, sentAt: -1 });
notificationSchema.index({ broadcastGroupId: 1 });

module.exports = mongoose.model('Notification', notificationSchema);

