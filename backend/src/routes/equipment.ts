import { Router } from "express";
import { AppDataSource } from "../data-source";
import { Equipment } from "../entities/Equipment";
import { RepairRequest } from "../entities/RepairRequest";
import { MaintenancePlan } from "../entities/MaintenancePlan";
import { In } from "typeorm";
import { authenticateToken } from "../middleware/auth";

const router = Router();

router.get("/", authenticateToken, async (req, res) => {
  try {
    const {
      page = 1,
      pageSize = 10,
      keyword = "",
      status = "",
      category = "",
    } = req.query;

    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const queryBuilder = equipmentRepository.createQueryBuilder("equipment");

    if (keyword) {
      queryBuilder.andWhere(
        "(equipment.name LIKE :keyword OR equipment.code LIKE :keyword OR equipment.model LIKE :keyword)",
        { keyword: `%${keyword}%` }
      );
    }

    if (status) {
      queryBuilder.andWhere("equipment.status = :status", { status });
    }

    if (category) {
      queryBuilder.andWhere("equipment.category = :category", { category });
    }

    const [items, total] = await queryBuilder
      .orderBy("equipment.createdAt", "DESC")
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
    res.status(500).json({ message: "获取设备列表失败", error });
  }
});

router.get("/stats/summary", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    
    const total = await equipmentRepository.count();
    const normalCount = await equipmentRepository.count({ where: { status: "normal" } });
    const warningCount = await equipmentRepository.count({ where: { status: "warning" } });
    const faultCount = await equipmentRepository.count({ where: { status: "fault" } });
    const maintenanceCount = await equipmentRepository.count({ where: { status: "maintenance" } });
    const scrappedCount = await equipmentRepository.count({ where: { status: "scrapped" } });

    res.json({
      total,
      normal: normalCount,
      warning: warningCount,
      fault: faultCount,
      maintenance: maintenanceCount,
      scrapped: scrappedCount,
    });
  } catch (error) {
    res.status(500).json({ message: "获取统计数据失败", error });
  }
});

router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const equipment = await equipmentRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!equipment) {
      return res.status(404).json({ message: "设备不存在" });
    }

    res.json(equipment);
  } catch (error) {
    res.status(500).json({ message: "获取设备详情失败", error });
  }
});

router.post("/", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const equipment = equipmentRepository.create(req.body);
    const result = await equipmentRepository.save(equipment);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: "创建设备失败", error });
  }
});

router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const equipment = await equipmentRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!equipment) {
      return res.status(404).json({ message: "设备不存在" });
    }

    if (equipment.status === "scrapped") {
      const { status, scrapDate, scrapReason, ...allowedFields } = req.body;
      if (status && status !== "scrapped") {
        return res.status(400).json({ message: "已报废设备不能恢复状态" });
      }
      equipmentRepository.merge(equipment, allowedFields);
    } else {
      if (req.body.status === "scrapped") {
        return res.status(400).json({ message: "请通过报废操作将设备设为已报废" });
      }
      equipmentRepository.merge(equipment, req.body);
    }

    const result = await equipmentRepository.save(equipment);
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "更新设备失败", error });
  }
});

router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const result = await equipmentRepository.delete(req.params.id);

    if (result.affected === 0) {
      return res.status(404).json({ message: "设备不存在" });
    }

    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ message: "删除设备失败", error });
  }
});

router.post("/:id/scrap", authenticateToken, async (req, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const planRepository = AppDataSource.getRepository(MaintenancePlan);

    const equipment = await equipmentRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!equipment) {
      return res.status(404).json({ message: "设备不存在" });
    }

    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无需重复操作" });
    }

    equipment.status = "scrapped";
    equipment.scrapDate = new Date();
    equipment.scrapReason = req.body.reason || null;
    await equipmentRepository.save(equipment);

    const activeRepairs = await repairRepository.find({
      where: {
        equipmentId: equipment.id,
        status: In(["pending", "assigned", "in_progress"] as any),
      },
    });
    for (const repair of activeRepairs) {
      repair.status = "cancelled";
      repair.solution = `设备已报废，工单自动取消。${req.body.reason ? "报废原因：" + req.body.reason : ""}`;
      await repairRepository.save(repair);
    }

    const activePlans = await planRepository.find({
      where: {
        equipmentId: equipment.id,
        status: In(["pending", "in_progress"] as any),
      },
    });
    for (const plan of activePlans) {
      plan.status = "cancelled";
      plan.remark = `设备已报废，保养计划自动取消。${req.body.reason ? "报废原因：" + req.body.reason : ""}`;
      await planRepository.save(plan);
    }

    res.json({
      message: "设备已报废",
      equipment,
      cancelledRepairs: activeRepairs.length,
      cancelledPlans: activePlans.length,
    });
  } catch (error) {
    res.status(500).json({ message: "设备报废失败", error });
  }
});

export default router;
