// fetching notifs - vanshika
import { Request, Response } from 'express';
import { Notification } from '../../models/Notification.ts';

// get all notifs for this TA
export const getNotifications = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user._id;
    const notifications = await Notification.find({ recipient: userId })
      .sort({ createdAt: -1 });
    res.status(200).json({ notifications });
  } catch (error) {
    res.status(500).json({ message: 'Could not load notifications, try again' });
  }
};

// mark single notif as read
export const markAsRead = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await Notification.findByIdAndUpdate(id, { read: true });
    res.status(200).json({ message: 'Done! Marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Could not update this notification' });
  }
};

// mark all notifs as read
export const markAllAsRead = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user._id;
    await Notification.updateMany({ recipient: userId }, { read: true });
    res.status(200).json({ message: 'All caught up!' });
  } catch (error) {
    res.status(500).json({ message: 'Could not mark all as read' });
  }
};