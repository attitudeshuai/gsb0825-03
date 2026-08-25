import { Router } from "express";
import { AppDataSource } from "../data-source";
import { Equipment } from "../entities/Equipment";
import { RepairRequest } from "../entities/RepairRequest";
import { MaintenancePlan } from "../entities/MaintenancePlan";
import { authenticateToken } from "../middleware/auth";
import { omitFields } from "../utils/sanitize";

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

    // 状态与报废字段只能通过报废等专用动作修改，禁止通过 PUT 直接篡改
    equipmentRepository.merge(
      equipment,
      omitFields(req.body, ["status", "scrapReason", "scrappedAt", "maintenanceCount", "lastMaintenanceDate"])
    );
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
      return res.status(400).json({ message: "设备已报废" });
    }

    equipment.status = "scrapped";
    equipment.scrapReason = req.body.scrapReason;
    equipment.scrappedAt = new Date();
    await equipmentRepository.save(equipment);

    // 报废时终止该设备下未完成的报修单
    await repairRepository
      .createQueryBuilder()
      .update(RepairRequest)
      .set({ status: "cancelled", cancelReason: "设备已报废" })
      .where("equipmentId = :id", { id: equipment.id })
      .andWhere("status IN (:...statuses)", {
        statuses: ["pending", "assigned", "in_progress"],
      })
      .execute();

    // 报废时终止该设备下未完成的保养计划
    await planRepository
      .createQueryBuilder()
      .update(MaintenancePlan)
      .set({ status: "cancelled", remark: "设备已报废" })
      .where("equipmentId = :id", { id: equipment.id })
      .andWhere("status IN (:...statuses)", {
        statuses: ["pending", "in_progress"],
      })
      .execute();

    res.json({ message: "设备已报废", equipment });
  } catch (error) {
    res.status(500).json({ message: "设备报废失败", error });
  }
});

export default router;
