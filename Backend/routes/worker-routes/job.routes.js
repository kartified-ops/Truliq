const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { authenticate } = require('../../middleware/authMiddleware');
const { isWorker } = require('../../middleware/roleMiddleware');
const { requireActiveSubscription } = require('../../middleware/subscriptionMiddleware');
const {
  getAssignedJobs,
  getPendingRequests,
  getJobById,
  updateJobStatus,
  startJob,
  completeJob,
  addWorkerNotes,
  verifyVisit,
  workerReachedLocation,
  collectCash,
  respondToJob
} = require('../../controllers/bookingControllers/workerBookingController');
const {
  createOrUpdateBill,
  getBillByBookingId
} = require('../../controllers/vendorControllers/vendorBillController');
const VendorServiceCatalog = require('../../models/VendorServiceCatalog');
const UserService = require('../../models/UserService');
const VendorPartsCatalog = require('../../models/VendorPartsCatalog');
const { cached } = require('../../utils/ttlCache');

// Validation rules
const updateStatusValidation = [
  body('status').isIn(['in_progress', 'completed'])
    .withMessage('Invalid status')
];

const respondValidation = [
  body('status').isIn(['ACCEPTED', 'REJECTED']).withMessage('Invalid status')
];

const addNotesValidation = [
  body('notes').trim().notEmpty().withMessage('Notes are required')
];

// Routes
router.get('/jobs/pending-requests', authenticate, isWorker, requireActiveSubscription, getPendingRequests);
router.get('/jobs', authenticate, isWorker, getAssignedJobs);
router.get('/jobs/:id', authenticate, isWorker, getJobById);
router.put('/jobs/:id/respond', authenticate, isWorker, respondValidation, requireActiveSubscription, respondToJob);
router.put('/jobs/:id/status', authenticate, isWorker, updateStatusValidation, updateJobStatus);
router.post('/jobs/:id/start', authenticate, isWorker, startJob);
router.post('/jobs/:id/reached', authenticate, isWorker, workerReachedLocation);
router.post('/jobs/:id/visit/verify', authenticate, isWorker, verifyVisit);
router.post('/jobs/:id/complete', authenticate, isWorker, completeJob);
router.post('/jobs/:id/payment/collect', authenticate, isWorker, collectCash);
router.post('/jobs/:id/notes', authenticate, isWorker, addNotesValidation, addWorkerNotes);

// Bill Routes
router.post('/jobs/:id/bill', authenticate, isWorker, (req, res, next) => {
  req.params.bookingId = req.params.id;
  next();
}, createOrUpdateBill);

router.get('/jobs/:id/bill', authenticate, isWorker, (req, res, next) => {
  req.params.bookingId = req.params.id;
  next();
}, getBillByBookingId);

// Catalog Routes (for billing)
// The catalogs are identical for every worker and rarely change, but building them (two collections,
// nested populates) used to run on every billing-page open. Cache for a minute and share in-flight loads.
const CATALOG_TTL_MS = 60 * 1000;

router.get('/catalog/services', authenticate, isWorker, async (req, res) => {
  try {
    const services = await cached('worker:catalog:services', CATALOG_TTL_MS, async () => {
    // Both collections are independent, so load them at the same time
    const [catalogServices, adminServices] = await Promise.all([
      VendorServiceCatalog.find({ status: 'active' }).populate('categoryId', 'title').sort({ name: 1 }).lean(),
      // Also offer the admin-managed services (with the admin's price) so a worker can
      // add them to a bill. Their category comes from the brand they belong to.
      UserService.find({ status: 'active' })
        .populate('categoryId', 'title')
        .populate({ path: 'brandId', select: 'title categoryIds', populate: { path: 'categoryIds', select: 'title' } })
        .lean()
    ]);

    const mappedAdminServices = adminServices.map((svc) => {
      const category = svc.categoryId?.title ? svc.categoryId : svc.brandId?.categoryIds?.[0];
      return {
        _id: svc._id,
        name: svc.brandId?.title ? `${svc.title} (${svc.brandId.title})` : svc.title,
        price: svc.basePrice,
        status: svc.status,
        description: svc.description,
        categoryId: category ? { _id: category._id, title: category.title } : undefined
      };
    });

    return [...catalogServices, ...mappedAdminServices]
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    });
    res.status(200).json({ success: true, services });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch services catalog' });
  }
});

router.get('/catalog/parts', authenticate, isWorker, async (req, res) => {
  try {
    const parts = await cached('worker:catalog:parts', CATALOG_TTL_MS, () =>
      VendorPartsCatalog.find({ status: 'active' })
        .populate('categoryId', 'title')
        .sort({ name: 1 })
        .lean()
    );
    res.status(200).json({ success: true, parts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch parts catalog' });
  }
});

module.exports = router;

