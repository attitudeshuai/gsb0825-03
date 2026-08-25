import { Router } from "express";
import { AppDataSource } from "../data-source";
import { RepairRequest } from "../entities/RepairRequest";
import { Equipment } from "../entities/Equipment";
import { authenticateToken, AuthRequest } from "../middleware/auth";
import { refreshEquipmentStatus } from "../utils/lifecycle";

const router = Router();

router.get("/", authenticateToken, async (req, res) => {
  try {
    const {
      page = 1,
      pageSize = 10,
      keyword = "",
      status = "",
      urgency = "",
      equipmentId = "",
    } = req.query;

    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const queryBuilder = repairRepository
      .createQueryBuilder("repair")
      .leftJoinAndSelect("repair.equipment", "equipment")
      .leftJoinAndSelect("repair.reporter", "reporter")
      .leftJoinAndSelect("repair.assignee", "assignee")
      .select([
        "repair",
        "equipment.id",
        "equipment.name",
        "equipment.code",
        "reporter.id",
        "reporter.name",
        "assignee.id",
        "assignee.name",
      ]);

    if (keyword) {
      queryBuilder.andWhere(
        "(repair.title LIKE :keyword OR repair.requestNo LIKE :keyword)",
        { keyword: `%${keyword}%` }
      );
    }

    if (status) {
      queryBuilder.andWhere("repair.status = :status", { status });
    }

    if (urgency) {
      queryBuilder.andWhere("repair.urgency = :urgency", { urgency });
    }

    if (equipmentId) {
      queryBuilder.andWhere("repair.equipmentId = :equipmentId", { equipmentId });
    }

    const [items, total] = await queryBuilder
      .orderBy("repair.createdAt", "DESC")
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
    res.status(500).json({ message: "获取报修列表失败", error });
  }
});

router.get("/stats/summary", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    
    const total = await repairRepository.count();
    const pendingCount = await repairRepository.count({ where: { status: "pending" } });
    const assignedCount = await repairRepository.count({ where: { status: "assigned" } });
    const inProgressCount = await repairRepository.count({ where: { status: "in_progress" } });
    const completedCount = await repairRepository.count({ where: { status: "completed" } });
    const cancelledCount = await repairRepository.count({ where: { status: "cancelled" } });

    res.json({
      total,
      pending: pendingCount,
      assigned: assignedCount,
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
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
      relations: ["equipment", "reporter", "assignee"],
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    res.json(repair);
  } catch (error) {
    res.status(500).json({ message: "获取报修详情失败", error });
  }
});

router.post("/", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    const equipment = await equipmentRepository.findOne({
      where: { id: Number(req.body.equipmentId) },
    });

    if (!equipment) {
      return res.status(400).json({ message: "设备不存在，无法报修" });
    }
    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无法报修" });
    }

    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = repairRepository.create(req.body) as unknown as RepairRequest;
    repair.requestNo = `RR${Date.now()}`;
    repair.reporterId = req.user!.id;
    repair.status = "pending";

    const result = await repairRepository.save(repair);

    await refreshEquipmentStatus(repair.equipmentId);

    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: "创建报修单失败", error });
  }
});

router.put("/:id", authenticateToken, async (req, res) => {
  try {
    if (req.body.status !== undefined) {
      return res.status(400).json({
        message: "不能通过编辑接口修改状态，请使用派单、开始维修、完成、取消等操作接口",
      });
    }

    const editableFields = ["title", "equipmentId", "urgency", "description"];
    const updates: Record<string, unknown> = {};
    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (updates.equipmentId !== undefined) {
      const equipmentRepository = AppDataSource.getRepository(Equipment);
      const equipment = await equipmentRepository.findOne({
        where: { id: Number(updates.equipmentId) },
      });
      if (!equipment) {
        return res.status(400).json({ message: "设备不存在，无法报修" });
      }
      if (equipment.status === "scrapped") {
        return res.status(400).json({ message: "设备已报废，无法报修" });
      }
    }

    repairRepository.merge(repair, updates as Partial<RepairRequest>);
    const result = await repairRepository.save(repair);
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "更新报修单失败", error });
  }
});

router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const result = await repairRepository.delete(req.params.id);

    if (result.affected === 0) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ message: "删除报修单失败", error });
  }
});

router.post("/:id/assign", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (repair.status !== "pending") {
      return res.status(400).json({ message: "当前状态不允许派单" });
    }
    if (!req.body.assigneeId) {
      return res.status(400).json({ message: "请选择处理人" });
    }

    repair.assigneeId = req.body.assigneeId;
    repair.status = "assigned";
    await repairRepository.save(repair);

    res.json({ message: "派单成功", repair });
  } catch (error) {
    res.status(500).json({ message: "派单失败", error });
  }
});

router.post("/:id/start", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (repair.status !== "assigned") {
      return res.status(400).json({ message: "只有已派单的报修单才能开始维修" });
    }

    repair.status = "in_progress";
    repair.startedAt = new Date();
    await repairRepository.save(repair);

    res.json({ message: "已开始维修", repair });
  } catch (error) {
    res.status(500).json({ message: "开始维修失败", error });
  }
});

router.post("/:id/cancel", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (!["pending", "assigned", "in_progress"].includes(repair.status)) {
      return res.status(400).json({ message: "当前状态不允许取消" });
    }

    const reason = (req.body.reason || "").trim();
    if (!reason) {
      return res.status(400).json({ message: "请填写取消原因" });
    }

    repair.status = "cancelled";
    repair.cancelReason = reason;
    repair.cancelledAt = new Date();
    await repairRepository.save(repair);

    await refreshEquipmentStatus(repair.equipmentId);

    res.json({ message: "报修单已取消", repair });
  } catch (error) {
    res.status(500).json({ message: "取消报修单失败", error });
  }
});

router.post("/:id/complete", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);

    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (!["assigned", "in_progress"].includes(repair.status)) {
      return res.status(400).json({ message: "当前状态不允许完成维修" });
    }

    repair.status = "completed";
    repair.solution = req.body.solution;
    repair.cost = req.body.cost;
    if (!repair.startedAt) {
      repair.startedAt = new Date();
    }
    repair.completedAt = new Date();
    await repairRepository.save(repair);

    await refreshEquipmentStatus(repair.equipmentId);

    res.json({ message: "维修完成", repair });
  } catch (error) {
    res.status(500).json({ message: "完成维修失败", error });
  }
});

export default router;
