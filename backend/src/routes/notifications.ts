import { Router } from "express";
import { AppDataSource } from "../data-source";
import { Notification } from "../entities/Notification";
import { authenticateToken } from "../middleware/auth";

const router = Router();

router.get("/", authenticateToken, async (req, res) => {
  try {
    const { page = 1, pageSize = 20, unreadOnly = "false" } = req.query;

    const notificationRepository = AppDataSource.getRepository(Notification);
    const queryBuilder = notificationRepository
      .createQueryBuilder("notification")
      .orderBy("notification.createdAt", "DESC");

    if (unreadOnly === "true") {
      queryBuilder.andWhere("notification.isRead = :isRead", { isRead: false });
    }

    const [items, total] = await queryBuilder
      .skip((Number(page) - 1) * Number(pageSize))
      .take(Number(pageSize))
      .getManyAndCount();

    const unreadCount = await notificationRepository.count({
      where: { isRead: false },
    });

    res.json({
      items,
      total,
      unreadCount,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  } catch (error) {
    res.status(500).json({ message: "获取通知列表失败", error });
  }
});

router.get("/unread-count", authenticateToken, async (req, res) => {
  try {
    const notificationRepository = AppDataSource.getRepository(Notification);
    const count = await notificationRepository.count({
      where: { isRead: false },
    });
    res.json({ count });
  } catch (error) {
    res.status(500).json({ message: "获取未读数量失败", error });
  }
});

router.put("/:id/read", authenticateToken, async (req, res) => {
  try {
    const notificationRepository = AppDataSource.getRepository(Notification);
    const notification = await notificationRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!notification) {
      return res.status(404).json({ message: "通知不存在" });
    }

    notification.isRead = true;
    await notificationRepository.save(notification);

    res.json({ message: "已标记为已读", notification });
  } catch (error) {
    res.status(500).json({ message: "操作失败", error });
  }
});

router.put("/read-all", authenticateToken, async (req, res) => {
  try {
    const notificationRepository = AppDataSource.getRepository(Notification);
    await notificationRepository.update(
      { isRead: false },
      { isRead: true }
    );
    res.json({ message: "全部已读" });
  } catch (error) {
    res.status(500).json({ message: "操作失败", error });
  }
});

export default router;
