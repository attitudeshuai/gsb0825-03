import { AppDataSource } from "../data-source";
import { MaintenancePlan } from "../entities/MaintenancePlan";
import { Notification } from "../entities/Notification";
import { Equipment } from "../entities/Equipment";

const REMIND_DAYS_BEFORE = 3;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;

const normalizeDate = (date: Date): Date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date: Date, days: number): Date => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

export const checkMaintenanceReminders = async () => {
  try {
    if (!AppDataSource.isInitialized) {
      return;
    }

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const notificationRepository = AppDataSource.getRepository(Notification);
    const equipmentRepository = AppDataSource.getRepository(Equipment);

    const today = normalizeDate(new Date());
    const remindDate = addDays(today, REMIND_DAYS_BEFORE);

    const pendingPlans = await planRepository.find({
      where: { status: "pending" },
      relations: ["equipment"],
    });

    for (const plan of pendingPlans) {
      if (!plan.equipment || plan.equipment.status === "scrapped") {
        continue;
      }

      const planDate = normalizeDate(plan.planDate);

      const existingDue = await notificationRepository.findOne({
        where: {
          relatedId: plan.id,
          relatedType: "maintenance",
          type: "maintenance_due",
        },
      });

      const existingOverdue = await notificationRepository.findOne({
        where: {
          relatedId: plan.id,
          relatedType: "maintenance",
          type: "maintenance_overdue",
        },
      });

      if (planDate < today) {
        if (!existingOverdue) {
          const overdueDays = Math.floor(
            (today.getTime() - planDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          const notification = notificationRepository.create({
            title: "保养计划已逾期",
            content: `设备「${plan.equipment.name}」的${getTypeLabel(plan.type)}计划「${plan.name}」已逾期${overdueDays}天，请尽快处理。`,
            type: "maintenance_overdue",
            relatedId: plan.id,
            relatedType: "maintenance",
          });
          await notificationRepository.save(notification);
        }
      } else if (planDate <= remindDate) {
        if (!existingDue && !existingOverdue) {
          const daysUntil = Math.floor(
            (planDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );
          const notification = notificationRepository.create({
            title: "保养计划即将到期",
            content: `设备「${plan.equipment.name}」的${getTypeLabel(plan.type)}计划「${plan.name}」将在${daysUntil}天后到期，请及时安排。`,
            type: "maintenance_due",
            relatedId: plan.id,
            relatedType: "maintenance",
          });
          await notificationRepository.save(notification);
        }
      }
    }
  } catch (error) {
    console.error("保养提醒检查失败:", error);
  }
};

const getTypeLabel = (type: string): string => {
  const labels: Record<string, string> = {
    daily: "日常保养",
    weekly: "周保养",
    monthly: "月保养",
    quarterly: "季度保养",
    yearly: "年度保养",
  };
  return labels[type] || type;
};

export const startScheduler = () => {
  console.log("定时任务调度器已启动");
  setTimeout(() => {
    checkMaintenanceReminders();
  }, 5000);
  setInterval(checkMaintenanceReminders, CHECK_INTERVAL_MS);
};
