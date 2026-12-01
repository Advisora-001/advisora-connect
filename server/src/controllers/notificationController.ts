import { Response } from 'express';
import Notification, { NotificationType } from '../models/Notification';
import { AuthRequest } from '../middleware/auth';

// @desc    Get user's notifications with pagination
// @route   GET /api/notifications
const getNotifications = async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const unreadOnly = req.query.unreadOnly === 'true';
    const skip = (page - 1) * limit;

    const query: any = { userId: req.user?._id };
    if (unreadOnly) query.read = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ userId: req.user?._id, read: false }),
    ]);

    res.json({
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: page < Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Mark notifications as read
// @route   PUT /api/notifications/mark-read
const markAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const { ids } = req.body;
    const updateData = { read: true, readAt: new Date() };

    let result;
    if (ids && ids.length > 0) {
      result = await Notification.updateMany(
        { _id: { $in: ids }, userId: req.user?._id },
        updateData
      );
    } else {
      // Mark all as read
      result = await Notification.updateMany(
        { userId: req.user?._id, read: false },
        updateData
      );
    }

    res.json({
      message: 'Notifications marked as read',
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
const deleteNotification = async (req: AuthRequest, res: Response) => {
  try {
    const result = await Notification.findOneAndDelete({
      _id: req.params.id,
      userId: req.user?._id,
    });

    if (!result) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete all read notifications
// @route   DELETE /api/notifications/clear-read
const clearReadNotifications = async (req: AuthRequest, res: Response) => {
  try {
    const result = await Notification.deleteMany({
      userId: req.user?._id,
      read: true,
    });

    res.json({ message: 'Read notifications cleared', deletedCount: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Helper to create notifications from anywhere
export const createNotification = async (
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  actionUrl?: string,
  metadata?: Record<string, unknown>
): Promise<void> => {
  try {
    await Notification.create({
      userId,
      type,
      title,
      message,
      actionUrl: actionUrl || '',
      metadata: metadata || {},
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
    throw error; // Re-throw so callers can handle
  }
};

export { getNotifications, markAsRead, deleteNotification, clearReadNotifications };
