import { Router } from "express";
import { AppDataSource } from "../data-source";
import { MaintenancePlan } from "../entities/MaintenancePlan";
import { Equipment } from "../entities/Equipment";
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

    res.json({
      total,
      pending: pendingCount,
      inProgress: inProgressCount,
      completed: completedCount,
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

    plan.status = "completed";
    plan.actualDate = new Date();
    plan.result = req.body.result;
    await planRepository.save(plan);

    const equipment = await equipmentRepository.findOne({
      where: { id: plan.equipmentId },
    });
    if (equipment) {
      equipment.maintenanceCount += 1;
      equipment.lastMaintenanceDate = new Date();
      equipment.status = "normal";
      await equipmentRepository.save(equipment);
    }

    res.json({ message: "保养执行完成", plan });
  } catch (error) {
    res.status(500).json({ message: "执行保养失败", error });
  }
});

export default router;
