import { Router } from "express";
import { AppDataSource } from "../data-source";
import { MaintenancePlan } from "../entities/MaintenancePlan";
import { Equipment } from "../entities/Equipment";
import { authenticateToken, AuthRequest } from "../middleware/auth";
import {
  refreshEquipmentStatus,
  createNextOccurrence,
} from "../utils/lifecycle";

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

router.get("/reminders/due", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(today);
    deadline.setDate(deadline.getDate() + 3);

    const items = await planRepository
      .createQueryBuilder("plan")
      .leftJoinAndSelect("plan.equipment", "equipment")
      .where("plan.status = :status", { status: "pending" })
      .andWhere("plan.planDate <= :deadline", { deadline })
      .select([
        "plan.id",
        "plan.planNo",
        "plan.name",
        "plan.type",
        "plan.planDate",
        "plan.executor",
        "plan.equipmentId",
        "equipment.id",
        "equipment.name",
        "equipment.code",
      ])
      .orderBy("plan.planDate", "ASC")
      .getMany();

    res.json({ items, today });
  } catch (error) {
    res.status(500).json({ message: "获取到期提醒失败", error });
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
      return res.status(400).json({ message: "设备不存在，无法安排保养" });
    }
    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无法安排保养" });
    }

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plan = planRepository.create(req.body) as unknown as MaintenancePlan;
    plan.planNo = `MP${Date.now()}`;
    plan.status = "pending";
    plan.recurring = req.body.recurring !== false;
    const result = await planRepository.save(plan);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: "创建保养计划失败", error });
  }
});

router.put("/:id", authenticateToken, async (req, res) => {
  try {
    if (req.body.status !== undefined) {
      return res.status(400).json({
        message: "不能通过编辑接口修改状态，请使用开始保养、完成、取消等操作接口",
      });
    }

    const editableFields = [
      "name",
      "equipmentId",
      "type",
      "planDate",
      "executor",
      "content",
      "remark",
      "recurring",
    ];
    const updates: Record<string, unknown> = {};
    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    const targetEquipmentId = Number(updates.equipmentId ?? plan.equipmentId);
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const equipment = await equipmentRepository.findOne({
      where: { id: targetEquipmentId },
    });
    if (!equipment) {
      return res.status(400).json({ message: "设备不存在，无法安排保养" });
    }
    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无法安排保养" });
    }

    planRepository.merge(plan, updates as Partial<MaintenancePlan>);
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

router.post("/:id/start", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);

    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    if (plan.status !== "pending") {
      return res.status(400).json({ message: "只有待执行的保养计划才能开始" });
    }

    plan.status = "in_progress";
    plan.startedAt = new Date();
    await planRepository.save(plan);

    await refreshEquipmentStatus(plan.equipmentId);

    res.json({ message: "已开始保养", plan });
  } catch (error) {
    res.status(500).json({ message: "开始保养失败", error });
  }
});

router.post("/:id/cancel", authenticateToken, async (req, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);

    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    if (!["pending", "in_progress"].includes(plan.status)) {
      return res.status(400).json({ message: "当前状态不允许取消" });
    }

    const reason = (req.body.reason || "").trim();
    if (!reason) {
      return res.status(400).json({ message: "请填写取消原因" });
    }

    plan.status = "cancelled";
    plan.cancelReason = reason;
    plan.cancelledAt = new Date();
    await planRepository.save(plan);

    await refreshEquipmentStatus(plan.equipmentId);

    res.json({ message: "保养计划已取消", plan });
  } catch (error) {
    res.status(500).json({ message: "取消保养计划失败", error });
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

    if (!["pending", "in_progress"].includes(plan.status)) {
      return res.status(400).json({ message: "当前状态不允许完成保养" });
    }

    plan.status = "completed";
    plan.actualDate = new Date();
    plan.result = req.body.result;
    if (!plan.startedAt) {
      plan.startedAt = new Date();
    }
    await planRepository.save(plan);

    const equipment = await equipmentRepository.findOne({
      where: { id: plan.equipmentId },
    });
    if (equipment && equipment.status !== "scrapped") {
      equipment.maintenanceCount += 1;
      equipment.lastMaintenanceDate = new Date();
      await equipmentRepository.save(equipment);
    }

    await refreshEquipmentStatus(plan.equipmentId);

    let nextPlan = null;
    if (plan.recurring) {
      nextPlan = await createNextOccurrence(plan);
    }

    res.json({
      message: nextPlan ? "保养执行完成，下一期已自动生成" : "保养执行完成",
      plan,
      nextPlan,
    });
  } catch (error) {
    res.status(500).json({ message: "执行保养失败", error });
  }
});

export default router;
