import { MaintenanceType } from "../entities/MaintenancePlan";

/**
 * 在给定日期上安全地增加若干个月，处理月底与闰年：
 * 目标月没有对应"日"时截断到该月最后一天。
 * 例：1月31日 +1月 => 2月28/29日（而非溢出到3月）。
 */
function addMonths(base: Date, months: number): Date {
  const year = base.getFullYear();
  const monthIndex = base.getMonth() + months;
  const targetYear = year + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  // 目标月的最后一天（day=0 取上个月最后一天）
  const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(base.getDate(), lastDayOfMonth);

  const result = new Date(base);
  result.setFullYear(targetYear, targetMonth, clampedDay);
  return result;
}

/**
 * 根据保养类型，在给定基准日期上推算下一期计划日期。
 * daily=+1天, weekly=+7天（setDate 会正确处理跨月/跨年），
 * monthly=+1月, quarterly=+3月, yearly=+12月（按日历加月，处理月底与闰年）。
 */
export function getNextPlanDate(type: MaintenanceType, base: Date): Date {
  switch (type) {
    case "daily": {
      const next = new Date(base);
      next.setDate(next.getDate() + 1);
      return next;
    }
    case "weekly": {
      const next = new Date(base);
      next.setDate(next.getDate() + 7);
      return next;
    }
    case "monthly":
      return addMonths(base, 1);
    case "quarterly":
      return addMonths(base, 3);
    case "yearly":
      return addMonths(base, 12);
  }
}
