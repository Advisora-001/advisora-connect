import { Router } from 'express';
import { getNotifications, markAsRead, deleteNotification, clearReadNotifications } from '../controllers/notificationController';
import { protect } from '../middleware/auth';

const router = Router();

router.get('/', protect, getNotifications);
router.put('/mark-read', protect, markAsRead);
router.delete('/:id', protect, deleteNotification);
router.delete('/clear-read', protect, clearReadNotifications);

export default router;
