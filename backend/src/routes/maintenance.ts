import { Router } from "express";
import { AppDataSource } from "../data-source";
import { MaintenancePlan } from "../entities/MaintenancePlan";
import { Equipment } from "../entities/Equipment";
import { RepairRequest } from "../entities/RepairRequest";
import { authenticateToken, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/", authenticateToken, async (req, res) => {
  try {
    const {
      page = 1,
      pageSize = 10,
      keyword = "",
      status = "",
      type = "",
      equipmentId = "",
    } = req.query;

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const queryBuilder = planRepository
      .createQueryBuilder("plan")
      .leftJoinAndSelect("plan.equipment", "equipment");

    if (keyword) {
      queryBuilder.andWhere(
        "(plan.name LIKE :keyword OR plan.planNo LIKE :keyword)",
        { keyword: `%${keyword}%` }
      );
    }

    if (status) {
      queryBuilder.andWhere("plan.status = :status", { status });
    }

    if (type) {
      queryBuilder.andWhere("plan.type = :type", { type });
    }

    if (equipmentId) {
      queryBuilder.andWhere("plan.equipmentId = :equipmentId", { equipmentId });
    }

    const [items, total] = await queryBuilder
      .orderBy("plan.createdAt", "DESC")
      .skip((Number(page) - 1) * Number(pageSize))
      .take(Number(pageSize))
      .getManyAndCount();

    res.json({
      items,
      total,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  } catch (error) {
    res.status(500).json({ message: "获取保养计划列表失败", error });
  }
});

router.get("/stats/summary", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    
    const total = await planRepository.count();
    const pendingCount = await planRepository.count({ where: { status: "pending" } });
    const inProgressCount = await planRepository.count({ where: { status: "in_progress" } });
    const completedCount = await planRepository.count({ where: { status: "completed" } });
    const cancelledCount = await planRepository.count({ where: { status: "cancelled" } });

    res.json({
      total,
      pending: pendingCount,
      inProgress: inProgressCount,
      completed: completedCount,
      cancelled: cancelledCount,
    });
  } catch (error) {
    res.status(500).json({ message: "获取统计数据失败", error });
  }
});

router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
      relations: ["equipment"],
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    res.json(plan);
  } catch (error) {
    res.status(500).json({ message: "获取保养计划详情失败", error });
  }
});

router.post("/", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const equipment = await equipmentRepository.findOne({
      where: { id: Number(req.body.equipmentId) },
    });

    if (!equipment) {
      return res.status(404).json({ message: "设备不存在" });
    }

    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "已报废设备不能安排保养计划" });
    }

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plan = planRepository.create(req.body) as unknown as MaintenancePlan;
    plan.planNo = `MP${Date.now()}`;
    const result = await planRepository.save(plan);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: "创建保养计划失败", error });
  }
});

router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    planRepository.merge(plan, req.body);
    const result = await planRepository.save(plan);
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "更新保养计划失败", error });
  }
});

router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const result = await planRepository.delete(req.params.id);

    if (result.affected === 0) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ message: "删除保养计划失败", error });
  }
});

const isLeapYear = (year: number): boolean => {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
};

const getDaysInMonth = (year: number, month: number): number => {
  const daysInMonthMap = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 1 && isLeapYear(year)) {
    return 29;
  }
  return daysInMonthMap[month];
};

const addInterval = (baseDate: Date, type: string): Date => {
  const result = new Date(baseDate);
  result.setHours(0, 0, 0, 0);

  switch (type) {
    case "daily":
      result.setDate(result.getDate() + 1);
      break;
    case "weekly":
      result.setDate(result.getDate() + 7);
      break;
    case "monthly": {
      const originalDay = result.getDate();
      result.setDate(1);
      const targetMonth = result.getMonth() + 1;
      if (targetMonth > 11) {
        result.setFullYear(result.getFullYear() + 1);
        result.setMonth(0);
      } else {
        result.setMonth(targetMonth);
      }
      const maxDay = getDaysInMonth(result.getFullYear(), result.getMonth());
      result.setDate(Math.min(originalDay, maxDay));
      break;
    }
    case "quarterly": {
      const originalDay = result.getDate();
      result.setDate(1);
      let targetMonth = result.getMonth() + 3;
      let targetYear = result.getFullYear();
      while (targetMonth > 11) {
        targetMonth -= 12;
        targetYear += 1;
      }
      result.setFullYear(targetYear);
      result.setMonth(targetMonth);
      const maxDay = getDaysInMonth(result.getFullYear(), result.getMonth());
      result.setDate(Math.min(originalDay, maxDay));
      break;
    }
    case "yearly": {
      const originalMonth = result.getMonth();
      const originalDay = result.getDate();
      result.setDate(1);
      result.setFullYear(result.getFullYear() + 1);
      result.setMonth(originalMonth);
      const maxDay = getDaysInMonth(result.getFullYear(), result.getMonth());
      result.setDate(Math.min(originalDay, maxDay));
      break;
    }
  }
  return result;
};

const calculateNextPlanDate = (baseDate: Date, type: string): Date => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let next = addInterval(baseDate, type);

  if (next < today) {
    next = addInterval(today, type);
  }

  return next;
};

router.post("/:id/start", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const equipmentRepository = AppDataSource.getRepository(Equipment);

    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    if (plan.status !== "pending") {
      return res.status(400).json({ message: "只有待执行的保养计划才能开始" });
    }

    const equipment = await equipmentRepository.findOne({
      where: { id: plan.equipmentId },
    });
    if (equipment && equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无法开始保养" });
    }

    plan.status = "in_progress";
    if (req.body.executor) {
      plan.executor = req.body.executor;
    }
    await planRepository.save(plan);

    await equipmentRepository.update(plan.equipmentId, { status: "maintenance" });

    res.json({ message: "开始保养", plan });
  } catch (error) {
    res.status(500).json({ message: "开始保养失败", error });
  }
});

router.post("/:id/cancel", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const repairRepository = AppDataSource.getRepository(RepairRequest);

    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    if (plan.status !== "pending" && plan.status !== "in_progress") {
      return res.status(400).json({ message: "只有待执行或执行中的保养计划才能取消" });
    }

    const wasInProgress = plan.status === "in_progress";
    plan.status = "cancelled";
    plan.remark = req.body.reason || plan.remark;
    await planRepository.save(plan);

    if (wasInProgress) {
      const activeRepairCount = await repairRepository.count({
        where: [
          { equipmentId: plan.equipmentId, status: "pending" },
          { equipmentId: plan.equipmentId, status: "assigned" },
          { equipmentId: plan.equipmentId, status: "in_progress" },
        ],
      });
      const activeMaintenanceCount = await planRepository.count({
        where: { equipmentId: plan.equipmentId, status: "in_progress" },
      });
      if (activeRepairCount === 0 && activeMaintenanceCount === 0) {
        const equipment = await equipmentRepository.findOne({
          where: { id: plan.equipmentId },
        });
        if (equipment && equipment.status !== "scrapped") {
          await equipmentRepository.update(plan.equipmentId, { status: "normal" });
        }
      }
    }

    res.json({ message: "保养计划已取消", plan });
  } catch (error) {
    res.status(500).json({ message: "取消保养失败", error });
  }
});

router.post("/:id/execute", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    
    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    if (plan.status !== "in_progress") {
      return res.status(400).json({ message: "只有执行中的保养计划才能完成" });
    }

    const equipment = await equipmentRepository.findOne({
      where: { id: plan.equipmentId },
    });
    if (equipment && equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无法完成保养" });
    }

    const completedDate = new Date();
    plan.status = "completed";
    plan.actualDate = completedDate;
    plan.result = req.body.result;
    if (req.body.executor) {
      plan.executor = req.body.executor;
    }
    await planRepository.save(plan);

    if (equipment) {
      equipment.maintenanceCount += 1;
      equipment.lastMaintenanceDate = completedDate;
      equipment.status = "normal";
      await equipmentRepository.save(equipment);
    }

    const nextPlanDate = calculateNextPlanDate(completedDate, plan.type);
    const nextPlan = planRepository.create({
      planNo: `MP${Date.now()}`,
      name: plan.name,
      equipmentId: plan.equipmentId,
      type: plan.type,
      planDate: nextPlanDate,
      executor: plan.executor,
      content: plan.content,
      status: "pending",
      parentPlanId: plan.id,
    });
    await planRepository.save(nextPlan);

    res.json({ message: "保养执行完成", plan, nextPlan });
  } catch (error) {
    res.status(500).json({ message: "执行保养失败", error });
  }
});

export default router;
