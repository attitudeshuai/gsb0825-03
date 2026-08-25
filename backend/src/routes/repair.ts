import { Router } from "express";
import { AppDataSource } from "../data-source";
import { RepairRequest } from "../entities/RepairRequest";
import { Equipment } from "../entities/Equipment";
import { authenticateToken, AuthRequest } from "../middleware/auth";
import { omitFields } from "../utils/sanitize";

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

    res.json({
      total,
      pending: pendingCount,
      assigned: assignedCount,
      inProgress: inProgressCount,
      completed: completedCount,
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
      return res.status(404).json({ message: "设备不存在" });
    }
    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，无法提交报修" });
    }

    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = repairRepository.create(req.body) as unknown as RepairRequest;
    repair.requestNo = `RR${Date.now()}`;
    repair.reporterId = req.user!.id;
    repair.status = "pending";

    const result = await repairRepository.save(repair);

    await equipmentRepository.update(repair.equipmentId, { status: "fault" });

    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: "创建报修单失败", error });
  }
});

router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    // 状态与流转字段只能通过派单/开始/完成/取消等专用动作修改，禁止通过 PUT 直接篡改
    repairRepository.merge(
      repair,
      omitFields(req.body, [
        "status",
        "assigneeId",
        "startedAt",
        "completedAt",
        "solution",
        "cost",
        "cancelReason",
        "reporterId",
        "requestNo",
      ])
    );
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

    if (repair.status !== "pending" && repair.status !== "assigned") {
      return res.status(400).json({ message: "当前状态不可派单" });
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
      return res.status(400).json({ message: "仅已派单的报修单可开始维修" });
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
    const equipmentRepository = AppDataSource.getRepository(Equipment);

    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (repair.status === "completed" || repair.status === "cancelled") {
      return res.status(400).json({ message: "已完成或已取消的报修单不可取消" });
    }

    repair.status = "cancelled";
    repair.cancelReason = req.body.cancelReason;
    await repairRepository.save(repair);

    // 若该设备无其他进行中的报修，恢复设备为正常状态
    const activeCount = await repairRepository.count({
      where: [
        { equipmentId: repair.equipmentId, status: "pending" },
        { equipmentId: repair.equipmentId, status: "assigned" },
        { equipmentId: repair.equipmentId, status: "in_progress" },
      ],
    });
    if (activeCount === 0) {
      const equipment = await equipmentRepository.findOne({
        where: { id: repair.equipmentId },
      });
      if (equipment && equipment.status === "fault") {
        await equipmentRepository.update(repair.equipmentId, { status: "normal" });
      }
    }

    res.json({ message: "报修单已取消", repair });
  } catch (error) {
    res.status(500).json({ message: "取消报修单失败", error });
  }
});

router.post("/:id/complete", authenticateToken, async (req, res) => {
  try {
    const repairRepository = AppDataSource.getRepository(RepairRequest);
    const equipmentRepository = AppDataSource.getRepository(Equipment);
    
    const repair = await repairRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!repair) {
      return res.status(404).json({ message: "报修单不存在" });
    }

    if (repair.status !== "in_progress") {
      return res.status(400).json({ message: "仅维修中的报修单可完成，请先开始维修" });
    }

    repair.status = "completed";
    repair.solution = req.body.solution;
    repair.cost = req.body.cost;
    repair.completedAt = new Date();
    await repairRepository.save(repair);

    await equipmentRepository.update(repair.equipmentId, { status: "normal" });

    res.json({ message: "维修完成", repair });
  } catch (error) {
    res.status(500).json({ message: "完成维修失败", error });
  }
});

export default router;
