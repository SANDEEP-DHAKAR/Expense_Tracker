const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const { validateNumericIdParam } = require('../middleware/validateRequest');

const {
    getAllNotifications,
    getUnreadNotificationCount,
    markNotificationRead
} = require('../controllers/notificationController');

router.use(authMiddleware);

router.get('/', getAllNotifications);
router.get('/unread-count', getUnreadNotificationCount);
router.put('/:id', validateNumericIdParam('id'), markNotificationRead);
router.patch('/:id/read', validateNumericIdParam('id'), markNotificationRead);

module.exports = router;