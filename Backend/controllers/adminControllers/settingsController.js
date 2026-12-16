const Settings = require('../../models/Settings');
const Vendor = require('../../models/Vendor');

// Get Global Settings
exports.getSettings = async (req, res, next) => {
  try {
    let settings = await Settings.findOne({ type: 'global' });

    // If no settings exist yet, create default
    if (!settings) {
      settings = await Settings.create({ type: 'global' });
    }

    res.status(200).json({
      success: true,
      settings
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch settings'
    });
  }
};

// Update Global Settings
exports.updateSettings = async (req, res, next) => {
  try {
    const {
      visitedCharges,
      serviceGstPercentage,
      partsGstPercentage,
      servicePayoutPercentage,
      partsPayoutPercentage,
      tdsPercentage,
      platformFeePercentage,
      workerPlatformFeePercentage,
      workerPlatformFeeGstPercentage,
      workerTdsPercentage,
      workerJobFeeType,
      workerJobFeePercentage,
      workerJobFeeFixed,
      userPlatformFeeType,
      userPlatformFeePercentage,
      userPlatformFeeFixed,
      userPlatformFeeGstPercentage,
      vendorCashLimit, // Add this
      cancellationPenalty,
      razorpayKeyId,
      razorpayKeySecret,
      razorpayWebhookSecret,
      cloudinaryCloudName,
      cloudinaryApiKey,
      cloudinaryApiSecret,
      // Billing Settings
      companyName, companyGSTIN, companyPAN, companyAddress, companyCity, companyState, companyPincode, companyPhone, companyEmail, invoicePrefix, sacCode,
      // Support Settings
      supportEmail, supportPhone, supportWhatsapp,
      // Booking Timing
      maxSearchTime, waveDuration, searchRadius,
      // Payment Control
      isOnlinePaymentEnabled,
      isSubscriptionPaymentEnabled,
      // Legal
      termsAndConditions,
      privacyPolicy,
      supportPageContent,
      workerFreeTrial
    } = req.body;

    let settings = await Settings.findOne({ type: 'global' });

    if (!settings) {
      settings = await Settings.create({
        type: 'global',
        visitedCharges,
        serviceGstPercentage,
        partsGstPercentage,
        servicePayoutPercentage,
        partsPayoutPercentage,
        tdsPercentage,
        platformFeePercentage,
        workerPlatformFeePercentage,
        workerPlatformFeeGstPercentage,
        workerTdsPercentage,
        workerJobFeeType,
        workerJobFeePercentage,
        workerJobFeeFixed,
        userPlatformFeeType,
        userPlatformFeePercentage,
        userPlatformFeeFixed,
        userPlatformFeeGstPercentage,
        vendorCashLimit, // Add this
        cancellationPenalty,
        razorpayKeyId,
        razorpayKeySecret,
        razorpayWebhookSecret,
        cloudinaryCloudName,
        cloudinaryApiKey,
        cloudinaryApiSecret,
        termsAndConditions,
        privacyPolicy,
        supportPageContent
      });
    } else {
      // Update fields if provided
      if (visitedCharges !== undefined) settings.visitedCharges = visitedCharges;
      if (serviceGstPercentage !== undefined) settings.serviceGstPercentage = serviceGstPercentage;
      if (partsGstPercentage !== undefined) settings.partsGstPercentage = partsGstPercentage;
      if (servicePayoutPercentage !== undefined) settings.servicePayoutPercentage = servicePayoutPercentage;
      if (partsPayoutPercentage !== undefined) settings.partsPayoutPercentage = partsPayoutPercentage;
      if (tdsPercentage !== undefined) settings.tdsPercentage = tdsPercentage;
      if (platformFeePercentage !== undefined) settings.platformFeePercentage = platformFeePercentage;
      if (workerPlatformFeePercentage !== undefined) settings.workerPlatformFeePercentage = workerPlatformFeePercentage;
      if (workerPlatformFeeGstPercentage !== undefined) settings.workerPlatformFeeGstPercentage = workerPlatformFeeGstPercentage;
      if (workerTdsPercentage !== undefined) settings.workerTdsPercentage = workerTdsPercentage;
      if (workerJobFeeType !== undefined) settings.workerJobFeeType = workerJobFeeType;
      if (workerJobFeePercentage !== undefined) settings.workerJobFeePercentage = workerJobFeePercentage;
      if (workerJobFeeFixed !== undefined) settings.workerJobFeeFixed = workerJobFeeFixed;
      if (userPlatformFeeType !== undefined) settings.userPlatformFeeType = userPlatformFeeType;
      if (userPlatformFeePercentage !== undefined) settings.userPlatformFeePercentage = userPlatformFeePercentage;
      if (userPlatformFeeFixed !== undefined) settings.userPlatformFeeFixed = userPlatformFeeFixed;
      if (userPlatformFeeGstPercentage !== undefined) settings.userPlatformFeeGstPercentage = userPlatformFeeGstPercentage;
      if (vendorCashLimit !== undefined) settings.vendorCashLimit = vendorCashLimit; // Add this
      if (cancellationPenalty !== undefined) settings.cancellationPenalty = cancellationPenalty;
      if (razorpayKeyId !== undefined) settings.razorpayKeyId = razorpayKeyId;
      if (razorpayKeySecret !== undefined) settings.razorpayKeySecret = razorpayKeySecret;
      if (razorpayWebhookSecret !== undefined) settings.razorpayWebhookSecret = razorpayWebhookSecret;
      if (cloudinaryCloudName !== undefined) settings.cloudinaryCloudName = cloudinaryCloudName;
      if (cloudinaryApiKey !== undefined) settings.cloudinaryApiKey = cloudinaryApiKey;
      if (cloudinaryApiSecret !== undefined) settings.cloudinaryApiSecret = cloudinaryApiSecret;

      if (cloudinaryApiSecret !== undefined) settings.cloudinaryApiSecret = cloudinaryApiSecret;

      // Billing update
      if (companyName !== undefined) settings.companyName = companyName;
      if (companyGSTIN !== undefined) settings.companyGSTIN = companyGSTIN;
      if (companyPAN !== undefined) settings.companyPAN = companyPAN;
      if (companyAddress !== undefined) settings.companyAddress = companyAddress;
      if (companyCity !== undefined) settings.companyCity = companyCity;
      if (companyState !== undefined) settings.companyState = companyState;
      if (companyPincode !== undefined) settings.companyPincode = companyPincode;
      if (companyPhone !== undefined) settings.companyPhone = companyPhone;
      if (companyEmail !== undefined) settings.companyEmail = companyEmail;
      if (invoicePrefix !== undefined) settings.invoicePrefix = invoicePrefix;
      if (sacCode !== undefined) settings.sacCode = sacCode;

      // Support update
      if (supportEmail !== undefined) settings.supportEmail = supportEmail;
      if (supportPhone !== undefined) settings.supportPhone = supportPhone;
      if (supportWhatsapp !== undefined) settings.supportWhatsapp = supportWhatsapp;

      // Booking Timing update
      if (maxSearchTime !== undefined) settings.maxSearchTime = maxSearchTime;
      if (waveDuration !== undefined) settings.waveDuration = waveDuration;
      if (searchRadius !== undefined) settings.searchRadius = searchRadius;
      if (isOnlinePaymentEnabled !== undefined) settings.isOnlinePaymentEnabled = isOnlinePaymentEnabled;
      if (isSubscriptionPaymentEnabled !== undefined) settings.isSubscriptionPaymentEnabled = isSubscriptionPaymentEnabled;
      if (termsAndConditions !== undefined) settings.termsAndConditions = termsAndConditions;
      if (privacyPolicy !== undefined) settings.privacyPolicy = privacyPolicy;
      if (supportPageContent !== undefined) settings.supportPageContent = supportPageContent;
      if (workerFreeTrial !== undefined) {
        if (!settings.workerFreeTrial) {
          settings.workerFreeTrial = {};
        }
        if (typeof workerFreeTrial.enabled === 'boolean') {
          settings.workerFreeTrial.enabled = workerFreeTrial.enabled;
        }
        if (workerFreeTrial.duration !== undefined) {
          settings.workerFreeTrial.duration = workerFreeTrial.duration;
        }
        if (workerFreeTrial.durationUnit !== undefined) {
          settings.workerFreeTrial.durationUnit = workerFreeTrial.durationUnit;
        }
        if (workerFreeTrial.freeBookingsCount !== undefined) {
          settings.workerFreeTrial.freeBookingsCount = workerFreeTrial.freeBookingsCount;
        }
        if (workerFreeTrial.reminderDays !== undefined) {
          settings.workerFreeTrial.reminderDays = workerFreeTrial.reminderDays;
        }
        settings.workerFreeTrial.updatedAt = new Date();
        if (req.user?.id) settings.workerFreeTrial.updatedBy = req.user.id;
      }

      await settings.save();

      if (workerFreeTrial !== undefined && settings.workerFreeTrial?.enabled) {
        try {
          const { grantFreeTrialToEligibleExistingWorkers } = require('../../services/workerFreeTrialService');
          await grantFreeTrialToEligibleExistingWorkers();
        } catch (backfillError) {
          console.error('[Settings] FREE trial backfill error:', backfillError);
        }
      }
    }

    // Propagate vendorCashLimit to all existing vendors AND workers if it was changed
    if (vendorCashLimit !== undefined) {
      console.log(`Updating all providers with new cash limit: ${vendorCashLimit}`);
      await Vendor.updateMany(
        {}, // Filter: all vendors
        { $set: { 'wallet.cashLimit': vendorCashLimit } }
      );
      const Worker = require('../../models/Worker');
      await Worker.updateMany(
        {}, // Filter: all workers
        { $set: { 'wallet.cashLimit': vendorCashLimit } }
      );
    }

    // Propagate searchRadius to all existing vendors if it was changed
    if (searchRadius !== undefined) {
      console.log(`Updating all vendors with new service range: ${searchRadius}`);
      await Vendor.updateMany(
        {},
        { $set: { 'settings.serviceRange': searchRadius } }
      );
    }

    res.status(200).json({
      success: true,
      message: 'System settings updated successfully',
      settings
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update settings'
    });
  }
};
// Get Public Settings (Visited Charges, GST, Legal)
exports.getPublicSettings = async (req, res, next) => {
  try {
    // ?scope=pricing: billing/checkout screens only need the money settings. The full config also carries
    // long legal/support text and integration lookups, which made every billing-page open slow.
    if (req.query.scope === 'pricing') {
      const pricing = await Settings.findOne({ type: 'global' })
        .select('visitedCharges serviceGstPercentage partsGstPercentage userPlatformFeeType userPlatformFeePercentage userPlatformFeeFixed userPlatformFeeGstPercentage isOnlinePaymentEnabled')
        .lean();
      return res.status(200).json({
        success: true,
        settings: pricing || { visitedCharges: 0, serviceGstPercentage: 0, partsGstPercentage: 0, userPlatformFeeType: 'percentage', userPlatformFeePercentage: 0, userPlatformFeeFixed: 0, userPlatformFeeGstPercentage: 0 }
      });
    }

    let settings = await Settings.findOne({ type: 'global' }).select('visitedCharges serviceGstPercentage partsGstPercentage userPlatformFeeType userPlatformFeePercentage userPlatformFeeFixed userPlatformFeeGstPercentage supportEmail supportPhone supportWhatsapp cancellationPenalty companyName companyAddress companyCity companyState companyPincode companyPhone companyEmail isOnlinePaymentEnabled isSubscriptionPaymentEnabled termsAndConditions privacyPolicy supportPageContent');

    if (!settings) {
      settings = { visitedCharges: 0, serviceGstPercentage: 0, partsGstPercentage: 0, userPlatformFeeType: 'percentage', userPlatformFeePercentage: 0, userPlatformFeeFixed: 0, userPlatformFeeGstPercentage: 0 };
    }

    let clientIntegrations = {};
    try {
      const { getPublicClientConfig } = require('../../services/integrationConfigService');
      clientIntegrations = await getPublicClientConfig();
    } catch (integrationError) {
      console.warn('[PublicConfig] Integration config unavailable:', integrationError.message);
    }

    res.status(200).json({
      success: true,
      settings,
      integrations: clientIntegrations
    });
  } catch (error) {
    console.error('Error fetching public settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch settings'
    });
  }
};
