import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { Equipment } from "./Equipment";

export type MaintenanceType = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
export type MaintenanceStatus = "pending" | "in_progress" | "completed" | "cancelled";

@Entity()
export class MaintenancePlan {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  planNo!: string;

  @Column()
  name!: string;

  @Column()
  equipmentId!: number;

  @ManyToOne(() => Equipment)
  @JoinColumn({ name: "equipmentId" })
  equipment!: Equipment;

  @Column({
    type: "enum",
    enum: ["daily", "weekly", "monthly", "quarterly", "yearly"],
  })
  type!: MaintenanceType;

  @Column({ type: "date" })
  planDate!: Date;

  // 系列标识：同一周期计划的各期共用，用于同系列同期去重
  @Column({ nullable: true })
  seriesNo?: string;

  // 锚点日号：系列首期计划日期的"日"，月度/季度/年度滚动按此对齐，
  // 保证 1月31日的月度计划滚成 1/31、2/28、3/31、4/30，不会越滚越缩
  @Column({ type: "int", nullable: true })
  anchorDay?: number;

  // 父子关联：由哪一期计划生成
  @Column({ nullable: true })
  parentPlanId?: number;

  @ManyToOne(() => MaintenancePlan, { nullable: true })
  @JoinColumn({ name: "parentPlanId" })
  parentPlan?: MaintenancePlan;

  @Column({ type: "date", nullable: true })
  actualDate?: Date;

  @Column({
    type: "enum",
    enum: ["pending", "in_progress", "completed", "cancelled"],
    default: "pending",
  })
  status!: MaintenanceStatus;

  @Column({ nullable: true })
  executor?: string;

  @Column({ type: "text", nullable: true })
  content?: string;

  @Column({ type: "text", nullable: true })
  remark?: string;

  @Column({ type: "text", nullable: true })
  result?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
