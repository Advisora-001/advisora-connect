import { Router } from 'express';
import { getNotifications, markAsRead, deleteNotification, clearReadNotifications } from '../controllers/notificationController';
import { protect } from '../middleware/auth';

const router = Router();

router.get('/', protect, getNotifications);
router.put('/mark-read', protect, markAsRead);
router.delete('/clear-read', protect, clearReadNotifications);
router.delete('/:id', protect, deleteNotification);

export default router;
