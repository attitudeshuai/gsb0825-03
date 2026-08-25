import { Router } from "express";
import { Repository } from "typeorm";
import { AppDataSource } from "../data-source";
import { MaintenancePlan, MaintenanceType } from "../entities/MaintenancePlan";
import { Equipment } from "../entities/Equipment";
import { authenticateToken, AuthRequest } from "../middleware/auth";

const router = Router();

const formatDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// 月末/闰日对齐：以目标月最后一天为上限钳制日期，
// 避免 1月31日+1月 溢出跳到 3月、2月29日+1年 溢出跳到 3月1日
const alignToMonth = (year: number, month: number, day: number): Date => {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay));
};

// 以锚点日号对齐计算下一期计划日期：
// 月/季/年以 anchorDay（系列首期的原始日号）钳制到目标月最后一天，
// 1月31日月度滚动为 1/31、2/28、3/31、4/30，2月29日年度在平年对齐2/28，不会越滚越缩
const nextPeriodDate = (
  date: Date,
  type: MaintenanceType,
  anchorDay: number
): Date => {
  const d = new Date(date);
  switch (type) {
    case "daily":
      d.setDate(d.getDate() + 1);
      return d;
    case "weekly":
      d.setDate(d.getDate() + 7);
      return d;
    case "monthly":
      return alignToMonth(d.getFullYear(), d.getMonth() + 1, anchorDay);
    case "quarterly":
      return alignToMonth(d.getFullYear(), d.getMonth() + 3, anchorDay);
    case "yearly":
      return alignToMonth(d.getFullYear() + 1, d.getMonth(), anchorDay);
  }
};

// 下一期生成规则：
// - 系列最新一期到期但未执行时，只持续提醒，不生成任何新一期；
// - 只有最新一期执行完成后，才以锚点日号对齐生成紧挨着的下一期；
// - 同一 seriesNo 同一计划日期只存在一期，重复触发时去重返回已有计划。
const ensureNextPlan = async (
  planRepository: Repository<MaintenancePlan>,
  plan: MaintenancePlan
): Promise<{ plan: MaintenancePlan; created: boolean } | null> => {
  if (plan.status !== "completed") return null;

  const equipmentRepository = AppDataSource.getRepository(Equipment);
  const equipment = await equipmentRepository.findOne({
    where: { id: plan.equipmentId },
  });
  if (!equipment || equipment.status === "scrapped") return null;

  // 旧数据兼容：缺系列标识或锚点日号时以自身为首期并回填
  let dirty = false;
  let seriesNo = plan.seriesNo;
  if (!seriesNo) {
    seriesNo = `MPS${plan.id}`;
    plan.seriesNo = seriesNo;
    dirty = true;
  }
  let anchorDay = plan.anchorDay;
  if (!anchorDay) {
    anchorDay = new Date(plan.planDate).getDate();
    plan.anchorDay = anchorDay;
    dirty = true;
  }
  if (dirty) {
    await planRepository.save(plan);
  }

  // 以本期计划日期为基准、锚点日号对齐，生成紧挨着的下一期
  const nextDate = nextPeriodDate(new Date(plan.planDate), plan.type, anchorDay);
  const nextDateStr = formatDate(nextDate);

  // 去重：同系列同期已存在则直接返回，保证同一期不会重复生成
  const existing = await planRepository
    .createQueryBuilder("plan")
    .where("plan.seriesNo = :seriesNo", { seriesNo })
    .andWhere("plan.planDate = :nextDate", { nextDate: nextDateStr })
    .getOne();
  if (existing) return { plan: existing, created: false };

  const nextPlan = planRepository.create({
    planNo: `MP${Date.now()}`,
    name: plan.name,
    equipmentId: plan.equipmentId,
    type: plan.type,
    planDate: nextDate,
    status: "pending",
    executor: plan.executor,
    content: plan.content,
    remark: plan.remark,
    seriesNo,
    anchorDay,
    parentPlanId: plan.id,
  });
  return { plan: await planRepository.save(nextPlan), created: true };
};

// 到期触发：以系列最新一期（不限状态）为准。
// 最新一期已完成且下一期已到期时立即生成；最新一期未执行时只持续提醒，不生成任何新一期。
// 在计划查询、到期提醒及定时任务中触发，保证不依赖手动完成动作也能按时滚动。
export const rolloverDuePlans = async (): Promise<number> => {
  const planRepository = AppDataSource.getRepository(MaintenancePlan);
  const todayStr = formatDate(new Date());

  const allPlans = await planRepository.find();

  // 每个系列只取计划日期最新的一期作为滚动基准
  const latestBySeries = new Map<string, MaintenancePlan>();
  for (const plan of allPlans) {
    const key = plan.seriesNo || `MPS${plan.id}`;
    const current = latestBySeries.get(key);
    if (
      !current ||
      formatDate(new Date(plan.planDate)) >
        formatDate(new Date(current.planDate))
    ) {
      latestBySeries.set(key, plan);
    }
  }

  let generated = 0;
  for (const latest of latestBySeries.values()) {
    // 最新一期未执行（待执行/执行中/已取消）时只持续提醒，不生成新一期
    if (latest.status !== "completed") continue;

    const anchorDay = latest.anchorDay || new Date(latest.planDate).getDate();
    const nextDate = nextPeriodDate(
      new Date(latest.planDate),
      latest.type,
      anchorDay
    );
    if (formatDate(nextDate) <= todayStr) {
      const result = await ensureNextPlan(planRepository, latest);
      if (result?.created) generated += 1;
    }
  }
  return generated;
};

router.get("/", authenticateToken, async (req, res) => {
  try {
    await rolloverDuePlans();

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

router.get("/reminders", authenticateToken, async (req, res) => {
  try {
    await rolloverDuePlans();

    // 到期提醒：返回已逾期及未来 3 天内到期的待执行/执行中计划（未执行的到期计划持续提醒）
    const remindDays = Number(req.query.days) || 3;
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + remindDays);
    const deadlineStr = deadline.toISOString().split("T")[0];
    const todayStr = new Date().toISOString().split("T")[0];

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plans = await planRepository
      .createQueryBuilder("plan")
      .leftJoinAndSelect("plan.equipment", "equipment")
      .where("plan.status IN ('pending', 'in_progress')")
      .andWhere("plan.planDate <= :deadline", { deadline: deadlineStr })
      .orderBy("plan.planDate", "ASC")
      .getMany();

    const items = plans.map((plan) => {
      const planDateStr = new Date(plan.planDate).toISOString().split("T")[0];
      return {
        ...plan,
        overdue: planDateStr < todayStr,
        dueToday: planDateStr === todayStr,
      };
    });

    res.json({ items, total: items.length });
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
      return res.status(404).json({ message: "设备不存在" });
    }

    if (equipment.status === "scrapped") {
      return res.status(400).json({ message: "设备已报废，不能再排保养计划" });
    }

    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const plan = planRepository.create(req.body) as unknown as MaintenancePlan;
    plan.planNo = `MP${Date.now()}`;
    plan.status = "pending";
    plan.seriesNo = `MPS${Date.now()}`;
    plan.anchorDay = new Date(plan.planDate).getDate();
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
      return res.status(400).json({ message: "只有待执行的计划才能开始保养" });
    }

    plan.status = "in_progress";
    await planRepository.save(plan);

    const equipment = await equipmentRepository.findOne({
      where: { id: plan.equipmentId },
    });
    if (equipment && equipment.status !== "scrapped") {
      equipment.status = "maintenance";
      await equipmentRepository.save(equipment);
    }

    res.json({ message: "已开始保养", plan });
  } catch (error) {
    res.status(500).json({ message: "开始保养失败", error });
  }
});

router.post("/:id/cancel", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const planRepository = AppDataSource.getRepository(MaintenancePlan);
    const equipmentRepository = AppDataSource.getRepository(Equipment);

    const plan = await planRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!plan) {
      return res.status(404).json({ message: "保养计划不存在" });
    }

    if (["completed", "cancelled"].includes(plan.status)) {
      return res.status(400).json({ message: "已完成或已取消的计划不能再取消" });
    }

    const wasInProgress = plan.status === "in_progress";
    plan.status = "cancelled";
    await planRepository.save(plan);

    // 取消执行中的计划后，若设备无其他执行中的保养则恢复正常状态
    if (wasInProgress) {
      const equipment = await equipmentRepository.findOne({
        where: { id: plan.equipmentId },
      });
      if (equipment && equipment.status === "maintenance") {
        const activeCount = await planRepository.count({
          where: { equipmentId: plan.equipmentId, status: "in_progress" },
        });
        if (activeCount === 0) {
          equipment.status = "normal";
          await equipmentRepository.save(equipment);
        }
      }
    }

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

    if (plan.status !== "in_progress") {
      return res.status(400).json({ message: "只有执行中的计划才能完成" });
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

    // 执行完成后按规则生成下一期：月末/闰日对齐，滚动补齐落后期次，同系列同期去重
    const next = await ensureNextPlan(planRepository, plan);

    res.json({
      message: next?.created
        ? "保养执行完成，已自动生成下一期计划"
        : "保养执行完成",
      plan,
      nextPlan: next?.plan || null,
    });
  } catch (error) {
    res.status(500).json({ message: "执行保养失败", error });
  }
});

export default router;
