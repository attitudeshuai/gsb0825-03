import { In } from "typeorm";
import { AppDataSource } from "../data-source";
import { Equipment } from "../entities/Equipment";
import { RepairRequest } from "../entities/RepairRequest";
import { MaintenancePlan, MaintenanceType } from "../entities/MaintenancePlan";

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function addMonthsAligned(date: Date, months: number): Date {
  const sourceDay = date.getDate();
  const sourceIsMonthEnd =
    sourceDay === lastDayOfMonth(date.getFullYear(), date.getMonth());

  const totalMonths = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const targetLastDay = lastDayOfMonth(targetYear, targetMonth);

  const targetDay = sourceIsMonthEnd
    ? targetLastDay
    : Math.min(sourceDay, targetLastDay);

  return new Date(
    targetYear,
    targetMonth,
    targetDay,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
}

export function addCycle(date: Date, type: MaintenanceType): Date {
  const next = new Date(date);
  switch (type) {
    case "daily":
      next.setDate(next.getDate() + 1);
      return next;
    case "weekly":
      next.setDate(next.getDate() + 7);
      return next;
    case "monthly":
      return addMonthsAligned(date, 1);
    case "quarterly":
      return addMonthsAligned(date, 3);
    case "yearly":
      return addMonthsAligned(date, 12);
  }
}

export function nextPlanDate(planDate: Date, type: MaintenanceType): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let next = addCycle(new Date(planDate), type);
  while (next < today) {
    next = addCycle(next, type);
  }
  return next;
}

export async function refreshEquipmentStatus(equipmentId: number): Promise<void> {
  const equipmentRepository = AppDataSource.getRepository(Equipment);
  const equipment = await equipmentRepository.findOne({
    where: { id: equipmentId },
  });
  if (!equipment || equipment.status === "scrapped") {
    return;
  }

  const repairRepository = AppDataSource.getRepository(RepairRequest);
  const openRepairCount = await repairRepository.count({
    where: {
      equipmentId,
      status: In(["pending", "assigned", "in_progress"]),
    },
  });
  if (openRepairCount > 0) {
    if (equipment.status !== "fault") {
      equipment.status = "fault";
      await equipmentRepository.save(equipment);
    }
    return;
  }

  const planRepository = AppDataSource.getRepository(MaintenancePlan);
  const runningPlanCount = await planRepository.count({
    where: { equipmentId, status: "in_progress" },
  });
  if (runningPlanCount > 0) {
    if (equipment.status !== "maintenance") {
      equipment.status = "maintenance";
      await equipmentRepository.save(equipment);
    }
    return;
  }

  if (equipment.status !== "normal") {
    equipment.status = "normal";
    await equipmentRepository.save(equipment);
  }
}

export async function createNextOccurrence(
  plan: MaintenancePlan
): Promise<MaintenancePlan | null> {
  if (!plan.recurring) {
    return null;
  }

  const equipmentRepository = AppDataSource.getRepository(Equipment);
  const equipment = await equipmentRepository.findOne({
    where: { id: plan.equipmentId },
  });
  if (!equipment || equipment.status === "scrapped") {
    return null;
  }

  const planRepository = AppDataSource.getRepository(MaintenancePlan);
  const existing = await planRepository.findOne({
    where: { parentId: plan.id },
  });
  if (existing) {
    return existing;
  }

  const next = planRepository.create({
    planNo: `MP${Date.now()}`,
    name: plan.name,
    equipmentId: plan.equipmentId,
    type: plan.type,
    planDate: nextPlanDate(plan.planDate, plan.type),
    status: "pending",
    executor: plan.executor,
    content: plan.content,
    remark: plan.remark,
    recurring: true,
    parentId: plan.id,
  } as Partial<MaintenancePlan>);

  return await planRepository.save(next);
}

export async function runMaintenanceScheduler(): Promise<void> {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const completedRecurring = await planRepository.find({
      where: { recurring: true, status: "completed" },
    });

    for (const plan of completedRecurring) {
      const hasChild = await planRepository.findOne({
        where: { parentId: plan.id },
      });
      if (!hasChild) {
        await createNextOccurrence(plan);
      }
    }
  } catch (error) {
    console.error("保养计划周期调度任务执行失败:", error);
  }
}
