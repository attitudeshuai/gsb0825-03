/**
 * 从更新负载中剔除受保护字段，返回一个只含可安全更新字段的新对象。
 * 状态、流转时间戳、系统维护字段只能通过专用动作接口修改，
 * 禁止通过通用 PUT 直接篡改（例如把已报废设备改回正常、跳过级联改状态）。
 */
export function omitFields<T extends Record<string, any>>(
  body: T,
  fields: string[]
): Partial<T> {
  const result: Partial<T> = { ...body };
  for (const field of fields) {
    delete result[field];
  }
  return result;
}
